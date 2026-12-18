// Modo equipe · Resumo (dez/2026): a tela de decisão rápida da equipe, no estilo do app Saúde.
// 1) cidade e período no topo; 2) "Precisa de você": cada item já diz por que importa e abre a lista pronta;
// 3) "Agora nas casas": movimento de hoje por casa (só números, nunca nomes); 4) os números do cadastro
// (cartões, categorias, planos, cidades); 5) ferramentas. Junta as antigas abas Hoje e Números.
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import TelaAdm, { CA, sa } from '../../../components/adm/TelaAdm';
import AvisosNoCelular from '../../../components/AvisosNoCelular';
import { CAMPOS_FALTAS, faltasDaCasa } from '../../../lib/adm/faltas';
import { situacaoVencimento } from '../../../lib/adm/vencimento';
import { itensEntrega, lerSinaisEntrega, pendentes } from '../../../lib/adm/entregaPlano';
import { buscarEntregaEquipe, piorSinal } from '../../../lib/entrega';
import { reaisAdm } from '../../../lib/admin';
import { CATEGORIA_REAL_LABEL } from '../../../lib/categorias';
import { supabase } from '../../../lib/supabase';

type Casa = {
  id: string; nome: string; cidade: string | null; categoria: string | null; status: string; plano_comercial: string | null;
  plano_comercial_status: string | null; created_at: string; updated_at: string | null;
  foto_capa_url: string | null; galeria_fotos: string[] | null; instagram: string | null; lat: number | null; lng: number | null; contato_telefone: string | null; plano_vence_em: string | null;
};
type Resumo = {
  pendencias: { casas: number; festas: number; acoes_marca: number; fotos_marca: number; planos_interesse: number };
  numeros: { usuarios: number; usuarios_7d: number; casas_no_ar: number; checkins_hoje: number; presencas_marca_hoje: number; ingressos_hoje: number;
    taxa_ingressos_hoje_centavos: number; taxa_ingressos_mes_centavos: number; enquetes_hoje: number };
};
type Agora = { local_id: string; nome: string; cidade: string | null; checkins_hoje: number; vou_hoje: number; sinais_3h: number; lotacao_media: number | null };
type Periodo = 7 | 30 | 0;
type Item = { n: number; txt: string; porque: string; icone: keyof typeof Feather.glyphMap; ir: string | null; cor?: string };

const SEM_CIDADE = '__sem__';
const chaveCidade = (c: string | null) => {
  const t = (c || '').trim();
  return t ? t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase() : SEM_CIDADE;
};
const nomeCategoria = (c: string | null) => (c === 'lugares' ? 'Bares & Vida Noturna' : (c && CATEGORIA_REAL_LABEL[c]) || c || 'Sem categoria');
const NOME_PLANO: Record<string, string> = { fundador: 'Fundador', premium: 'Premium', intermediario: 'Intermediário', starter: 'Starter', freemium: 'Gratuito' };
const ORDEM_PLANO = ['fundador', 'premium', 'intermediario', 'starter', 'freemium'];
const pago = (c: Casa) => ['fundador', 'premium', 'intermediario'].includes(c.plano_comercial || '') && (c.plano_comercial_status ?? 'ativo') === 'ativo';
const DIAS_PARADA = 60;
const lotacaoTxt = (v: number | null) => (v == null ? '' : v >= 2.5 ? 'cheio' : v >= 1.5 ? 'movimentado' : 'tranquilo');

export default function ResumoAdm() {
  const router = useRouter();
  const [casas, setCasas] = useState<Casa[] | null>(null);
  const [comAgenda, setComAgenda] = useState<Set<string>>(new Set());
  const [festas, setFestas] = useState<{ local_id: string | null }[]>([]);
  const [checks, setChecks] = useState<{ local_id: string; created_at: string }[]>([]);
  const [agora, setAgora] = useState<Agora[] | null>(null);
  const [r, setR] = useState<Resumo | null>(null);
  const [extra, setExtra] = useState({ denuncias: 0, vencendo: 0, semFlyer: 0, carteira: 0 });
  const [cidade, setCidade] = useState('');
  const [periodo, setPeriodo] = useState<Periodo>(30);
  const [atualizando, setAtualizando] = useState(false);
  const [maisFerramentas, setMaisFerramentas] = useState(false);
  const [enviandoResumo, setEnviandoResumo] = useState(false);
  // 18/12/2026 — "Me avise quando chegar" do cartão Quem está aqui agora (migração 196): só contagens, nunca quem pediu.
  const [querQuem, setQuerQuem] = useState<{ total: number; porCasa: { id: string; n: number }[] } | null>(null);
  // Dez/2026 — entrega justa (migração 181): casas pagas abaixo do combinado, planos com algo por colocar no app, reservas de vaga.
  const [entrega, setEntrega] = useState<{ abaixo: { cidade: string | null }[]; pendentes: { cidade: string | null }[]; reservas: number }>({ abaixo: [], pendentes: [], reservas: 0 });

  const carregar = useCallback(async () => {
    const agoraD = new Date();
    const desde = new Date(Date.now() - 30 * 864e5).toISOString();
    const [c, ag, f, k, rs, ao, dn, dc, v, sf, lb] = await Promise.all([
      supabase.from('locais').select(`id, nome, cidade, categoria, status, plano_comercial, plano_comercial_status, created_at, updated_at, plano_vence_em, ${CAMPOS_FALTAS}`).limit(5000),
      supabase.from('agenda_semanal').select('local_id').eq('ativo', true).limit(10000),
      supabase.from('eventos').select('local_id').eq('status', 'aprovado').gte('data_inicio', agoraD.toISOString()).limit(2000),
      supabase.from('checkins').select('local_id, created_at').gte('created_at', desde).is('cancelado_em', null).limit(10000),
      supabase.rpc('admin_resumo'),
      supabase.rpc('admin_agora_nas_casas'),
      supabase.from('ocorrencias').select('id', { count: 'exact', head: true }).eq('status', 'recebida'),
      supabase.from('denuncias').select('id', { count: 'exact', head: true }).eq('status', 'aberta'),
      supabase.from('banners_app').select('id', { count: 'exact', head: true }).eq('ativo', true)
        .gte('fim', agoraD.toISOString()).lte('fim', new Date(agoraD.getTime() + 3 * 864e5).toISOString()),
      supabase.from('eventos').select('id', { count: 'exact', head: true }).eq('status', 'aprovado').is('foto_capa_url', null)
        .gte('data_inicio', agoraD.toISOString()).lte('data_inicio', new Date(agoraD.getTime() + 7 * 864e5).toISOString()),
      supabase.rpc('admin_lembretes_casas'),
    ]);
    setCasas((c.data as Casa[]) || []);
    void (supabase.from('interesse_recursos') as any).select('local_id').eq('recurso', 'quem_esta_aqui').limit(20000).then(({ data, error }: any) => {
      if (error) return setQuerQuem(null); // sem a migração 196
      const m = new Map<string, number>();
      for (const x of (data as { local_id: string }[]) || []) m.set(x.local_id, (m.get(x.local_id) || 0) + 1);
      setQuerQuem({ total: (data || []).length, porCasa: Array.from(m.entries()).map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n) });
    }, () => setQuerQuem(null));
    void (async () => {
      const pagas = ((c.data as Casa[]) || []).filter((x) => x.status === 'aprovado' && pago(x));
      const [en, sx, rv] = await Promise.all([
        buscarEntregaEquipe(30),
        lerSinaisEntrega(pagas.map((x) => x.id)),
        supabase.from('vaga_reserva').select('id', { count: 'exact', head: true }).eq('status', 'reservada').lte('expira_em', new Date(Date.now() + 24 * 3600e3).toISOString()),
      ]);
      const porCasa = new Map<string, typeof en.linhas>();
      for (const l of en.linhas) if (pagas.some((x) => x.id === l.local_id)) porCasa.set(l.local_id, [...(porCasa.get(l.local_id) || []), l]);
      setEntrega({
        abaixo: Array.from(porCasa.values()).filter((ls) => ['vermelho', 'amarelo'].includes(piorSinal(ls)) && !ls.some((l) => l.compensando_ate)).map((ls) => ({ cidade: ls[0].cidade ?? null })),
        pendentes: pagas.filter((x) => pendentes(itensEntrega(x as any, sx)).length > 0).map((x) => ({ cidade: x.cidade })),
        reservas: rv.error ? 0 : rv.count || 0,
      });
    })();
    setComAgenda(new Set(((ag.data as { local_id: string }[]) || []).map((x) => x.local_id)));
    setFestas((f.data as any[]) || []);
    setChecks((k.data as any[]) || []);
    setR(rs.error ? null : (rs.data as Resumo));
    setAgora(ao.error ? null : ((ao.data as Agora[]) || []));
    setExtra({
      denuncias: (dn.count || 0) + (dc.count || 0), vencendo: v.count || 0, semFlyer: sf.count || 0,
      carteira: lb.error ? 0 : new Set(((lb.data as { local_id: string }[]) || []).map((x) => x.local_id)).size,
    });
  }, []);
  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));

  const cidades = useMemo(() => {
    const m = new Map<string, { total: number; noAr: number; pagos: number; grafias: Map<string, number>; primeira: number }>();
    for (const c of casas || []) {
      if (c.status === 'rejeitado') continue;
      const k = chaveCidade(c.cidade);
      const g = m.get(k) || { total: 0, noAr: 0, pagos: 0, grafias: new Map(), primeira: Infinity };
      g.total += 1;
      if (c.status === 'aprovado') g.noAr += 1;
      if (c.status === 'aprovado' && pago(c)) g.pagos += 1;
      g.primeira = Math.min(g.primeira, new Date(c.created_at).getTime());
      const n = (c.cidade || '').trim() || 'Sem cidade';
      g.grafias.set(n, (g.grafias.get(n) || 0) + 1);
      m.set(k, g);
    }
    return Array.from(m.entries()).map(([k, g]) => ({ chave: k, nome: Array.from(g.grafias.entries()).sort((a, b) => b[1] - a[1])[0][0], ...g }))
      .sort((a, b) => (a.chave === SEM_CIDADE ? 1 : b.chave === SEM_CIDADE ? -1 : b.total - a.total));
  }, [casas]);
  const nomeCidade = cidade ? cidades.find((c) => c.chave === cidade)?.nome || '' : '';
  const naCidade = useCallback((c: { cidade: string | null }) => !cidade || chaveCidade(c.cidade) === cidade, [cidade]);

  const d = useMemo(() => {
    const todas = (casas || []).filter((c) => c.status !== 'rejeitado' && naCidade(c));
    const ids = new Set(todas.map((c) => c.id));
    const corte = periodo ? Date.now() - periodo * 864e5 : 0;
    const noAr = todas.filter((c) => c.status === 'aprovado');
    const porCat = new Map<string, { noAr: number; esperando: number }>();
    for (const c of todas) {
      const k = c.categoria || '';
      const g = porCat.get(k) || { noAr: 0, esperando: 0 };
      if (c.status === 'aprovado') g.noAr += 1; else if (c.status === 'pendente') g.esperando += 1;
      porCat.set(k, g);
    }
    const porPlano = new Map<string, number>();
    for (const c of noAr) { const k = c.plano_comercial || 'freemium'; porPlano.set(k, (porPlano.get(k) || 0) + 1); }
    const corteParada = Date.now() - DIAS_PARADA * 864e5;
    return {
      noAr: noAr.length,
      esperando: todas.filter((c) => c.status === 'pendente').length,
      novas: todas.filter((c) => new Date(c.created_at).getTime() >= corte).length,
      pagos: noAr.filter(pago).length,
      festas: festas.filter((f) => f.local_id && ids.has(f.local_id)).length,
      checkins: checks.filter((k) => ids.has(k.local_id) && new Date(k.created_at).getTime() >= (periodo ? corte : 0)).length,
      vencidos: noAr.filter((c) => situacaoVencimento(c) === 'vencido').length,
      vencendo: noAr.filter((c) => situacaoVencimento(c) === 'vencendo').length,
      semData: noAr.filter((c) => situacaoVencimento(c) === 'semdata').length,
      faltam: noAr.filter((c) => faltasDaCasa(c).length > 0).length,
      aguardando: todas.filter((c) => c.plano_comercial_status === 'aguardando_pagamento').length,
      interesse: todas.filter((c) => c.plano_comercial_status === 'interesse').length,
      semAgenda: noAr.filter((c) => c.categoria === 'lugares' && !comAgenda.has(c.id)).length,
      paradas: noAr.filter((c) => new Date(c.updated_at || c.created_at).getTime() < corteParada).length,
      porCat: Array.from(porCat.entries()).map(([k, g]) => ({ chave: k, nome: nomeCategoria(k || null), ...g })).sort((a, b) => b.noAr + b.esperando - (a.noAr + a.esperando)),
      porPlano: ORDEM_PLANO.filter((p) => porPlano.has(p)).map((p) => ({ plano: p, n: porPlano.get(p) || 0 })),
    };
  }, [casas, festas, checks, comAgenda, naCidade, periodo]);

  const cidadesNovas = cidades.filter((c) => c.chave !== SEM_CIDADE && c.primeira >= Date.now() - 14 * 864e5);
  const qs = (extraQ: Record<string, string>) => new URLSearchParams({ ...(cidade && cidade !== SEM_CIDADE ? { cidade: nomeCidade } : {}), ...extraQ }).toString();
  const abrirCasas = (extraQ: Record<string, string>) => router.push(`/adm/locais?${qs(extraQ)}` as any);

  // Do mais urgente (gente esperando / dinheiro na mesa) para o que melhora a vitrine.
  const itens: Item[] = ([
    { n: extra.denuncias, txt: 'denúncias novas', porque: 'Segurança primeiro: olhar hoje', icone: 'alert-octagon', ir: '/adm/denuncias', cor: '#FF6B6B' },
    { n: d.esperando, txt: 'casas esperando aprovação', porque: 'Quem espera muito desiste', icone: 'map-pin', ir: '/adm/aprovar' },
    { n: r?.pendencias.festas || 0, txt: 'festas esperando aprovação', porque: 'Festa tem data: aprovar antes do dia', icone: 'music', ir: '/adm/aprovar' },
    { n: d.vencidos, txt: 'planos pagos vencidos', porque: 'Cobrar a renovação ou voltar para o Gratuito', icone: 'alert-triangle', ir: `/adm/locais?${qs({ plano: 'vencidos' })}`, cor: '#FF6B6B' },
    { n: d.vencendo, txt: 'planos vencem em até 7 dias', porque: 'Renovar antes de vencer é mais fácil', icone: 'refresh-cw', ir: `/adm/locais?${qs({ plano: 'vencendo' })}`, cor: CA.amarelo },
    { n: entrega.abaixo.filter(naCidade).length, txt: 'casas pagas abaixo do combinado', porque: 'Apareceram menos que a parte justa: compensar antes de reclamar', icone: 'bar-chart-2', ir: '/adm/entrega', cor: '#FF6B6B' },
    { n: entrega.pendentes.filter(naCidade).length, txt: 'planos com algo por colocar no app', porque: 'Pagou e ainda falta frase do banner, cupom, foto ou vencimento', icone: 'check-square', ir: `/adm/locais?${qs({ plano: 'entrega' })}`, cor: CA.amarelo },
    { n: cidade ? 0 : entrega.reservas, txt: 'reservas de vaga vencem em 24h', porque: 'Fechar a venda ou liberar a vaga', icone: 'lock', ir: '/adm/vagas', cor: CA.amarelo },
    { n: d.aguardando, txt: 'casas esperando pagamento', porque: 'Dinheiro na mesa: mandar o link de novo', icone: 'credit-card', ir: `/adm/locais?${qs({ plano: 'aguardando' })}`, cor: CA.verde },
    { n: d.interesse, txt: 'casas querendo plano pago', porque: 'Contato quente: ligar ou mandar os planos', icone: 'trending-up', ir: `/adm/locais?${qs({ plano: 'interesse' })}`, cor: CA.verde },
    { n: r?.pendencias.acoes_marca || 0, txt: 'ações de marca para liberar', porque: 'A marca já pagou: liberar rápido', icone: 'award', ir: '/adm/acoes' },
    { n: extra.semFlyer, txt: 'festas da semana sem flyer', porque: 'Sem flyer, quase ninguém clica', icone: 'image', ir: null },
    { n: d.semAgenda, txt: 'bares sem agenda da semana', porque: 'Não aparecem em Eventos › Nos bares', icone: 'calendar', ir: `/adm/locais?${qs({ plano: 'semagenda' })}` },
    { n: d.faltam, txt: 'casas no ar com cadastro incompleto', porque: 'Sem foto, Instagram, mapa ou WhatsApp', icone: 'alert-circle', ir: `/adm/locais?${qs({ plano: 'falta' })}`, cor: CA.amarelo },
    { n: d.paradas, txt: `casas paradas há mais de ${DIAS_PARADA} dias`, porque: 'Pedir fotos novas mantém o app vivo', icone: 'moon', ir: `/adm/locais?${qs({ plano: 'parada' })}` },
    { n: d.semData, txt: 'planos pagos sem data de vencimento', porque: 'Pôr a data na ficha para o app avisar', icone: 'calendar', ir: `/adm/locais?${qs({ plano: 'semdata' })}` },
    { n: extra.vencendo, txt: 'banners vencem em até 3 dias', porque: 'Hora de oferecer a renovação', icone: 'clock', ir: '/adm/banners' },
    { n: cidade ? 0 : cidadesNovas.length, txt: cidadesNovas.length === 1 ? `cidade nova: ${cidadesNovas[0]?.nome}` : 'cidades novas em 14 dias', porque: 'Primeiras casas puxam as próximas', icone: 'flag', ir: null },
  ] as Item[]).filter((x) => x.n > 0);

  const agoraFiltrado = (agora || []).filter(naCidade);
  const maxCat = Math.max(1, ...d.porCat.map((c) => c.noAr + c.esperando));
  const rotPeriodo = periodo === 7 ? 'em 7 dias' : periodo === 30 ? 'em 30 dias' : 'desde o início';

  const enviarResumoAgora = async () => {
    setEnviandoResumo(true);
    const { data, error } = await supabase.rpc('admin_enviar_resumo_agora');
    setEnviandoResumo(false);
    if (error) Alert.alert('Não deu', error.message);
    else Alert.alert('Resumo enviado', Number(data) > 0 ? `Foi para ${data} aparelho(s) da equipe.` : 'Nenhum celular da equipe está com notificações ligadas. Ligue em Conta › Notificações.');
  };

  return (
    <TelaAdm titulo="Resumo" subtitulo={`${cidade ? nomeCidade : 'Todas as cidades'} · ${rotPeriodo}`} atualizando={atualizando}
      aoAtualizar={async () => { setAtualizando(true); await carregar(); setAtualizando(false); }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingBottom: 10 }}>
        <TouchableOpacity style={[e.chip, !cidade && e.chipOn]} onPress={() => setCidade('')} accessibilityRole="button" accessibilityState={{ selected: !cidade }}>
          <Text style={[e.chipTxt, !cidade && e.chipTxtOn]}>Todas · {cidades.reduce((s, c) => s + c.total, 0)}</Text>
        </TouchableOpacity>
        {cidades.map((c) => (
          <TouchableOpacity key={c.chave} style={[e.chip, cidade === c.chave && e.chipOn]} onPress={() => setCidade(cidade === c.chave ? '' : c.chave)} accessibilityRole="button" accessibilityState={{ selected: cidade === c.chave }}>
            <Text style={[e.chipTxt, cidade === c.chave && e.chipTxtOn]}>{c.nome} · {c.total}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <AvisosNoCelular para="equipe" cores={{ card: CA.card, borda: CA.borda, texto: CA.texto, dim: CA.dim, destaque: CA.rosa }} />

      {casas === null ? <ActivityIndicator color={CA.rosa} style={{ marginTop: 20 }} /> : (
        <>
          {/* 1. Precisa de você */}
          <Text style={sa.secao}>PRECISA DE VOCÊ</Text>
          {itens.length === 0 ? (
            <View style={[sa.card, { flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
              <Feather name="check-circle" size={18} color={CA.verde} /><Text style={[sa.tit, { fontSize: 14 }]}>Tudo em dia. Nada esperando a equipe.</Text>
            </View>
          ) : (
            <View style={sa.lista}>
              {itens.map((x, i) => (
                <TouchableOpacity key={x.txt} style={[e.item, i < itens.length - 1 && sa.borda]} disabled={!x.ir} onPress={() => x.ir && router.push(x.ir as any)} accessibilityRole={x.ir ? 'button' : undefined} accessibilityLabel={`${x.n} ${x.txt}. ${x.porque}`}>
                  <View style={[e.icone, { backgroundColor: (x.cor || CA.rosa) + '22' }]}><Feather name={x.icone} size={16} color={x.cor || CA.rosa} /></View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={e.itemTit}><Text style={{ fontWeight: '900' }}>{x.n}</Text> {x.txt}</Text>
                    <Text style={e.itemSub}>{x.porque}</Text>
                  </View>
                  {!!x.ir && <Feather name="chevron-right" size={16} color={CA.fraco} />}
                </TouchableOpacity>
              ))}
            </View>
          )}
          {/* Dez/2026 — vagas e entrega: quem está onde, quanto sobra e se cada casa paga apareceu o combinado. */}
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
            <TouchableOpacity style={[sa.card, { flex: 1, marginBottom: 0, gap: 4 }]} onPress={() => router.push(`/adm/vagas${cidade && cidade !== SEM_CIDADE ? `?cidade=${encodeURIComponent(nomeCidade)}` : ''}` as any)} accessibilityRole="button">
              <Feather name="grid" size={16} color={CA.rosa} /><Text style={[sa.tit, { fontSize: 13.5 }]}>Mapa de vagas</Text><Text style={e.itemSub}>Quem está onde e quanto sobra</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[sa.card, { flex: 1, marginBottom: 0, gap: 4 }]} onPress={() => router.push('/adm/entrega' as any)} accessibilityRole="button">
              <Feather name="bar-chart-2" size={16} color={CA.rosa} /><Text style={[sa.tit, { fontSize: 13.5 }]}>Recibo de entrega</Text><Text style={e.itemSub}>Cada casa paga apareceu o combinado?</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity style={[sa.card, { flexDirection: 'row', alignItems: 'center', gap: 10 }]} onPress={() => router.push('/resumo-do-dia' as any)} accessibilityRole="button">
            <Feather name="sun" size={16} color={CA.amarelo} />
            <View style={{ flex: 1 }}><Text style={[sa.tit, { fontSize: 13.5 }]}>Resumo dos fundadores</Text><Text style={e.itemSub}>O que chega às 8h30 nos 4 celulares · receita, crescimento e pendências</Text></View>
            <Feather name="chevron-right" size={16} color={CA.fraco} />
          </TouchableOpacity>
          {extra.carteira > 0 && (
            <TouchableOpacity style={[sa.card, { flexDirection: 'row', alignItems: 'center', gap: 10 }]} onPress={() => router.push('/adm/carteira' as any)} accessibilityRole="button">
              <Feather name="briefcase" size={16} color={CA.rosa} />
              <View style={{ flex: 1 }}><Text style={[sa.tit, { fontSize: 13.5 }]}>Carteira de clientes</Text><Text style={e.itemSub}>{extra.carteira} casas com lembrete pendente · cobrar no WhatsApp</Text></View>
              <Feather name="chevron-right" size={16} color={CA.fraco} />
            </TouchableOpacity>
          )}

          {/* 2. Agora nas casas */}
          <Text style={sa.secao}>AGORA NAS CASAS</Text>
          {agora === null ? <Text style={sa.vazio}>Rode a migração 179 para ver o movimento de hoje.</Text> : agoraFiltrado.length === 0 ? (
            <View style={[sa.card, { flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
              <Feather name="moon" size={16} color={CA.dim} /><Text style={[sa.tit, { fontSize: 13.5, flex: 1 }]}>Ninguém fez check-in ou marcou "Eu vou" hoje{cidade ? ` em ${nomeCidade}` : ''}.</Text>
            </View>
          ) : (
            <View style={sa.lista}>
              {agoraFiltrado.slice(0, 10).map((a, i, arr) => (
                <TouchableOpacity key={a.local_id} style={[e.item, i < arr.length - 1 && sa.borda]} onPress={() => router.push(`/adm/local/${a.local_id}` as any)} accessibilityRole="button">
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={e.itemTit} numberOfLines={1}>{a.nome}</Text>
                    <Text style={e.itemSub} numberOfLines={1}>{[a.checkins_hoje && `${a.checkins_hoje} check-in${a.checkins_hoje > 1 ? 's' : ''}`, a.vou_hoje && `${a.vou_hoje} vão hoje`, a.sinais_3h && `termômetro: ${lotacaoTxt(a.lotacao_media)}`, !cidade && a.cidade].filter(Boolean).join(' · ')}</Text>
                  </View>
                  <Text style={e.agoraNum}>{a.checkins_hoje + a.vou_hoje}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          <Text style={[sa.vazio, { marginTop: -2 }]}>Só o total de pessoas por casa. O app não mostra à equipe quem está em cada lugar.</Text>

          {/* 3. Números do cadastro */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, marginBottom: 8 }}>
            <Text style={[sa.secao, { marginTop: 0, marginBottom: 0 }]}>CADASTROS</Text>
            <View style={e.segmento}>
              {([[7, '7d'], [30, '30d'], [0, 'Tudo']] as const).map(([v, rt]) => (
                <TouchableOpacity key={v} style={[e.segBtn, periodo === v && e.segAtivo]} onPress={() => setPeriodo(v)} accessibilityRole="tab" accessibilityState={{ selected: periodo === v }}>
                  <Text style={[e.segTxt, periodo === v && e.segTxtAtivo]}>{rt}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View style={e.grade}>
            {[
              { v: d.noAr, rt: 'casas no ar', ir: () => abrirCasas({}) },
              { v: `+${d.novas}`, rt: `cadastros novos ${rotPeriodo}`, cor: CA.verde, ir: null },
              { v: d.pagos, rt: 'com plano pago', ir: () => abrirCasas({ plano: 'pagos' }) },
              { v: d.noAr ? `${Math.round((d.pagos / d.noAr) * 100)}%` : '0%', rt: 'das casas no ar pagam', ir: null },
              { v: d.festas, rt: 'festas marcadas', ir: null },
              { v: d.checkins, rt: periodo === 0 ? 'check-ins em 30 dias' : `check-ins ${rotPeriodo}`, ir: null },
            ].map((x) => (
              <TouchableOpacity key={x.rt} style={e.caixa} disabled={!x.ir} onPress={() => x.ir?.()} accessibilityRole={x.ir ? 'button' : undefined}>
                <Text style={[e.valor, x.cor ? { color: x.cor } : null]}>{x.v}</Text>
                <Text style={e.rot}>{x.rt}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {r && (
            <View style={[e.grade, { marginTop: 8 }]}>
              <View style={e.caixa}><Text style={e.valor}>{reaisAdm(r.numeros.taxa_ingressos_mes_centavos)}</Text><Text style={e.rot}>taxa de ingressos no mês</Text></View>
              <View style={e.caixa}><Text style={e.valor}>{r.numeros.usuarios}</Text><Text style={e.rot}>pessoas com conta (+{r.numeros.usuarios_7d} em 7 dias)</Text></View>
            </View>
          )}

          {querQuem && (
            <>
              <Text style={sa.secao}>QUEM ESTÁ AQUI · EM BREVE</Text>
              <View style={e.grade}>
                <View style={e.caixa}><Text style={[e.valor, { color: CA.rosa }]}>{querQuem.total}</Text><Text style={e.rot}>Querem o Quem está aqui</Text></View>
              </View>
              {querQuem.porCasa.length > 0 && (
                <View style={[sa.lista, { marginTop: 8 }]}>
                  {querQuem.porCasa.slice(0, 10).map((q, i, arr) => (
                    <TouchableOpacity key={q.id} style={[sa.linha, i < arr.length - 1 && sa.borda]} onPress={() => router.push(`/adm/local/${q.id}` as any)} accessibilityRole="button">
                      <Text style={[sa.tit, { flex: 1, fontSize: 13.5 }]} numberOfLines={1}>{(casas || []).find((c) => c.id === q.id)?.nome || 'Casa'}</Text>
                      <Text style={[sa.tit, { fontSize: 13.5 }]}>{q.n}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              <Text style={[sa.vazio, { marginTop: 4 }]}>Pessoas que tocaram em "Me avise quando chegar". A casa não vê quem pediu.</Text>
            </>
          )}

          <Text style={sa.secao}>POR CATEGORIA</Text>
          {d.porCat.length === 0 ? <Text style={sa.vazio}>Nenhuma casa nesta cidade ainda.</Text> : (
            <View style={sa.lista}>
              {d.porCat.map((c, i) => (
                <TouchableOpacity key={c.chave} style={[e.linhaCat, i < d.porCat.length - 1 && sa.borda]} onPress={() => abrirCasas({ categoria: c.chave || '__vazia' })} accessibilityRole="button" accessibilityLabel={`${c.nome}: ${c.noAr} no ar, ${c.esperando} esperando`}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <Text style={[sa.tit, { fontSize: 13.5 }]}>{c.nome}</Text>
                      <Text style={[sa.tit, { fontSize: 13.5 }]}>{c.noAr}{c.esperando ? <Text style={{ color: CA.amarelo, fontWeight: '700' }}> +{c.esperando}</Text> : null}</Text>
                    </View>
                    <View style={e.barraFundo}>
                      <View style={[e.barra, { width: `${(c.noAr / maxCat) * 100}%` }]} />
                      {c.esperando > 0 && <View style={[e.barra, { width: `${(c.esperando / maxCat) * 100}%`, backgroundColor: CA.amarelo }]} />}
                    </View>
                  </View>
                  <Feather name="chevron-right" size={15} color={CA.fraco} />
                </TouchableOpacity>
              ))}
            </View>
          )}
          <Text style={[sa.vazio, { marginTop: -2 }]}>Rosa: no ar · amarelo: esperando aprovação.</Text>

          <Text style={sa.secao}>POR PLANO</Text>
          <View style={sa.lista}>
            {d.porPlano.map((p, i) => (
              <TouchableOpacity key={p.plano} style={[sa.linha, i < d.porPlano.length - 1 && sa.borda]} onPress={() => abrirCasas({ plano: p.plano })} accessibilityRole="button">
                <Text style={[sa.tit, { flex: 1, fontSize: 13.5 }]}>{NOME_PLANO[p.plano] || p.plano}</Text>
                <Text style={[sa.tit, { fontSize: 13.5 }]}>{p.n}</Text>
                <Feather name="chevron-right" size={15} color={CA.fraco} />
              </TouchableOpacity>
            ))}
          </View>

          {!cidade && (
            <>
              <Text style={sa.secao}>CIDADES</Text>
              <View style={sa.lista}>
                {cidades.map((c, i) => (
                  <TouchableOpacity key={c.chave} style={[sa.linha, i < cidades.length - 1 && sa.borda]} onPress={() => setCidade(c.chave)} accessibilityRole="button">
                    <Text style={[sa.tit, { flex: 1, fontSize: 13.5 }, c.chave === SEM_CIDADE && { color: CA.amarelo }]}>{c.nome}</Text>
                    <Text style={[e.itemSub, { marginRight: 6, marginTop: 0 }]}>{c.noAr} no ar · {c.pagos} pagos</Text>
                    <Text style={[sa.tit, { fontSize: 13.5 }]}>{c.total}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          {/* 09/12/2026 — Protótipo Brasil 2027 (futebol feminino, edital Embratur). Só aparece no Modo equipe. */}
          <TouchableOpacity style={[sa.card, { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 }]} onPress={() => router.push('/adm/brasil2027' as any)} accessibilityRole="button">
            <Text style={{ fontSize: 16 }}>🇧🇷</Text>
            <View style={{ flex: 1 }}><Text style={[sa.tit, { fontSize: 13.5 }]}>Brasil 2027 · protótipo</Text><Text style={e.itemSub}>Futebol feminino para o edital Embratur · só a equipe vê</Text></View>
            <Feather name="chevron-right" size={16} color={CA.fraco} />
          </TouchableOpacity>

          {/* 4. Ferramentas (fechadas para a tela ficar curta) */}
          <TouchableOpacity style={[sa.card, { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 }]} onPress={() => setMaisFerramentas((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: maisFerramentas }}>
            <Feather name="grid" size={16} color={CA.rosa} /><Text style={[sa.tit, { flex: 1, fontSize: 13.5 }]}>Ferramentas da equipe</Text>
            <Feather name={maisFerramentas ? 'chevron-up' : 'chevron-down'} size={16} color={CA.dim} />
          </TouchableOpacity>
          {maisFerramentas && (
            <>
              <View style={e.grade}>
                {[
                  ['Ações de marca', 'gift', '/adm/acoes'], ['Enviar aviso', 'bell', '/adm/push'], ['Novo banner', 'plus-square', '/adm/banner-editar'], ['Denúncias', 'alert-octagon', '/adm/denuncias'],
                  ['Serviços LGBT+', 'map', '/adm/servicos'], ['Pulso LGBT+', 'activity', '/adm/pulso'], ['Auditoria', 'eye', '/adm/auditoria'], ['Carteira', 'briefcase', '/adm/carteira'], ['Experiências', 'heart', '/adm/experiencias'],
                ].map(([t, ic, ir]) => (
                  <TouchableOpacity key={t} style={e.atalho} onPress={() => router.push(ir as any)} accessibilityRole="button">
                    <Feather name={ic as any} size={18} color={CA.rosa} /><Text style={e.atalhoTxt}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TouchableOpacity style={[e.atalho, { width: '100%', marginTop: 8, justifyContent: 'center' }]} onPress={enviarResumoAgora} disabled={enviandoResumo} accessibilityRole="button">
                {enviandoResumo ? <ActivityIndicator color={CA.rosa} /> : <Feather name="sun" size={18} color={CA.amarelo} />}
                <Text style={e.atalhoTxt}>Mandar o resumo do dia agora</Text>
              </TouchableOpacity>
              <Text style={[e.itemSub, { textAlign: 'center', marginTop: 6 }]}>O resumo chega sozinho todo dia às 9h no celular da equipe.</Text>
            </>
          )}
        </>
      )}
    </TelaAdm>
  );
}

const e = StyleSheet.create({
  chip: { borderWidth: 1, borderColor: CA.borda, borderRadius: 999, paddingHorizontal: 12, minHeight: 34, justifyContent: 'center', backgroundColor: CA.card },
  chipOn: { backgroundColor: CA.rosa, borderColor: CA.rosa },
  chipTxt: { color: CA.texto, fontSize: 13, fontWeight: '600' },
  chipTxtOn: { color: '#FFF', fontWeight: '800' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  icone: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  itemTit: { color: CA.texto, fontSize: 14, fontWeight: '600' },
  itemSub: { color: CA.dim, fontSize: 12, marginTop: 2 },
  agoraNum: { color: CA.texto, fontSize: 18, fontWeight: '900' },
  segmento: { flexDirection: 'row', backgroundColor: CA.card, borderWidth: 1, borderColor: CA.borda, borderRadius: 10, padding: 2 },
  segBtn: { paddingHorizontal: 10, minHeight: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  segAtivo: { backgroundColor: '#2A2838' },
  segTxt: { color: CA.dim, fontSize: 12, fontWeight: '600' },
  segTxtAtivo: { color: CA.texto, fontWeight: '800' },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  caixa: { width: '48.5%', backgroundColor: CA.card, borderWidth: 1, borderColor: CA.borda, borderRadius: 14, padding: 12 },
  valor: { color: CA.texto, fontSize: 22, fontWeight: '900' },
  rot: { color: CA.dim, fontSize: 12, marginTop: 2 },
  linhaCat: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 11 },
  barraFundo: { flexDirection: 'row', height: 6, borderRadius: 3, backgroundColor: '#232230', overflow: 'hidden', marginTop: 6 },
  barra: { height: 6, backgroundColor: CA.rosa },
  atalho: { width: '48.5%', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: CA.card, borderWidth: 1, borderColor: CA.borda, borderRadius: 14, padding: 14 },
  atalhoTxt: { color: CA.texto, fontSize: 13.5, fontWeight: '800' },
});
