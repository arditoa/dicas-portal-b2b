// Resumo do dia dos fundadores (dez/2026, migração 182). A notificação das 8h30 abre esta tela.
// Ordem fixa, para ler em 30 segundos: receita → crescimento → movimento → entrega justa → vagas → precisa de alguém.
// Às segundas mostra a semana passada, comparada com a de antes. Só números somados e nomes de casa (nunca de cliente).
// Quem vê: a equipe (admin) e as contas cujo telefone está na lista resumo_destinatarios.
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import TelaAdm, { CA, sa } from '../components/adm/TelaAdm';
import { supabase } from '../lib/supabase';

type Dados = {
  data: string; semanal: boolean; periodo: string;
  receita: { pagas: number; fundador: number; premium: number; intermediario: number; mensal_estimada: number; masters_no_ar: number; vencidas: number; vencem_7d: number;
    sem_vencimento: number; esperando_pagamento: number; querem_plano: number; taxa_ingressos_centavos: number; taxa_ingressos_mes_centavos: number };
  crescimento: { contas: number; contas_antes: number; contas_7d: number; contas_total: number; casas_novas: number; casas_no_ar: number; cidades: number };
  movimento: { checkins: number; checkins_antes: number; eu_vou: number; ingressos: number; festas_7d: number; mais_movimentada: string | null };
  entrega: { abaixo: number; casas: { nome: string; pct: number }[] };
  vagas: { cidade: string; fundador: number; premium: number; intermediario: number }[];
  pendencias: { casas: number; festas: number; acoes_marca: number; denuncias: number; reservas_vencendo: number };
};
type Dest = { telefone: string; nome: string | null; ativo: boolean; tem_conta: boolean; aparelhos: number };

const reais = (v: number) => `R$ ${Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
const centavos = (c: number) => reais((c || 0) / 100);
const telBonito = (t: string) => (t.length === 11 ? `(${t.slice(0, 2)}) ${t.slice(2, 7)}-${t.slice(7)}` : t);
function variacao(agora: number, antes: number): { txt: string; cor: string } | null {
  if (!antes && !agora) return null;
  if (!antes) return { txt: 'novo', cor: CA.verde };
  const p = Math.round(((agora - antes) / antes) * 100);
  return { txt: `${p > 0 ? '+' : ''}${p}%`, cor: p > 0 ? CA.verde : p < 0 ? '#FF6B6B' : CA.dim };
}

export default function ResumoDoDia() {
  const router = useRouter();
  const [d, setD] = useState<Dados | null>(null);
  const [dest, setDest] = useState<Dest[]>([]);
  const [erro, setErro] = useState('');
  const [mandando, setMandando] = useState(false);
  const [atualizando, setAtualizando] = useState(false);

  const carregar = useCallback(async () => {
    const [r, s] = await Promise.all([supabase.rpc('resumo_fundadores_hoje'), supabase.rpc('resumo_destinatarios_status')]);
    if (r.error) {
      setErro(r.error.message.includes('resumo_fundadores_hoje') ? 'Falta rodar a migração 182 no Supabase.' : r.error.code === '42501' ? 'Esta tela é só para os fundadores do Dicas.' : r.error.message);
      return;
    }
    setErro('');
    setD(r.data as Dados);
    setDest((s.data as Dest[]) || []);
  }, []);
  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));

  const mandarAgora = async () => {
    setMandando(true);
    const { data, error } = await supabase.rpc('mandar_resumo_fundadores_agora');
    setMandando(false);
    if (error) Alert.alert('Não deu', error.message);
    else Alert.alert('Enviado', Number(data) > 0 ? `Foi para ${data} celular(es).` : 'Ninguém da lista está com o app e as notificações ligadas ainda.');
  };

  const Linha = ({ icone, cor, txt, sub, n, ir, extra }: { icone: keyof typeof Feather.glyphMap; cor?: string; txt: string; sub?: string; n?: string | number; ir?: string; extra?: { txt: string; cor: string } | null }) => (
    <TouchableOpacity style={e.linha} disabled={!ir} onPress={() => ir && router.push(ir as any)} accessibilityRole={ir ? 'button' : undefined}>
      <View style={[e.ic, { backgroundColor: (cor || CA.rosa) + '22' }]}><Feather name={icone} size={15} color={cor || CA.rosa} /></View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={e.txt}>{n !== undefined && <Text style={e.n}>{n} </Text>}{txt}{extra ? <Text style={{ color: extra.cor, fontWeight: '800' }}>  {extra.txt}</Text> : null}</Text>
        {!!sub && <Text style={sa.sub}>{sub}</Text>}
      </View>
      {!!ir && <Feather name="chevron-right" size={15} color={CA.fraco} />}
    </TouchableOpacity>
  );

  const dataTxt = d ? new Date(`${d.data}T12:00:00Z`).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: 'UTC' }) : '';
  const pend = d ? d.pendencias.casas + d.pendencias.festas + d.pendencias.acoes_marca + d.pendencias.denuncias + d.pendencias.reservas_vencendo : 0;
  const rotPer = d?.semanal ? 'na semana passada' : 'ontem';

  return (
    <TelaAdm titulo={d?.semanal ? 'Resumo da semana' : 'Resumo do dia'} subtitulo={d ? `${dataTxt} · números de ${rotPer}` : undefined} voltar atualizando={atualizando}
      aoAtualizar={async () => { setAtualizando(true); await carregar(); setAtualizando(false); }}>
      {!!erro ? <Text style={[sa.sub, { color: CA.amarelo, fontSize: 13 }]}>{erro}</Text> : !d ? <ActivityIndicator color={CA.rosa} /> : (
        <>
          {/* Destaque: receita */}
          <View style={[sa.card, { padding: 16 }]}>
            <Text style={e.rot}>RECEITA DOS PLANOS (ESTIMADA)</Text>
            <Text style={e.grande}>{reais(d.receita.mensal_estimada)}<Text style={e.porMes}>/mês</Text></Text>
            <Text style={sa.sub}>{d.receita.pagas} casas pagando · {d.receita.fundador} Fundador · {d.receita.premium} Premium · {d.receita.intermediario} Intermediário{d.receita.masters_no_ar ? ` · ${d.receita.masters_no_ar} Patrocínio Master no ar (à parte)` : ''}</Text>
            {(d.receita.taxa_ingressos_centavos > 0 || d.receita.taxa_ingressos_mes_centavos > 0) && (
              <Text style={[sa.sub, { marginTop: 4 }]}>Taxa de ingressos: {centavos(d.receita.taxa_ingressos_centavos)} {rotPer} · {centavos(d.receita.taxa_ingressos_mes_centavos)} no mês</Text>
            )}
          </View>
          <View style={sa.lista}>
            {d.receita.vencidas > 0 && <Linha icone="alert-triangle" cor="#FF6B6B" n={d.receita.vencidas} txt="planos vencidos" sub="Cobrar a renovação" ir="/adm/locais?plano=vencidos" />}
            {d.receita.vencem_7d > 0 && <Linha icone="refresh-cw" cor={CA.amarelo} n={d.receita.vencem_7d} txt="vencem em 7 dias" ir="/adm/locais?plano=vencendo" />}
            {d.receita.esperando_pagamento > 0 && <Linha icone="credit-card" cor={CA.verde} n={d.receita.esperando_pagamento} txt="esperando pagamento" ir="/adm/locais?plano=aguardando" />}
            {d.receita.querem_plano > 0 && <Linha icone="trending-up" cor={CA.verde} n={d.receita.querem_plano} txt="querem plano pago" sub="Contato quente" ir="/adm/locais?plano=interesse" />}
            {d.receita.sem_vencimento > 0 && <Linha icone="calendar" cor={CA.dim} n={d.receita.sem_vencimento} txt="pagas sem data de vencimento" ir="/adm/locais?plano=semdata" />}
            {d.receita.vencidas + d.receita.vencem_7d + d.receita.esperando_pagamento + d.receita.querem_plano + d.receita.sem_vencimento === 0 && <Linha icone="check-circle" cor={CA.verde} txt="Planos em dia" />}
          </View>

          <Text style={sa.secao}>CRESCIMENTO</Text>
          <View style={sa.lista}>
            <Linha icone="user-plus" n={`+${d.crescimento.contas}`} txt={`contas ${rotPer}`} sub={`${d.crescimento.contas_7d} em 7 dias · ${d.crescimento.contas_total} no total`} extra={variacao(d.crescimento.contas, d.crescimento.contas_antes)} />
            <Linha icone="map-pin" n={d.crescimento.casas_no_ar} txt={`casas no ar em ${d.crescimento.cidades} cidades`} sub={d.crescimento.casas_novas ? `+${d.crescimento.casas_novas} cadastradas ${rotPer}` : `Nenhuma casa nova ${rotPer}`} />
          </View>

          <Text style={sa.secao}>MOVIMENTO {d.semanal ? 'DA SEMANA' : 'DE ONTEM'}</Text>
          <View style={sa.lista}>
            <Linha icone="check-square" n={d.movimento.checkins} txt="check-ins" extra={variacao(d.movimento.checkins, d.movimento.checkins_antes)} sub={d.movimento.mais_movimentada ? `Mais movimentada: ${d.movimento.mais_movimentada}` : undefined} />
            <Linha icone="heart" n={d.movimento.eu_vou} txt={'"Eu vou"'} />
            <Linha icone="tag" n={d.movimento.ingressos} txt="ingressos vendidos" />
            <Linha icone="music" n={d.movimento.festas_7d} txt="festas nos próximos 7 dias" sub={d.movimento.festas_7d === 0 ? 'Vale chamar as produtoras para subir a agenda' : undefined} />
          </View>

          <Text style={sa.secao}>ENTREGA JUSTA (30 DIAS)</Text>
          <View style={sa.lista}>
            {d.entrega.abaixo === 0 ? <Linha icone="check-circle" cor={CA.verde} txt="Todas as casas pagas dentro do combinado" /> : (
              <Linha icone="bar-chart-2" cor="#FF6B6B" n={d.entrega.abaixo} txt="casas pagas abaixo do combinado" sub={d.entrega.casas.map((c) => `${c.nome} ${c.pct}%`).join(' · ')} ir="/adm/entrega" />
            )}
          </View>

          {d.vagas.length > 0 && (
            <>
              <Text style={sa.secao}>VAGAS OCUPADAS</Text>
              <View style={sa.lista}>
                {d.vagas.map((v) => (
                  <Linha key={v.cidade} icone="grid" txt={v.cidade} sub={`Fundador ${v.fundador}/12 · Premium ${v.premium} · Intermediário ${v.intermediario}`} ir={`/adm/vagas?cidade=${encodeURIComponent(v.cidade)}`} />
                ))}
              </View>
            </>
          )}

          <Text style={sa.secao}>PRECISA DE ALGUÉM</Text>
          <View style={sa.lista}>
            {pend === 0 ? <Linha icone="check-circle" cor={CA.verde} txt="Nada esperando a equipe" /> : (
              <>
                {d.pendencias.denuncias > 0 && <Linha icone="alert-octagon" cor="#FF6B6B" n={d.pendencias.denuncias} txt="denúncias abertas" ir="/adm/denuncias" />}
                {d.pendencias.casas + d.pendencias.festas > 0 && <Linha icone="inbox" n={d.pendencias.casas + d.pendencias.festas} txt="para aprovar" sub={`${d.pendencias.casas} casas · ${d.pendencias.festas} festas`} ir="/adm/aprovar" />}
                {d.pendencias.acoes_marca > 0 && <Linha icone="award" n={d.pendencias.acoes_marca} txt="ações de marca para liberar" ir="/adm/acoes" />}
                {d.pendencias.reservas_vencendo > 0 && <Linha icone="lock" cor={CA.amarelo} n={d.pendencias.reservas_vencendo} txt="reservas de vaga vencem em 24h" ir="/adm/vagas" />}
              </>
            )}
          </View>

          <Text style={sa.secao}>QUEM RECEBE ÀS 8H30</Text>
          <View style={sa.lista}>
            {dest.map((x, i) => (
              <View key={x.telefone} style={[sa.linha, i < dest.length - 1 && sa.borda]}>
                <Feather name={x.aparelhos > 0 ? 'bell' : 'bell-off'} size={15} color={x.aparelhos > 0 ? CA.verde : CA.amarelo} />
                <View style={{ flex: 1 }}>
                  <Text style={sa.tit}>{x.nome || telBonito(x.telefone)}</Text>
                  <Text style={sa.sub}>{x.aparelhos > 0 ? 'Recebe no celular' : x.tem_conta ? 'Tem conta, mas falta ligar as notificações do app' : 'Falta criar conta no app com este telefone'}</Text>
                </View>
              </View>
            ))}
          </View>
          <Text style={[sa.sub, { marginBottom: 8 }]}>A notificação vai para quem tem conta no app com o telefone da lista e as notificações ligadas.</Text>
          <TouchableOpacity style={sa.botaoSec} onPress={mandarAgora} disabled={mandando} accessibilityRole="button">
            {mandando ? <ActivityIndicator color={CA.texto} /> : <><Feather name="send" size={13} color={CA.texto} /><Text style={sa.botaoSecTxt}>Mandar agora (teste)</Text></>}
          </TouchableOpacity>
        </>
      )}
    </TelaAdm>
  );
}

const e = StyleSheet.create({
  rot: { color: CA.dim, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  grande: { color: CA.texto, fontSize: 32, fontWeight: '800', marginTop: 4, fontVariant: ['tabular-nums'] },
  porMes: { color: CA.dim, fontSize: 14, fontWeight: '600' },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: CA.borda },
  ic: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  txt: { color: CA.texto, fontSize: 13.5, fontWeight: '600' },
  n: { fontWeight: '900' },
});
