// dez/2026 (B8) — cartão "Como foi no <casa>?" no topo da Home (desenho "Depois da visita").
// Junta o que antes chegava separado, em até 3 passos (os que não se aplicam somem):
//   1 · A casa  → avaliação do selo Lugar seguro (avaliacao_seguranca_pendente / avaliar_seguranca, migração 136).
//                 A regra de quando aparece é do banco: 2h depois do check-in confirmado, "Estou aqui" (termômetro
//                 ou brinde) ou ingresso usado, até 3 dias (minhas_visitas_recentes).
//   2 · A marca → a pergunta principal do questionário da ação (pesquisa_marca_pendente, 117/123), só para quem
//                 participou; o resto abre em "Responder mais".
//   3 · Sua noite → Foto da galera (casa Premium/Fundador, 122): vai para Minhas memórias, com as autorizações atuais.
//   Fim → cartão fidelidade da casa (progresso_fidelidade_local), quando houver.
// "Pular esta" pula o passo. "Agora não" esconde o cartão até a próxima visita (guardado neste aparelho).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAuth } from '../lib/authContext';
import { avaliacaoPendente, AvaliacaoPendente, avaliarSeguranca } from '../lib/seguranca';
import { supabase } from '../lib/supabase';
import FotoDaGalera from './FotoDaGalera';
import { COR } from './publico/tema';

type Pergunta = { id: string; texto: string; tipo: 'escolha' | 'nota' | 'aberta'; opcoes?: string[] };
type Pesquisa = { acao_id: string; marca: string; pergunta: string | null; opcoes: string[] | null; perguntas: Pergunta[] | null };
type Passo = 'casa' | 'marca' | 'foto';
type Notas = { acolhimento: number; saida: number; equipe: number };

const NOTAS: { k: keyof Notas; t: string }[] = [
  { k: 'acolhimento', t: 'Fui bem acolhide' },
  { k: 'saida', t: 'Saí com segurança' },
  { k: 'equipe', t: 'Equipe respeitosa' },
];
const COR_PASSO: Record<Passo, string> = { casa: COR.verde, marca: COR.rosa, foto: COR.roxo };
const ROTULO_PASSO: Record<Passo, string> = { casa: 'A CASA', marca: 'A MARCA', foto: 'SUA NOITE' };
const CHAVE_OCULTO = 'dicas_depois_visita_oculto';

// "Hoje", "Ontem à noite" ou "Sáb, 06/12"
function quandoFoi(visita: string): string {
  const d = new Date(`${visita}T12:00:00`);
  const hoje = new Date(); hoje.setHours(12, 0, 0, 0);
  const dias = Math.round((hoje.getTime() - d.getTime()) / 864e5);
  if (dias <= 0) return 'Hoje';
  if (dias === 1) return 'Ontem à noite';
  return d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '');
}

export default function DepoisDaVisita({ margem = 16 }: { margem?: number }) {
  const { user } = useAuth();
  const [visita, setVisita] = useState<AvaliacaoPendente | null>(null);
  const [pesquisa, setPesquisa] = useState<Pesquisa | null>(null);
  const [fotoOk, setFotoOk] = useState(false);
  const [fid, setFid] = useState<{ visitas: number; n: number; recompensa: string; ganhou: boolean } | null>(null);
  const [oculto, setOculto] = useState<string | null>(null);
  const [carregado, setCarregado] = useState(false);
  const [passo, setPasso] = useState(0);
  const [fim, setFim] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [notas, setNotas] = useState<Partial<Notas>>({});
  // pesquisa da marca
  const [respostas, setRespostas] = useState<Record<string, string | number>>({});
  const [qPesq, setQPesq] = useState(0);
  const [mais, setMais] = useState(false);
  const [texto, setTexto] = useState('');

  useFocusEffect(useCallback(() => {
    if (!user) { setVisita(null); setPesquisa(null); return; }
    let vivo = true;
    (async () => {
      const [v, pq, oc] = await Promise.all([
        avaliacaoPendente().catch(() => null),
        supabase.rpc('pesquisa_marca_pendente').then(({ data, error }) => (error ? null : (((data as Pesquisa[] | null) || [])[0] || null)), () => null),
        AsyncStorage.getItem(CHAVE_OCULTO).catch(() => null),
      ]);
      if (!vivo) return;
      setVisita(v); setPesquisa(pq); setOculto(oc);
      setPasso(0); setFim(false); setNotas({}); setRespostas({}); setQPesq(0); setMais(false); setTexto('');
      // Foto da galera e cartão fidelidade são da casa da visita.
      if (v?.local_id) {
        const [l, f] = await Promise.all([
          supabase.from('locais').select('plano_comercial, plano_comercial_status').eq('id', v.local_id).maybeSingle(),
          supabase.rpc('progresso_fidelidade_local', { p_local_id: v.local_id }),
        ]);
        if (!vivo) return;
        const pl = l.data as { plano_comercial: string | null; plano_comercial_status: string | null } | null;
        setFotoOk(!!pl && pl.plano_comercial_status === 'ativo' && (pl.plano_comercial === 'premium' || pl.plano_comercial === 'fundador'));
        const p = !f.error ? ((f.data as any[]) || [])[0] : null;
        setFid(p ? { visitas: p.visitas, n: p.visitas_necessarias, recompensa: p.recompensa, ganhou: !!p.ja_ganhou } : null);
      } else { setFotoOk(false); setFid(null); }
      setCarregado(true);
    })();
    return () => { vivo = false; };
  }, [user?.id]));

  if (!user || !carregado) return null;
  const passos: Passo[] = [...(visita ? ['casa' as const] : []), ...(pesquisa ? ['marca' as const] : []), ...(visita && fotoOk ? ['foto' as const] : [])];
  if (!passos.length && !fim) return null;
  const chave = `${visita?.local_id ?? '-'}|${visita?.visita ?? '-'}|${pesquisa?.acao_id ?? '-'}`;
  if (oculto === chave && !fim) return null;

  const atual = passos[Math.min(passo, passos.length - 1)];
  const avancar = () => { if (passo + 1 < passos.length) setPasso(passo + 1); else setFim(true); };

  // ---- passo 1: a casa (selo Lugar seguro) ----
  const enviarCasa = async (n: Notas | null) => {
    if (!visita) return avancar();
    setEnviando(true);
    try { await avaliarSeguranca(visita, n); avancar(); }
    catch (e: any) { Alert.alert('Não deu', e?.message || 'Tente de novo.'); }
    finally { setEnviando(false); }
  };
  const darNota = (k: keyof Notas, v: number) => {
    const novas = { ...notas, [k]: v };
    setNotas(novas);
    if (NOTAS.every((q) => novas[q.k])) void enviarCasa(novas as Notas);
  };

  // ---- passo 2: a marca (questionário) ----
  const perguntas: Pergunta[] = pesquisa?.perguntas?.length ? pesquisa.perguntas
    : pesquisa?.pergunta && pesquisa.opcoes ? [{ id: 'unica', texto: pesquisa.pergunta, tipo: 'escolha', opcoes: pesquisa.opcoes }] : [];
  const novoFormato = !!pesquisa?.perguntas?.length;
  const enviarMarca = async (finais: Record<string, string | number> | null) => {
    if (!pesquisa) return avancar();
    setEnviando(true);
    const { error } = novoFormato
      ? await supabase.rpc('responder_questionario_marca', { p_acao: pesquisa.acao_id, p_respostas: finais })
      : await supabase.rpc('responder_pesquisa_marca', { p_acao: pesquisa.acao_id, p_resposta: finais ? ((finais.unica as string) ?? null) : null });
    setEnviando(false);
    if (error) Alert.alert('Não deu', 'Tente de novo em instantes.');
    avancar();
  };
  const responder = (valor: string | number | null) => {
    const q = perguntas[qPesq];
    const novas = { ...respostas };
    if (q && valor !== null && valor !== '') novas[q.id] = valor;
    setRespostas(novas); setTexto('');
    // Depois da pergunta principal: "Responder mais" ou seguir. Dentro do "Responder mais", vai até o fim.
    if (qPesq === 0 && perguntas.length > 1 && !mais) { setQPesq(1); return; }
    if (qPesq + 1 < perguntas.length) setQPesq(qPesq + 1);
    else void enviarMarca(Object.keys(novas).length ? novas : null);
  };
  const qAtual = perguntas[qPesq];
  const esperandoMais = qPesq === 1 && !mais && perguntas.length > 1;

  const pular = () => {
    if (atual === 'casa') return void enviarCasa(null); // o banco guarda que esta visita foi pulada
    if (atual === 'marca') return void enviarMarca(Object.keys(respostas).length ? respostas : null);
    avancar();
  };
  const agoraNao = async () => {
    setOculto(chave);
    try { await AsyncStorage.setItem(CHAVE_OCULTO, chave); } catch {}
  };

  const titulo = visita ? `Como foi no ${visita.casa}?` : `Sua opinião sobre ${pesquisa?.marca}`;
  const faltam = fid ? Math.max(0, fid.n - fid.visitas) : 0;

  return (
    <View style={{ marginHorizontal: margem, marginTop: 12 }}>
      <View style={s.cartao}>
        <View style={s.topo}>
          <View style={s.icone}><Feather name={visita ? 'home' : 'message-circle'} size={18} color="#1C1530" /></View>
          <View style={{ flex: 1 }}>
            {!!visita && <Text style={s.quando}>{quandoFoi(visita.visita)}</Text>}
            <Text style={s.titulo} accessibilityRole="header">{titulo}</Text>
          </View>
        </View>

        {!fim && passos.length > 1 && (
          <View style={s.barra} accessibilityLabel={`Passo ${passo + 1} de ${passos.length}`}>
            {passos.map((p, i) => <View key={p} style={[s.barraParte, { backgroundColor: i < passo ? COR.verde : i === passo ? COR.rosa : COR.separador }]} />)}
          </View>
        )}

        {fim ? (
          <View style={s.fim} accessible accessibilityLabel={`Valeu!${fid ? ` Cartão fidelidade: ${fid.visitas} de ${fid.n} visitas.` : ''}`}>
            <View style={s.fimCheck}><Feather name="check" size={26} color="#0B2A1F" /></View>
            <Text style={s.fimTitulo}>Valeu!</Text>
            {fid ? (
              <Text style={s.fimTexto}>
                {fid.ganhou ? `Você já ganhou ${fid.recompensa} no ${visita?.casa}.`
                  : faltam === 0 ? `Meta batida! Mostre o cartão no ${visita?.casa} para ganhar ${fid.recompensa}.`
                  : `Cartão fidelidade: ${Math.min(fid.visitas, fid.n)} de ${fid.n} · faltam ${faltam} para ${fid.recompensa}.`}
              </Text>
            ) : (
              <Text style={s.fimTexto}>Suas respostas ajudam outras pessoas a escolher para onde ir.</Text>
            )}
            <Pressable onPress={() => { setFim(false); setVisita(null); setPesquisa(null); }} style={s.fechar} accessibilityRole="button">
              <Text style={s.fecharTxt}>Fechar</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Text style={[s.rotulo, { color: COR_PASSO[atual] }]}>{passo + 1} DE {passos.length} · {ROTULO_PASSO[atual]}</Text>

            {atual === 'casa' && (
              <View>
                {NOTAS.map((q) => (
                  <View key={q.k} style={{ marginTop: 14 }}>
                    <Text style={s.pergunta}>{q.t}</Text>
                    <View style={s.escala}>
                      {[1, 2, 3, 4, 5].map((n) => {
                        const on = notas[q.k] === n;
                        return (
                          <Pressable key={n} style={[s.nota, on && s.notaOn]} onPress={() => darNota(q.k, n)} disabled={enviando}
                            accessibilityRole="button" accessibilityLabel={`${q.t}: nota ${n} de 5`} accessibilityState={{ selected: on }}>
                            <Text style={[s.notaTxt, on && { color: '#0B2A1F' }]}>{n}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ))}
                {enviando && <ActivityIndicator color={COR.verde} style={{ marginTop: 10 }} />}
              </View>
            )}

            {atual === 'marca' && pesquisa && (
              <View style={{ marginTop: 12 }}>
                {esperandoMais ? (
                  <View style={{ gap: 8 }}>
                    <Text style={s.pergunta}>Valeu! Quer responder mais {perguntas.length - 1} {perguntas.length - 1 === 1 ? 'pergunta' : 'perguntas'} sobre a {pesquisa.marca}?</Text>
                    <Pressable style={s.opcao} onPress={() => setMais(true)} accessibilityRole="button"><Text style={s.opcaoTxt}>Responder mais</Text></Pressable>
                    <Pressable style={s.opcao} onPress={() => void enviarMarca(respostas)} disabled={enviando} accessibilityRole="button"><Text style={s.opcaoTxt}>Seguir</Text></Pressable>
                  </View>
                ) : qAtual ? (
                  <>
                    <Text style={s.pergunta}><Text style={{ fontWeight: '800' }}>{pesquisa.marca}</Text> · {qAtual.texto}</Text>
                    {qAtual.tipo === 'escolha' && (
                      <View style={{ gap: 8, marginTop: 12 }}>
                        {(qAtual.opcoes || []).map((o) => (
                          <Pressable key={o} style={s.opcao} onPress={() => responder(o)} disabled={enviando} accessibilityRole="button"><Text style={s.opcaoTxt}>{o}</Text></Pressable>
                        ))}
                      </View>
                    )}
                    {qAtual.tipo === 'nota' && (
                      <View style={[s.escala, { flexWrap: 'wrap', marginTop: 12 }]}>
                        {Array.from({ length: 11 }, (_, n) => (
                          <Pressable key={n} style={[s.nota, { flexBasis: '14%' }]} onPress={() => responder(n)} disabled={enviando} accessibilityRole="button" accessibilityLabel={`Nota ${n} de 10`}>
                            <Text style={s.notaTxt}>{n}</Text>
                          </Pressable>
                        ))}
                      </View>
                    )}
                    {qAtual.tipo === 'aberta' && (
                      <>
                        <TextInput style={s.campo} value={texto} onChangeText={setTexto} placeholder="Escreva aqui (opcional)" placeholderTextColor={COR.fraco} maxLength={280} multiline keyboardAppearance="dark" />
                        <Pressable style={[s.opcao, { marginTop: 8 }]} onPress={() => responder(texto.trim())} disabled={enviando} accessibilityRole="button"><Text style={s.opcaoTxt}>Enviar</Text></Pressable>
                      </>
                    )}
                  </>
                ) : null}
                {enviando && <ActivityIndicator color={COR.rosa} style={{ marginTop: 10 }} />}
              </View>
            )}

            {atual === 'foto' && visita && (
              <View style={{ marginTop: 6 }}>
                <FotoDaGalera localId={visita.local_id} nomeCasa={visita.casa} />
                <Pressable style={[s.opcao, { marginTop: 10 }]} onPress={avancar} accessibilityRole="button"><Text style={s.opcaoTxt}>Seguir</Text></Pressable>
              </View>
            )}

            <View style={s.rodape}>
              <Pressable onPress={() => void agoraNao()} style={s.rodapeBtn} accessibilityRole="button" accessibilityLabel="Agora não: esconder até a próxima visita">
                <Text style={s.agoraNao}>Agora não</Text>
              </Pressable>
              <Pressable onPress={pular} disabled={enviando} style={s.rodapeBtn} accessibilityRole="button">
                <Text style={s.pularTxt}>Pular esta</Text>
              </Pressable>
            </View>
          </>
        )}
      </View>
      <View style={s.privacidade}>
        <Feather name="lock" size={14} color={COR.verde} style={{ marginTop: 2 }} />
        <Text style={s.privacidadeTxt}>A casa e a marca recebem só as respostas somadas, nunca o seu nome.</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  cartao: { backgroundColor: COR.cartao, borderRadius: 22, padding: 16 },
  topo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icone: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  quando: { color: COR.detalhe, fontSize: 13 },
  titulo: { color: COR.texto, fontSize: 19, lineHeight: 24, fontWeight: '800' },
  barra: { flexDirection: 'row', gap: 6, marginTop: 16, marginBottom: 2 },
  barraParte: { flex: 1, height: 5, borderRadius: 3 },
  rotulo: { fontSize: 12, fontWeight: '700', letterSpacing: 0.6, marginTop: 14 },
  pergunta: { color: COR.texto, fontSize: 15, lineHeight: 21, fontWeight: '600', marginBottom: 8 },
  escala: { flexDirection: 'row', gap: 6 },
  nota: { flex: 1, minHeight: 44, borderRadius: 12, backgroundColor: '#2A2142', alignItems: 'center', justifyContent: 'center' },
  notaOn: { backgroundColor: COR.verde },
  notaTxt: { color: COR.texto, fontSize: 15, fontWeight: '700' },
  opcao: { minHeight: 46, borderRadius: 14, borderWidth: 1, borderColor: '#3B2F58', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  opcaoTxt: { color: COR.texto, fontSize: 15, fontWeight: '600' },
  campo: { marginTop: 10, minHeight: 70, borderRadius: 12, backgroundColor: COR.fundo, color: COR.texto, fontSize: 14, padding: 10, textAlignVertical: 'top' },
  rodape: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  rodapeBtn: { minHeight: 44, justifyContent: 'center' },
  agoraNao: { color: COR.detalhe, fontSize: 14, fontWeight: '600' },
  pularTxt: { color: COR.rosa, fontSize: 14, fontWeight: '700' },
  fim: { alignItems: 'center', paddingTop: 16 },
  fimCheck: { width: 56, height: 56, borderRadius: 28, backgroundColor: COR.verde, alignItems: 'center', justifyContent: 'center' },
  fimTitulo: { color: COR.texto, fontSize: 19, fontWeight: '800', marginTop: 12 },
  fimTexto: { color: COR.detalhe, fontSize: 14, lineHeight: 20, marginTop: 6, textAlign: 'center' },
  fechar: { minHeight: 44, justifyContent: 'center', marginTop: 6 },
  fecharTxt: { color: COR.rosa, fontSize: 14, fontWeight: '700' },
  privacidade: { flexDirection: 'row', gap: 8, marginTop: 10, marginHorizontal: 6 },
  privacidadeTxt: { flex: 1, color: COR.detalhe, fontSize: 12, lineHeight: 17 },
});
