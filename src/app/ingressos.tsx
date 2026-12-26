// Migração 131 — Meus ingressos: QR nominal para mostrar na porta. Abre também pelo link dicaslgbt://ingressos
// (volta do pagamento no Mercado Pago). Pagamento ainda não confirmado aparece como "Aguardando pagamento".
// dez/2026 (B12) — redesenho (desenho "Meus ingressos"):
//   o ingresso do dia (ou o próximo) já abre com o QR grande · Como chegar · Cheguei bem
//   · "Próximos" em lista (dia da semana e número) · "Já passaram (N)" recolhido · "Pedir reembolso" com a regra escrita.
// Versão anterior: _to_delete/antes-dez-2026/src__app__ingressos.tsx
import TopoApp from '../components/TopoApp';
import { TituloTela } from '../components/CabecalhoTela';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';
import FundoCaixaDegrade from '../components/FundoCaixaDegrade';
import { COR } from '../components/publico/tema';
import { useAuth } from '../lib/authContext';
import { meusIngressos, MeuIngresso, pedirReembolso, podeReembolsar, reais } from '../lib/ingressos';
import { supabase } from '../lib/supabase';

const AMARELO = '#F5C451';
const DIAS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];

const passou = (i: MeuIngresso) => {
  const ev = i.eventos;
  if (!ev) return true;
  return new Date(ev.data_fim || new Date(ev.data_inicio).getTime() + 8 * 3600e3).getTime() < Date.now();
};
const horaH = (d: Date) => `${d.getHours()}h${d.getMinutes() ? String(d.getMinutes()).padStart(2, '0') : ''}`;
// "HOJE · 15h", "AMANHÃ · 23h", "SÁB 13/12 · 23h"
const faixaData = (iso: string) => {
  const d = new Date(iso);
  const hoje = new Date();
  const amanha = new Date(); amanha.setDate(hoje.getDate() + 1);
  const dia = d.toDateString() === hoje.toDateString() ? 'HOJE' : d.toDateString() === amanha.toDateString() ? 'AMANHÃ'
    : `${DIAS[d.getDay()]} ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  return `${dia} · ${horaH(d)}`;
};
const plural = (n: number) => `${n} ${n === 1 ? 'ingresso' : 'ingressos'}`;

// Ingressos agrupados por festa (cada um é nominal e tem o seu QR).
type Grupo = { chave: string; evento: MeuIngresso['eventos']; itens: MeuIngresso[] };
function agrupar(lista: MeuIngresso[]): Grupo[] {
  const mapa = new Map<string, Grupo>();
  for (const i of lista) {
    const k = i.eventos?.id || i.id;
    const g = mapa.get(k) || { chave: k, evento: i.eventos, itens: [] };
    g.itens.push(i);
    mapa.set(k, g);
  }
  return Array.from(mapa.values()).sort((a, b) => (a.evento?.data_inicio || '').localeCompare(b.evento?.data_inicio || ''));
}

export default function MeusIngressos() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [lista, setLista] = useState<MeuIngresso[] | null>(null);
  const [atualizando, setAtualizando] = useState(false);
  const [reembolsando, setReembolsando] = useState<string | null>(null);
  const [escolhido, setEscolhido] = useState<string | null>(null); // festa mostrada em destaque
  const [qrIndice, setQrIndice] = useState(0); // qual ingresso da festa (vários = vários QR)
  const [verAntigos, setVerAntigos] = useState(false);

  const carregar = useCallback(async () => {
    if (!user) return setLista([]);
    setLista(await meusIngressos());
  }, [user?.id]);
  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));

  // Direito de arrependimento: até 7 dias depois da compra e até 48h antes da festa. Devolve tudo, inclusive a taxa.
  const reembolsar = (i: MeuIngresso) => {
    const doPedido = (lista || []).filter((x) => x.pedido_id === i.pedido_id).length;
    Alert.alert('Pedir reembolso?', `${i.eventos?.titulo ? `${i.eventos.titulo}: c` : 'C'}ancela ${doPedido > 1 ? `os ${doPedido} ingressos desta compra` : 'este ingresso'} e devolve ${reais(i.ingresso_pedidos?.total_centavos || 0)}, inclusive a taxa, no mesmo meio de pagamento.`, [
      { text: 'Voltar', style: 'cancel' },
      { text: 'Pedir reembolso', style: 'destructive', onPress: async () => {
        setReembolsando(i.pedido_id);
        try { await pedirReembolso(i.pedido_id); Alert.alert('Reembolso feito', 'O valor volta pelo Mercado Pago (Pix na hora; cartão na próxima fatura ou na seguinte).'); await carregar(); }
        catch (e: any) { Alert.alert('Reembolso', e?.message || 'Não deu agora.'); }
        finally { setReembolsando(null); }
      } },
    ]);
  };

  // Como chegar: busca o endereço da festa (lugar próprio da festa ou a casa) e abre o mapa.
  const comoChegar = async (eventoId: string) => {
    const { data } = await (supabase.from('eventos') as any)
      .select('onde_nome, onde_endereco, locais(nome, endereco, cidade, lat, lng)').eq('id', eventoId).maybeSingle()
      .then((r: any) => (r.error ? (supabase.from('eventos') as any).select('locais(nome, endereco, cidade, lat, lng)').eq('id', eventoId).maybeSingle() : r));
    const l = (data as any)?.locais;
    const destino = (data as any)?.onde_endereco
      ? encodeURIComponent([(data as any).onde_endereco, l?.cidade].filter(Boolean).join(', '))
      : l?.lat != null && l?.lng != null ? `${l.lat},${l.lng}` : l ? encodeURIComponent([l.endereco || l.nome, l.cidade].filter(Boolean).join(', ')) : null;
    if (!destino) return Alert.alert('Como chegar', 'O endereço da festa ainda não foi informado.');
    const url = Platform.OS === 'ios' ? `http://maps.apple.com/?daddr=${destino}` : `https://www.google.com/maps/dir/?api=1&destination=${destino}`;
    Linking.openURL(url).catch(() => Alert.alert('Como chegar', 'Não foi possível abrir o mapa agora.'));
  };

  const ativos = (lista || []).filter((i) => !passou(i) && i.status !== 'cancelado');
  const antigos = (lista || []).filter((i) => passou(i) || i.status === 'cancelado');
  const grupos = agrupar(ativos);
  // Destaque: a festa escolhida, ou a do dia / a próxima que tem ingresso válido.
  const destaque = grupos.find((g) => g.chave === escolhido) || grupos.find((g) => g.itens.some((i) => i.status === 'valido')) || null;
  const outros = grupos.filter((g) => g !== destaque);
  const validosDestaque = destaque ? destaque.itens.filter((i) => i.status === 'valido') : [];
  const qrAtual = validosDestaque[Math.min(qrIndice, Math.max(0, validosDestaque.length - 1))];
  const aguardando = ativos.some((i) => i.status === 'reservado');
  const reembolsavel = (destaque ? destaque.itens.find(podeReembolsar) : undefined) || ativos.find(podeReembolsar);

  return (
    <View style={s.tela}>
      <TopoApp voltar />
      <ScrollView
        contentContainerStyle={{ paddingTop: 16, paddingHorizontal: 16, paddingBottom: insets.bottom + 32 }}
        refreshControl={<RefreshControl refreshing={atualizando} onRefresh={async () => { setAtualizando(true); await carregar(); setAtualizando(false); }} tintColor={COR.rosa} />}
      >
        <View style={{ marginBottom: 14 }}><TituloTela titulo="Meus ingressos" subtitulo="Ingressos das festas, com QR Code para a entrada." discreto semMargem /></View>

        {lista === null ? <ActivityIndicator color={COR.rosa} style={{ marginTop: 30 }} /> : (
          <>
            {aguardando && <Text style={s.aviso}>Pagou agora? Com Pix a confirmação é na hora; com cartão pode levar alguns minutos. Puxe a tela para atualizar.</Text>}

            {/* O ingresso do dia (ou o próximo), com o QR já aberto */}
            {destaque && qrAtual && (
              <View style={s.ingresso}>
                <View style={s.faixa}>
                  <FundoCaixaDegrade id={`ing-${destaque.chave}`} cores={['#DB2777', '#6D28D9']} />
                  <Text style={s.faixaData} numberOfLines={1}>
                    {destaque.evento ? faixaData(destaque.evento.data_inicio) : ''}{destaque.evento?.locais?.nome ? ` · ${destaque.evento.locais.nome}` : ''}
                  </Text>
                  <Text style={s.faixaFesta} numberOfLines={2}>{destaque.evento?.titulo || 'Festa'}</Text>
                </View>
                <View style={s.qrArea}>
                  <View accessible accessibilityRole="image" accessibilityLabel={`QR code do ingresso de ${qrAtual.titular}. Código ${qrAtual.codigo}`}>
                    <QRCode value={`dicasingresso:${qrAtual.codigo}`} size={200} />
                  </View>
                  <Text style={s.codigo}>{qrAtual.codigo}</Text>
                  {validosDestaque.length > 1 && (
                    <View style={s.paginas}>
                      <Pressable onPress={() => setQrIndice(Math.max(0, qrIndice - 1))} disabled={qrIndice === 0} style={s.pagBtn} accessibilityRole="button" accessibilityLabel="Ingresso anterior">
                        <Feather name="chevron-left" size={20} color={qrIndice === 0 ? '#C9C1D9' : '#1C1530'} />
                      </Pressable>
                      <Text style={s.pagTxt}>{qrIndice + 1} de {validosDestaque.length}</Text>
                      <Pressable onPress={() => setQrIndice(Math.min(validosDestaque.length - 1, qrIndice + 1))} disabled={qrIndice >= validosDestaque.length - 1} style={s.pagBtn} accessibilityRole="button" accessibilityLabel="Próximo ingresso">
                        <Feather name="chevron-right" size={20} color={qrIndice >= validosDestaque.length - 1 ? '#C9C1D9' : '#1C1530'} />
                      </Pressable>
                    </View>
                  )}
                  <Text style={s.titular}>
                    {qrAtual.titular} · {plural(destaque.itens.length)} · {qrAtual.cortesia ? 'Cortesia' : qrAtual.ingresso_lotes?.nome || 'Ingresso'}{qrAtual.meia ? ' · meia' : ''}
                  </Text>
                  {/* expo-brightness não está instalado: sem subir o brilho sozinho, o texto pede para a pessoa aumentar. */}
                  <Text style={s.dica}>Mostre na porta{qrAtual.meia ? ' com o documento da meia-entrada' : ''}. Aumente o brilho da tela.</Text>
                </View>
                <View style={s.botoes}>
                  <Pressable style={({ pressed }) => [s.botao, s.botaoBorda, pressed && { opacity: 0.6 }]} onPress={() => destaque.evento && void comoChegar(destaque.evento.id)} accessibilityRole="button" accessibilityLabel="Como chegar">
                    <Feather name="navigation" size={16} color="#6D28D9" />
                    <Text style={[s.botaoTxt, { color: '#6D28D9' }]}>Como chegar</Text>
                  </Pressable>
                  <Pressable style={({ pressed }) => [s.botao, pressed && { opacity: 0.6 }]} onPress={() => router.push('/seguranca' as any)} accessibilityRole="button" accessibilityLabel="Cheguei bem">
                    <Feather name="shield" size={16} color="#15803D" />
                    <Text style={[s.botaoTxt, { color: '#15803D' }]}>Cheguei bem</Text>
                  </Pressable>
                </View>
              </View>
            )}

            {grupos.length === 0 && (
              <View style={s.vazio}>
                <Feather name="credit-card" size={26} color={COR.fraco} />
                <Text style={s.vazioTxt}>Nenhum ingresso por aqui ainda.</Text>
                <Pressable onPress={() => router.push('/compre-seu-ingresso' as any)} style={{ minHeight: 44, justifyContent: 'center' }} accessibilityRole="button"><Text style={s.link}>Compre seu ingresso</Text></Pressable>
              </View>
            )}

            {/* Próximos: dia da semana e número; aguardando pagamento em amarelo */}
            {outros.length > 0 && (
              <>
                <Text style={s.secao}>PRÓXIMOS</Text>
                <View style={s.lista}>
                  {outros.map((g, k) => {
                    const d = g.evento ? new Date(g.evento.data_inicio) : null;
                    const pendente = g.itens.every((i) => i.status === 'reservado');
                    const temValido = g.itens.some((i) => i.status === 'valido');
                    return (
                      <Pressable
                        key={g.chave}
                        style={({ pressed }) => [s.linha, k < outros.length - 1 && s.linhaBorda, pressed && { backgroundColor: '#2A2142' }]}
                        onPress={() => { if (temValido) { setEscolhido(g.chave); setQrIndice(0); } else if (g.evento) router.push(`/evento/${g.evento.id}` as any); }}
                        accessibilityRole="button"
                        accessibilityLabel={`${g.evento?.titulo || 'Festa'}, ${d ? faixaData(g.evento!.data_inicio) : ''}. ${pendente ? 'Aguardando pagamento' : plural(g.itens.length)}`}
                      >
                        <View style={s.dia}>
                          <Text style={s.diaSemana}>{d ? DIAS[d.getDay()] : ''}</Text>
                          <Text style={s.diaNum}>{d ? d.getDate() : ''}</Text>
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={s.linhaTit} numberOfLines={1}>{g.evento?.titulo || 'Festa'}</Text>
                          <Text style={[s.linhaSub, pendente && { color: AMARELO }]} numberOfLines={1}>
                            {pendente ? 'Aguardando pagamento' : `${plural(g.itens.length)}${d ? ` · ${horaH(d)}` : ''}${g.evento?.locais?.nome ? ` · ${g.evento.locais.nome}` : ''}`}
                          </Text>
                        </View>
                        <Feather name="chevron-right" size={16} color={COR.fraco} />
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}

            {/* Já passaram (recolhido) · Pedir reembolso */}
            <View style={s.rodape}>
              {antigos.length > 0 ? (
                <Pressable onPress={() => setVerAntigos((v) => !v)} style={s.rodapeBtn} accessibilityRole="button" accessibilityState={{ expanded: verAntigos }}>
                  <Text style={s.rodapeTxt}>{verAntigos ? 'Esconder os que já passaram' : `Já passaram (${antigos.length})`}</Text>
                </Pressable>
              ) : <View />}
              {!!reembolsavel && (
                <Pressable onPress={() => reembolsar(reembolsavel)} disabled={reembolsando === reembolsavel.pedido_id} style={s.rodapeBtn} accessibilityRole="button" accessibilityLabel={`Pedir reembolso de ${reembolsavel.eventos?.titulo || 'ingresso'}`}>
                  {reembolsando === reembolsavel.pedido_id ? <ActivityIndicator color={COR.rosa} /> : <Text style={[s.rodapeTxt, { color: COR.rosa }]}>Pedir reembolso</Text>}
                </Pressable>
              )}
            </View>
            {/* Mesma regra de podeReembolsar e do servidor: 7 dias depois da compra (pagamento) e até 48h antes da festa. */}
            <Text style={s.regra}>Reembolso: até 7 dias depois da compra e até 48h antes da festa. Volta tudo, inclusive a taxa.</Text>

            {verAntigos && antigos.length > 0 && (
              <View style={[s.lista, { marginTop: 12 }]}>
                {antigos.map((i, k) => (
                  <View key={i.id} style={[s.linha, k < antigos.length - 1 && s.linhaBorda, { opacity: 0.75 }]} accessible accessibilityLabel={`${i.eventos?.titulo || 'Festa'}. ${i.titular}. ${i.status === 'usado' ? 'Usado' : i.status === 'cancelado' ? 'Cancelado' : 'Encerrado'}`}>
                    <View style={s.dia}>
                      <Text style={[s.diaSemana, { color: COR.detalhe }]}>{i.eventos ? DIAS[new Date(i.eventos.data_inicio).getDay()] : ''}</Text>
                      <Text style={s.diaNum}>{i.eventos ? new Date(i.eventos.data_inicio).getDate() : ''}</Text>
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={s.linhaTit} numberOfLines={1}>{i.eventos?.titulo || 'Festa'}</Text>
                      <Text style={s.linhaSub} numberOfLines={1}>{i.titular} · {i.status === 'usado' ? 'Usado' : i.status === 'cancelado' ? 'Cancelado' : 'Encerrado'}</Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: COR.fundo },
  voltar: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44, alignSelf: 'flex-start' },
  voltarTxt: { color: COR.rosa, fontSize: 16 },
  titulo: { color: COR.texto, fontSize: 32, lineHeight: 38, fontWeight: '800', marginTop: 2, marginBottom: 14 },
  aviso: { color: AMARELO, fontSize: 13, lineHeight: 18, marginBottom: 12 },
  ingresso: { borderRadius: 22, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  faixa: { paddingHorizontal: 16, paddingVertical: 14, overflow: 'hidden' },
  faixaData: { color: '#FFFFFF', fontSize: 12, fontWeight: '800', letterSpacing: 0.8 },
  faixaFesta: { color: '#FFFFFF', fontSize: 20, fontWeight: '800', marginTop: 2 },
  qrArea: { alignItems: 'center', padding: 16 },
  codigo: { color: '#1C1530', fontSize: 16, fontWeight: '900', letterSpacing: 3, marginTop: 10 },
  paginas: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  pagBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pagTxt: { color: '#1C1530', fontSize: 14, fontWeight: '700' },
  titular: { color: '#1C1530', fontSize: 15, fontWeight: '700', marginTop: 8, textAlign: 'center' },
  dica: { color: '#6E6582', fontSize: 13, marginTop: 2, textAlign: 'center' },
  botoes: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#D9D3E5', borderStyle: 'dashed' },
  botao: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  botaoBorda: { borderRightWidth: 1, borderRightColor: '#ECE8F3' },
  botaoTxt: { fontSize: 14, fontWeight: '700' },
  secao: { color: COR.detalhe, fontSize: 13, letterSpacing: 0.4, marginTop: 20, marginBottom: 8, marginHorizontal: 4 },
  lista: { backgroundColor: COR.cartao, borderRadius: 16, overflow: 'hidden' },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 58, paddingVertical: 8 },
  linhaBorda: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COR.separador },
  dia: { width: 40, alignItems: 'center' },
  diaSemana: { color: '#FF8AC4', fontSize: 11, fontWeight: '700' },
  diaNum: { color: COR.texto, fontSize: 18, fontWeight: '800' },
  linhaTit: { color: COR.texto, fontSize: 15, fontWeight: '700' },
  linhaSub: { color: COR.detalhe, fontSize: 12, marginTop: 1 },
  rodape: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, marginHorizontal: 6 },
  rodapeBtn: { minHeight: 44, justifyContent: 'center' },
  rodapeTxt: { color: COR.detalhe, fontSize: 14, fontWeight: '600' },
  regra: { color: '#8E86A3', fontSize: 12, lineHeight: 17, marginTop: 2, marginHorizontal: 6 },
  vazio: { alignItems: 'center', gap: 10, paddingVertical: 30 },
  vazioTxt: { color: COR.detalhe, fontSize: 14 },
  link: { color: COR.rosa, fontSize: 14, fontWeight: '800' },
});
