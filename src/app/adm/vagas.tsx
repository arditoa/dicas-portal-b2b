// Modo equipe · Mapa de vagas (dez/2026): quem está em cada espaço vendido, quantas vagas sobram e quem está reservado.
// Por cidade: Fundador (cidade toda) e, em cada categoria, Premium (12) e Intermediário (24). Embaixo, os Patrocínios Master
// (1 por página, valem para o app todo) e as Festas em destaque (avulsas no ar por dia e as 4 do plano de cada marca).
// Reservar = segura a vaga por 48h enquanto a venda fecha. Categoria cheia = lista de espera. Migração 181.
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Linking, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import TelaAdm, { CA, sa } from '../../components/adm/TelaAdm';
import { CATEGORIA_REAL_LABEL } from '../../lib/categorias';
import { supabase } from '../../lib/supabase';
import { dataCurta, diasParaVencer } from '../../lib/adm/vencimento';
import {
  CAPACIDADE_PADRAO, CasaVaga, FESTAS_AVULSAS_MAX, FESTAS_DO_PLANO_MES, GrupoVagas, HORAS_RESERVA, NOME_PLANO_VAGA, PlanoVaga, Reserva,
  chaveCidade, conflitosFundador, horasRestantes, lerCapacidade, montarVagas, mudarReserva, reservarVaga,
} from '../../lib/adm/vagas';

type Master = { categoria: string; titulo: string; local_id: string | null; ativo: boolean | null; inicio: string | null; fim: string | null };
type Festa = { id: string; titulo: string; data_inicio: string; local_id: string | null; destaque_secoes: string[] | null; locais: { nome: string; cidade: string | null } | null };

const nomeCat = (c: string) => (c === 'lugares' ? 'Bares & Vida Noturna' : c === 'eventos' ? 'Festas & Eventos' : CATEGORIA_REAL_LABEL[c] || c);
const PAGINAS_MASTER: { slug: string; nome: string }[] = [
  { slug: 'destaques', nome: 'Destaques' }, { slug: 'bares', nome: 'Bares & Vida Noturna' }, { slug: 'festas', nome: 'Festas & Eventos' },
  { slug: 'gastronomia', nome: 'Gastronomia' }, { slug: 'trip', nome: 'Dicas Trip' }, { slug: 'servicos', nome: 'Serviços' },
  { slug: 'beleza', nome: 'Beleza' }, { slug: 'cultura', nome: 'Cultura & Lazer' }, { slug: 'artistas', nome: 'Artistas' },
  { slug: 'saude', nome: 'Saúde' }, { slug: 'produtos', nome: 'Moda & Acessórios' }, { slug: 'mais18', nome: 'Espaços 18+' },
];
const hojeBR = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const diaBR = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const somaDias = (ymd: string, n: number) => { const d = new Date(`${ymd}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const rotDia = (ymd: string) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', timeZone: 'UTC' }).replace('.', '');

function linkWhats(tel: string, texto: string) {
  let n = (tel || '').replace(/\D/g, '');
  if (n.length === 10 || n.length === 11) n = '55' + n;
  return `https://api.whatsapp.com/send?phone=${n}&text=${encodeURIComponent(texto)}`;
}

export default function MapaDeVagas() {
  const router = useRouter();
  const params = useLocalSearchParams<{ cidade?: string }>();
  const [casas, setCasas] = useState<CasaVaga[] | null>(null);
  const [reservas, setReservas] = useState<Reserva[]>([]);
  const [semTabela, setSemTabela] = useState(false);
  const [masters, setMasters] = useState<Master[]>([]);
  const [festas, setFestas] = useState<Festa[]>([]);
  const [festasMes, setFestasMes] = useState<Festa[]>([]);
  const [cap, setCap] = useState(CAPACIDADE_PADRAO);
  const [cidade, setCidade] = useState<string>(params.cidade || '');
  const [aberta, setAberta] = useState<string | null>(null);
  const [verVazias, setVerVazias] = useState(false);
  const [form, setForm] = useState<{ plano: PlanoVaga | 'master'; categoria: string; espera: boolean } | null>(null);
  const [contato, setContato] = useState('');
  const [telefone, setTelefone] = useState('');
  const [nota, setNota] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [atualizando, setAtualizando] = useState(false);

  const carregar = useCallback(async () => {
    const hoje = hojeBR();
    const inicioMes = `${hoje.slice(0, 7)}-01T00:00:00-03:00`;
    const [c, r, m, f, fm, capacidade] = await Promise.all([
      supabase.from('locais').select('id, nome, cidade, bairro, categoria, status, plano_comercial, plano_comercial_status, plano_vence_em, logo_url, foto_capa_url').eq('status', 'aprovado').limit(5000),
      supabase.from('vaga_reserva').select('*').in('status', ['reservada', 'espera']).order('criado_em'),
      supabase.from('categoria_patrocinio').select('categoria, titulo, local_id, ativo, inicio, fim'),
      supabase.from('eventos').select('id, titulo, data_inicio, local_id, destaque_secoes, locais(nome, cidade)').eq('status', 'aprovado')
        .gte('data_inicio', new Date(Date.now() - 6 * 3600e3).toISOString()).lte('data_inicio', new Date(Date.now() + 15 * 864e5).toISOString()).limit(1000),
      supabase.from('eventos').select('id, titulo, data_inicio, local_id, destaque_secoes, locais(nome, cidade)').contains('destaque_secoes', ['plano_festa'])
        .gte('data_inicio', inicioMes).limit(1000),
      lerCapacidade(),
    ]);
    setCasas((c.data as CasaVaga[]) || []);
    setSemTabela(!!r.error);
    setReservas(r.error ? [] : ((r.data as Reserva[]) || []));
    setMasters((m.data as Master[]) || []);
    setFestas(((f.data as any[]) || []).filter((x) => (x.destaque_secoes || []).some((s: string) => s === 'patrocinado' || s === 'plano_festa')));
    setFestasMes((fm.data as any[]) || []);
    setCap(capacidade);
  }, []);
  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));

  // Cidades com casas no ar (a mais cheia primeiro).
  const cidades = useMemo(() => {
    const m = new Map<string, { nome: string; n: number }>();
    for (const c of casas || []) {
      const k = chaveCidade(c.cidade);
      if (!k) continue;
      const g = m.get(k) || { nome: (c.cidade || '').trim(), n: 0 };
      g.n += 1; m.set(k, g);
    }
    return Array.from(m.entries()).map(([k, g]) => ({ chave: k, ...g })).sort((a, b) => b.n - a.n);
  }, [casas]);
  const cidadeAtual = cidade && cidades.some((c) => c.chave === chaveCidade(cidade)) ? chaveCidade(cidade) : cidades[0]?.chave || '';
  const nomeCidade = cidades.find((c) => c.chave === cidadeAtual)?.nome || '';

  const categorias = Object.keys(CATEGORIA_REAL_LABEL);
  const mapa = useMemo(() => (casas ? montarVagas(casas, reservas, nomeCidade, cap, categorias) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [casas, reservas, nomeCidade, cap]);
  const conflitos = useMemo(() => conflitosFundador((casas || []).filter((c) => chaveCidade(c.cidade) === cidadeAtual)), [casas, cidadeAtual]);
  const comAlgo = (g: { premium: GrupoVagas; intermediario: GrupoVagas }) => [g.premium, g.intermediario].some((x) => x.ocupadas.length + x.aguardando.length + x.reservas.length + x.espera.length > 0);
  const casasNaCat = (cat: string) => (casas || []).filter((c) => chaveCidade(c.cidade) === cidadeAtual && c.categoria === cat).length;
  const cats = (mapa?.porCategoria || []).slice().sort((a, b) => casasNaCat(b.categoria) - casasNaCat(a.categoria));
  const catsCheias = cats.filter((g) => comAlgo(g) || casasNaCat(g.categoria) > 0);
  const catsVazias = cats.filter((g) => !(comAlgo(g) || casasNaCat(g.categoria) > 0));

  // Festas em destaque nos próximos 14 dias, nesta cidade.
  const festasCidade = festas.filter((f) => chaveCidade(f.locais?.cidade) === cidadeAtual);
  const dias = useMemo(() => {
    const hoje = hojeBR();
    return Array.from({ length: 14 }, (_, i) => somaDias(hoje, i)).map((d) => {
      const avulsas = festasCidade.filter((f) => (f.destaque_secoes || []).includes('patrocinado') && [diaBR(f.data_inicio), somaDias(diaBR(f.data_inicio), -1)].includes(d)).length;
      const doPlano = festasCidade.filter((f) => (f.destaque_secoes || []).includes('plano_festa') && diaBR(f.data_inicio) >= d).length;
      return { d, avulsas, doPlano };
    });
  }, [festasCidade]);
  const usoPlano = useMemo(() => {
    const m = new Map<string, { nome: string; n: number }>();
    for (const f of festasMes) {
      if (!f.local_id || chaveCidade(f.locais?.cidade) !== cidadeAtual) continue;
      const g = m.get(f.local_id) || { nome: f.locais?.nome || 'Marca', n: 0 };
      g.n += 1; m.set(f.local_id, g);
    }
    return Array.from(m.entries()).map(([id, g]) => ({ id, ...g })).sort((a, b) => b.n - a.n);
  }, [festasMes, cidadeAtual]);

  const agora = Date.now();
  const masterNoAr = (slug: string) => masters.find((m) => m.categoria === slug && m.ativo !== false && (!m.inicio || new Date(m.inicio).getTime() <= agora) && (!m.fim || new Date(m.fim).getTime() >= agora));

  const abrirForm = (plano: PlanoVaga | 'master', categoria: string, espera: boolean) => {
    if (semTabela) return Alert.alert('Falta a migração', 'Rode a migração 181 no Supabase para reservar vagas e montar a lista de espera.');
    setContato(''); setTelefone(''); setNota(''); setForm({ plano, categoria, espera });
  };
  const salvar = async () => {
    if (!form) return;
    if (!contato.trim()) return Alert.alert('Reserva', 'Escreva o nome da casa ou da pessoa.');
    setSalvando(true);
    const erro = await reservarVaga({ cidade: form.plano === 'master' ? 'Brasil' : nomeCidade, categoria: form.categoria, plano: form.plano, contato: contato.trim(), telefone: telefone.trim(), nota: nota.trim(), espera: form.espera });
    setSalvando(false);
    if (erro) return Alert.alert('Reserva', erro);
    setForm(null);
    void carregar();
    Alert.alert('Pronto', form.espera ? 'Entrou na lista de espera. Quando abrir vaga, o Mapa avisa.' : `Vaga segura por ${HORAS_RESERVA} horas.`);
  };
  const acaoReserva = (r: Reserva) => Alert.alert(r.contato || 'Reserva', r.status === 'espera' ? 'Na lista de espera.' : `Segura por mais ${horasRestantes(r)}h.`, [
    ...(r.telefone ? [{ text: 'WhatsApp', onPress: () => Linking.openURL(linkWhats(r.telefone!, r.status === 'espera'
      ? `Oi, ${r.contato}! Abriu uma vaga ${NOME_PLANO_VAGA[r.plano]} no Dicas LGBT+. Ainda tem interesse? Posso segurar para você por 48 horas.`
      : `Oi, ${r.contato}! Sua vaga ${NOME_PLANO_VAGA[r.plano]} no Dicas LGBT+ está reservada até ${r.expira_em ? new Date(r.expira_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''}. Vamos fechar?`)).catch(() => {}) }] : []),
    ...(r.status === 'reservada' ? [{ text: '+48h', onPress: async () => { const e = await mudarReserva(r.id, 'reservada', { expira_em: new Date(Date.now() + HORAS_RESERVA * 3600e3).toISOString() }); if (e) Alert.alert('Reserva', e); void carregar(); } }] : []),
    ...(r.status === 'espera' ? [{ text: 'Reservar 48h', onPress: async () => { const e = await mudarReserva(r.id, 'reservada', { expira_em: new Date(Date.now() + HORAS_RESERVA * 3600e3).toISOString() }); if (e) Alert.alert('Reserva', e); void carregar(); } }] : []),
    { text: 'Fechou: venda feita', onPress: async () => { const e = await mudarReserva(r.id, 'fechada'); if (e) Alert.alert('Reserva', e); else Alert.alert('Boa!', 'Agora ative o plano na ficha da casa para ela ocupar a vaga.'); void carregar(); } },
    { text: 'Tirar', style: 'destructive' as const, onPress: async () => { const e = await mudarReserva(r.id, 'cancelada'); if (e) Alert.alert('Reserva', e); void carregar(); } },
    { text: 'Voltar', style: 'cancel' as const },
  ]);

  const Barra = ({ g }: { g: GrupoVagas }) => {
    const usadas = g.ocupadas.length + g.aguardando.length + g.reservas.length;
    const pct = (n: number) => `${Math.min(100, (100 * n) / Math.max(1, g.capacidade))}%` as any;
    return (
      <View style={e.barra} accessibilityLabel={`${usadas} de ${g.capacidade} vagas usadas`}>
        <View style={[e.barraParte, { width: pct(g.ocupadas.length), backgroundColor: CA.rosa }]} />
        <View style={[e.barraParte, { width: pct(g.aguardando.length + g.reservas.length), backgroundColor: CA.amarelo }]} />
      </View>
    );
  };

  const Grupo = ({ g, titulo }: { g: GrupoVagas; titulo: string }) => {
    const chave = `${g.plano}:${g.categoria}`;
    const ver = aberta === chave;
    const usadas = g.ocupadas.length + g.aguardando.length + g.reservas.length;
    return (
      <View style={[sa.card, { paddingVertical: 10 }]}>
        <TouchableOpacity style={{ gap: 6 }} onPress={() => setAberta(ver ? null : chave)} accessibilityRole="button" accessibilityState={{ expanded: ver }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={[sa.tit, { flex: 1, fontSize: 13.5 }]}>{titulo}</Text>
            <Text style={[e.conta, g.lotada && { color: CA.amarelo }]}>{usadas}/{g.capacidade}</Text>
            <Text style={[e.livre, { color: g.lotada ? CA.amarelo : CA.verde }]}>{g.lotada ? 'Lotada' : `${g.livres} livre${g.livres === 1 ? '' : 's'}`}</Text>
            <Feather name={ver ? 'chevron-up' : 'chevron-down'} size={15} color={CA.fraco} />
          </View>
          <Barra g={g} />
          {(g.reservas.length > 0 || g.espera.length > 0 || g.aguardando.length > 0) && (
            <Text style={sa.sub}>{[g.aguardando.length && `${g.aguardando.length} esperando pagamento`, g.reservas.length && `${g.reservas.length} reservada${g.reservas.length > 1 ? 's' : ''}`, g.espera.length && `${g.espera.length} na lista de espera`].filter(Boolean).join(' · ')}</Text>
          )}
        </TouchableOpacity>
        {ver && (
          <View style={{ marginTop: 10, gap: 2 }}>
            {g.ocupadas.map((c) => {
              const d = diasParaVencer(c);
              return (
                <TouchableOpacity key={c.id} style={e.vaga} onPress={() => router.push(`/adm/local/${c.id}` as any)} accessibilityRole="button">
                  <View style={[e.ponto, { backgroundColor: CA.rosa }]} />
                  <View style={{ flex: 1 }}><Text style={sa.tit}>{c.nome}</Text><Text style={sa.sub}>{[c.bairro, c.plano_vence_em ? `vence ${dataCurta(c.plano_vence_em)}` : 'sem vencimento'].filter(Boolean).join(' · ')}</Text></View>
                  {d !== null && d <= 7 && <Text style={[e.livre, { color: d < 0 ? '#FF6B6B' : CA.amarelo }]}>{d < 0 ? 'Vencido' : `${d}d`}</Text>}
                  <Feather name="chevron-right" size={15} color={CA.fraco} />
                </TouchableOpacity>
              );
            })}
            {g.aguardando.map((c) => (
              <TouchableOpacity key={c.id} style={e.vaga} onPress={() => router.push(`/adm/local/${c.id}` as any)} accessibilityRole="button">
                <View style={[e.ponto, { backgroundColor: CA.amarelo }]} />
                <View style={{ flex: 1 }}><Text style={sa.tit}>{c.nome}</Text><Text style={sa.sub}>Esperando pagamento · a vaga fica guardada</Text></View>
                <Feather name="chevron-right" size={15} color={CA.fraco} />
              </TouchableOpacity>
            ))}
            {g.reservas.map((r) => (
              <TouchableOpacity key={r.id} style={e.vaga} onPress={() => acaoReserva(r)} accessibilityRole="button">
                <View style={[e.ponto, { backgroundColor: CA.amarelo }]} />
                <View style={{ flex: 1 }}><Text style={sa.tit}>{r.contato || 'Reserva'}</Text><Text style={sa.sub}>Reservada · faltam {horasRestantes(r)}h{r.nota ? ` · ${r.nota}` : ''}</Text></View>
                <Feather name="more-horizontal" size={16} color={CA.fraco} />
              </TouchableOpacity>
            ))}
            {Array.from({ length: Math.min(g.livres, 3) }).map((_, i) => (
              <View key={`l${i}`} style={e.vaga}><View style={[e.ponto, { backgroundColor: 'transparent', borderWidth: 1, borderColor: CA.fraco }]} /><Text style={[sa.sub, { flex: 1 }]}>Vaga livre</Text></View>
            ))}
            {g.livres > 3 && <Text style={[sa.sub, { marginLeft: 22 }]}>+ {g.livres - 3} vagas livres</Text>}
            {g.espera.length > 0 && <Text style={[sa.secao, { marginTop: 10 }]}>LISTA DE ESPERA</Text>}
            {g.espera.map((r, i) => (
              <TouchableOpacity key={r.id} style={e.vaga} onPress={() => acaoReserva(r)} accessibilityRole="button">
                <Text style={[e.conta, { width: 18 }]}>{i + 1}</Text>
                <View style={{ flex: 1 }}><Text style={sa.tit}>{r.contato}</Text><Text style={sa.sub}>Desde {dataCurta(r.criado_em)}{r.nota ? ` · ${r.nota}` : ''}</Text></View>
                <Feather name="more-horizontal" size={16} color={CA.fraco} />
              </TouchableOpacity>
            ))}
            {!g.lotada && g.espera.length > 0 && <Text style={[sa.sub, { color: CA.verde, marginTop: 4 }]}>Abriu vaga: chame o 1º da lista de espera antes de vender para outro.</Text>}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              {!g.lotada && (
                <TouchableOpacity style={sa.botaoSec} onPress={() => abrirForm(g.plano, g.plano === 'fundador' ? '__app' : g.categoria, false)} accessibilityRole="button">
                  <Feather name="lock" size={13} color={CA.texto} /><Text style={sa.botaoSecTxt}>Reservar {HORAS_RESERVA}h</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={sa.botaoSec} onPress={() => abrirForm(g.plano, g.plano === 'fundador' ? '__app' : g.categoria, true)} accessibilityRole="button">
                <Feather name="list" size={13} color={CA.texto} /><Text style={sa.botaoSecTxt}>Lista de espera</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    );
  };

  return (
    <TelaAdm titulo="Mapa de vagas" subtitulo={nomeCidade ? `${nomeCidade} · quem está onde e quanto sobra` : 'Quem está onde e quanto sobra'} voltar atualizando={atualizando}
      aoAtualizar={async () => { setAtualizando(true); await carregar(); setAtualizando(false); }}>
      {casas === null ? <ActivityIndicator color={CA.rosa} /> : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingBottom: 6 }}>
            {cidades.map((c) => (
              <TouchableOpacity key={c.chave} style={[e.chip, cidadeAtual === c.chave && e.chipOn]} onPress={() => { setCidade(c.nome); setAberta(null); }} accessibilityRole="button" accessibilityState={{ selected: cidadeAtual === c.chave }}>
                <Text style={[e.chipTxt, cidadeAtual === c.chave && e.chipTxtOn]}>{c.nome} · {c.n}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          {semTabela && <Text style={[sa.sub, { color: CA.amarelo, marginTop: 6 }]}>Reservas e lista de espera aparecem depois da migração 181.</Text>}
          <View style={e.legenda}>
            <View style={e.legItem}><View style={[e.ponto, { backgroundColor: CA.rosa }]} /><Text style={sa.sub}>No ar</Text></View>
            <View style={e.legItem}><View style={[e.ponto, { backgroundColor: CA.amarelo }]} /><Text style={sa.sub}>Reservada ou esperando pagamento</Text></View>
            <View style={e.legItem}><View style={[e.ponto, { borderWidth: 1, borderColor: CA.fraco }]} /><Text style={sa.sub}>Livre</Text></View>
          </View>

          {mapa && (
            <>
              <Text style={sa.secao}>FUNDADOR · BANNER DA HOME</Text>
              <Grupo g={mapa.fundador} titulo={`Fundadores em ${nomeCidade}`} />
              {conflitos.length > 0 && (
                <View style={[sa.card, { borderColor: '#FF6B6B', flexDirection: 'row', gap: 10 }]}>
                  <Feather name="alert-triangle" size={16} color="#FF6B6B" style={{ marginTop: 2 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={sa.tit}>Fundador repetido no mesmo bairro</Text>
                    {conflitos.map((x) => <Text key={x.chave} style={sa.sub}>{x.casas.map((c) => c.nome).join(' e ')} · {nomeCat(x.casas[0].categoria || '')} · {x.casas[0].bairro}</Text>)}
                    <Text style={[sa.sub, { marginTop: 4 }]}>A regra é 1 Fundador por categoria em cada bairro. Ver se foi combinado assim.</Text>
                  </View>
                </View>
              )}

              <Text style={sa.secao}>POR CATEGORIA · PREMIUM E INTERMEDIÁRIO</Text>
              <Text style={[sa.sub, { marginBottom: 8 }]}>Premium: banner no topo da categoria (4 por vez). Intermediário: cupom na faixa de ofertas.</Text>
              {catsCheias.map((g) => (
                <View key={g.categoria}>
                  <Text style={[sa.tit, { marginTop: 6, marginBottom: 6, color: CA.dim }]}>{nomeCat(g.categoria)} · {casasNaCat(g.categoria)} casas</Text>
                  <Grupo g={g.premium} titulo="Premium" />
                  <Grupo g={g.intermediario} titulo="Intermediário" />
                </View>
              ))}
              {catsVazias.length > 0 && (
                <TouchableOpacity style={sa.mais} onPress={() => setVerVazias(!verVazias)} accessibilityRole="button">
                  <Text style={sa.maisTxt}>{verVazias ? 'Esconder' : `Mais ${catsVazias.length} categorias sem casas aqui`}</Text>
                  <Feather name={verVazias ? 'chevron-up' : 'chevron-down'} size={14} color={CA.rosa} />
                </TouchableOpacity>
              )}
              {verVazias && catsVazias.map((g) => (
                <View key={g.categoria}>
                  <Text style={[sa.tit, { marginTop: 6, marginBottom: 6, color: CA.dim }]}>{nomeCat(g.categoria)}</Text>
                  <Grupo g={g.premium} titulo="Premium" />
                  <Grupo g={g.intermediario} titulo="Intermediário" />
                </View>
              ))}
            </>
          )}

          <Text style={sa.secao}>PATROCÍNIO MASTER · 1 POR PÁGINA (APP TODO)</Text>
          <View style={sa.lista}>
            {PAGINAS_MASTER.map((p, i) => {
              const m = masterNoAr(p.slug);
              const res = reservas.filter((r) => r.plano === 'master' && r.categoria === p.slug);
              return (
                <TouchableOpacity key={p.slug} style={[sa.linha, i < PAGINAS_MASTER.length - 1 && sa.borda]} onPress={() => (m ? router.push(`/adm/master-editar?categoria=${p.slug}` as any) : Alert.alert(p.nome, 'Vaga de Patrocínio Master livre.', [
                  { text: 'Cadastrar patrocinador', onPress: () => router.push(`/adm/master-editar?categoria=${p.slug}` as any) },
                  { text: `Reservar ${HORAS_RESERVA}h`, onPress: () => abrirForm('master', p.slug, false) },
                  { text: 'Voltar', style: 'cancel' },
                ]))} accessibilityRole="button">
                  <View style={[e.ponto, m ? { backgroundColor: CA.rosa } : res.length ? { backgroundColor: CA.amarelo } : { borderWidth: 1, borderColor: CA.fraco }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={sa.tit}>{p.nome}</Text>
                    <Text style={sa.sub}>{m ? `${m.titulo}${m.fim ? ` · até ${dataCurta(m.fim)}` : ''}` : res.length ? `Reservada: ${res[0].contato}` : 'Livre · R$ 2.000/mês'}</Text>
                  </View>
                  <Feather name="chevron-right" size={15} color={CA.fraco} />
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={sa.secao}>FESTAS EM DESTAQUE · PRÓXIMOS 14 DIAS</Text>
          <View style={sa.card}>
            <Text style={sa.sub}>Avulsas (R$ 89) aparecem 1 dia antes e no dia, até {FESTAS_AVULSAS_MAX} ao mesmo tempo. Do plano aparecem todos os dias até a festa. O carrossel mostra 6 por vez.</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginTop: 10 }}>
              {dias.map((x) => {
                const total = x.avulsas + x.doPlano;
                const cheio = x.avulsas >= FESTAS_AVULSAS_MAX;
                return (
                  <View key={x.d} style={[e.dia, cheio && { borderColor: CA.amarelo }]} accessibilityLabel={`${rotDia(x.d)}: ${x.avulsas} avulsas e ${x.doPlano} do plano`}>
                    <Text style={e.diaRot}>{rotDia(x.d)}</Text>
                    <Text style={[e.diaN, cheio && { color: CA.amarelo }]}>{total}</Text>
                    <Text style={e.diaSub}>{x.avulsas}/{FESTAS_AVULSAS_MAX} av.</Text>
                    <Text style={e.diaSub}>{x.doPlano} plano</Text>
                  </View>
                );
              })}
            </ScrollView>
            {dias.some((x) => x.avulsas + x.doPlano > 6) && <Text style={[sa.sub, { marginTop: 8 }]}>Dias com mais de 6 festas: o carrossel gira a cada 10 min para todas aparecerem.</Text>}
          </View>
          <Text style={[sa.tit, { marginTop: 4, marginBottom: 6, color: CA.dim }]}>Festas do plano usadas neste mês ({FESTAS_DO_PLANO_MES} por marca)</Text>
          {usoPlano.length === 0 ? <Text style={sa.vazio}>Nenhuma marca usou festas do plano neste mês em {nomeCidade}.</Text> : (
            <View style={sa.lista}>
              {usoPlano.map((u, i) => (
                <TouchableOpacity key={u.id} style={[sa.linha, i < usoPlano.length - 1 && sa.borda]} onPress={() => router.push(`/adm/local/${u.id}` as any)} accessibilityRole="button">
                  <Text style={[sa.tit, { flex: 1 }]}>{u.nome}</Text>
                  <Text style={[e.conta, u.n >= FESTAS_DO_PLANO_MES && { color: CA.amarelo }]}>{u.n}/{FESTAS_DO_PLANO_MES}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </>
      )}

      <Modal visible={!!form} transparent animationType="slide" onRequestClose={() => setForm(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={e.fundo}>
          <View style={e.folha}>
            <Text style={[sa.tit, { fontSize: 16 }]}>{form?.espera ? 'Lista de espera' : `Reservar por ${HORAS_RESERVA} horas`}</Text>
            <Text style={[sa.sub, { marginBottom: 12 }]}>{form ? `${NOME_PLANO_VAGA[form.plano]}${form.plano === 'fundador' ? ` · ${nomeCidade}` : form.plano === 'master' ? ` · ${PAGINAS_MASTER.find((p) => p.slug === form.categoria)?.nome}` : ` · ${nomeCat(form.categoria)} · ${nomeCidade}`}` : ''}</Text>
            <TextInput style={sa.campoBusca} placeholder="Casa ou pessoa" placeholderTextColor={CA.fraco} value={contato} onChangeText={setContato} accessibilityLabel="Casa ou pessoa" />
            <TextInput style={[sa.campoBusca, { marginTop: 8 }]} placeholder="WhatsApp (opcional)" placeholderTextColor={CA.fraco} value={telefone} onChangeText={setTelefone} keyboardType="phone-pad" accessibilityLabel="WhatsApp" />
            <TextInput style={[sa.campoBusca, { marginTop: 8 }]} placeholder="Observação (opcional)" placeholderTextColor={CA.fraco} value={nota} onChangeText={setNota} accessibilityLabel="Observação" />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
              <TouchableOpacity style={[sa.botaoSec, { flex: 1 }]} onPress={() => setForm(null)} accessibilityRole="button"><Text style={sa.botaoSecTxt}>Cancelar</Text></TouchableOpacity>
              <TouchableOpacity style={[sa.botao, { flex: 1 }]} onPress={salvar} disabled={salvando} accessibilityRole="button">
                {salvando ? <ActivityIndicator color="#FFF" /> : <Text style={sa.botaoTxt}>{form?.espera ? 'Pôr na lista' : 'Reservar'}</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </TelaAdm>
  );
}

const e = StyleSheet.create({
  chip: { borderWidth: 1, borderColor: CA.borda, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: CA.card },
  chipOn: { backgroundColor: CA.texto, borderColor: CA.texto },
  chipTxt: { color: CA.texto, fontSize: 12.5, fontWeight: '600' },
  chipTxtOn: { color: CA.bg },
  legenda: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10 },
  legItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ponto: { width: 10, height: 10, borderRadius: 5 },
  barra: { height: 6, borderRadius: 3, backgroundColor: '#232230', flexDirection: 'row', overflow: 'hidden' },
  barraParte: { height: 6 },
  conta: { color: CA.texto, fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  livre: { fontSize: 11.5, fontWeight: '700' },
  vaga: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  dia: { width: 64, borderWidth: 1, borderColor: CA.borda, borderRadius: 12, paddingVertical: 8, alignItems: 'center', gap: 1 },
  diaRot: { color: CA.dim, fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
  diaN: { color: CA.texto, fontSize: 18, fontWeight: '800' },
  diaSub: { color: CA.fraco, fontSize: 10 },
  fundo: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' },
  folha: { backgroundColor: CA.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 18, paddingBottom: 34 },
});
