// 12/12/2026 — Início do app parceiro: passo a passo bem evidente para conectar o Instagram da casa.
// Não conectado/vencido → cartão com 3 passos numerados (convite de testador, conectar, subir post) e botão grande.
// Conectado → faixa verde compacta "Conectado · @conta · até DD/MM/AAAA" (amarela se faltarem ≤ 7 dias, com Reconectar).
// "Agora não" esconde o passo a passo por 1 dia. Nada é obrigatório (regra das lojas: ligar conta externa nunca é exigido).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Feather } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useIntegracaoLigada } from '../../lib/integracoes';
import { conectarInstagram, useStatusInstagram, validadeIg } from '../../lib/parceiro/instagram';
import { EXPLICA_CHAVE_EQUIPE, InterruptorEquipeIg, TEXTO_CHAVE_EQUIPE, useChaveEquipeIg } from './ChaveEquipeIg';

const DIA = 24 * 60 * 60 * 1000;
// Enquanto o app da Meta está em modo de teste, cada casa precisa aceitar o convite de testador antes de conectar.
// Quando a Meta aprovar o App Review (Advanced Access), troque para false: o passo 1 some sozinho.
const EXIGE_CONVITE_TESTADOR = true;
const LINK_CONVITE = 'https://www.instagram.com/accounts/manage_access/';

export default function BannerInstagram({ localId }: { localId?: string }) {
  const ligado = useIntegracaoLigada('ig');
  const { st, ler } = useStatusInstagram(localId);
  const chave = useChaveEquipeIg(localId, st, ler);
  const [escondido, setEscondido] = useState(true);
  const [conviteOk, setConviteOk] = useState(false);
  const [indo, setIndo] = useState(false);

  useEffect(() => {
    if (!localId) return;
    void Promise.all([
      AsyncStorage.getItem(`ig_banner_adiado_${localId}`).catch(() => null),
      AsyncStorage.getItem(`ig_convite_ok_${localId}`).catch(() => null),
    ]).then(([adiado, convite]) => {
      setEscondido(!!adiado && Date.now() - Number(adiado) < DIA);
      setConviteOk(!!convite);
    });
  }, [localId]);

  const conectar = useCallback(async () => {
    if (!localId) return;
    setIndo(true);
    try { await conectarInstagram(localId); } catch (e: any) { Alert.alert('Instagram', e?.message || 'Não deu agora. Tente de novo.'); }
    setIndo(false);
  }, [localId]);

  if (!localId || ligado === false || st === undefined || st === null) return null; // sem acesso / carregando

  // ---- Conectado: faixa compacta com a validade ----
  if (st.conectado && !st.vencido) {
    const ate = validadeIg(st);
    const dias = st.expira_em ? Math.ceil((new Date(st.expira_em).getTime() - Date.now()) / DIA) : null;
    const perto = dias !== null && dias <= 7;
    return (
      <View style={[s.okCaixa, perto && s.okAviso]}>
      <View style={s.okLinha}>
        <Feather name={perto ? 'alert-circle' : 'check-circle'} size={18} color={perto ? '#A86A00' : '#248A3D'} />
        <View style={{ flex: 1 }}>
          <Text style={[s.okTit, perto && { color: '#7A4B00' }]}>
            {perto ? `Instagram vence em ${Math.max(dias!, 0)} dia${dias === 1 ? '' : 's'}` : 'Instagram conectado'}{st.username ? ` · @${st.username}` : ''}
          </Text>
          {ate ? <Text style={s.okTxt}>Válido até {ate}{perto ? '. Reconecte em 1 toque para não perder a ligação.' : '. Depois é só reconectar em 1 toque.'}</Text> : null}
        </View>
        {perto && (
          <TouchableOpacity onPress={conectar} disabled={indo} style={s.okBotao} accessibilityRole="button" accessibilityLabel="Reconectar Instagram">
            <Text style={s.okBotaoTxt}>{indo ? '…' : 'Reconectar'}</Text>
          </TouchableOpacity>
        )}
      </View>
      {/* Chave da equipe na mesma caixa, numa linha curta; o "?" explica sem assustar. */}
      <View style={s.chave}>
        <Text style={s.chaveTit}>Dicas sobe se eu esquecer</Text>
        <TouchableOpacity onPress={() => Alert.alert(TEXTO_CHAVE_EQUIPE, EXPLICA_CHAVE_EQUIPE)} hitSlop={10} accessibilityRole="button" accessibilityLabel="O que é isso?">
          <Feather name="help-circle" size={15} color="#6C6C70" />
        </TouchableOpacity>
        <View style={{ flex: 1 }} />
        <InterruptorEquipeIg valor={chave.valor} mudar={chave.mudar} />
      </View>
      </View>
    );
  }

  // ---- Não conectado / vencido: passo a passo ----
  if (escondido && !st.vencido) return null;
  const adiar = () => { setEscondido(true); AsyncStorage.setItem(`ig_banner_adiado_${localId}`, String(Date.now())).catch(() => {}); };
  const abrirConvite = () => { void Linking.openURL(LINK_CONVITE).catch(() => {}); };
  const marcarConvite = () => { setConviteOk(true); AsyncStorage.setItem(`ig_convite_ok_${localId}`, '1').catch(() => {}); };

  type Passo = { n: number; tit: string; txt: string; feito: boolean; acao?: { rotulo: string; fn: () => void }; extra?: { rotulo: string; fn: () => void } };
  const passos: Passo[] = [];
  if (EXIGE_CONVITE_TESTADOR) {
    passos.push({
      n: 0, feito: conviteOk, tit: 'Aceite o convite do Dicas LGBT+',
      txt: 'No Instagram da casa: Configurações › Apps e sites › Convites de testador › Aceitar. Leva 20 segundos.',
      acao: conviteOk ? undefined : { rotulo: 'Abrir convites', fn: abrirConvite },
      extra: conviteOk ? undefined : { rotulo: 'Já aceitei', fn: marcarConvite },
    });
  }
  passos.push({
    n: 0, feito: false, tit: st.vencido ? 'Reconecte o Instagram' : 'Conecte o Instagram da casa',
    txt: 'Toque, autorize no Instagram e volte aqui. A conta precisa ser profissional (Empresa ou Criador). Só lemos seus posts; nunca publicamos nada.',
    acao: { rotulo: indo ? 'Abrindo…' : st.vencido ? 'Reconectar' : 'Conectar com Instagram', fn: conectar },
  });
  passos.push({
    n: 0, feito: false, tit: 'Escolha um post e suba',
    txt: 'Os posts aparecem aqui no Início. É só tocar em "Subir": vira festa ou agenda do bar, sem baixar nem subir a arte de novo. Se você esquecer, a equipe Dicas sobe por você (dá para desligar em Meu espaço).',
  });
  passos.forEach((p, i) => { p.n = i + 1; });
  // O primeiro passo ainda não feito é o "ativo" (botão cheio); os seguintes ficam em cinza.
  const ativo = passos.findIndex((p) => !p.feito);

  return (
    <View style={s.caixa}>
      <View style={s.topo}>
        <View style={s.icone}><Feather name="instagram" size={20} color="#C13584" /></View>
        <View style={{ flex: 1 }}>
          <Text style={s.tit}>{st.vencido ? 'Sua conexão com o Instagram venceu' : 'Conecte seu Instagram em 3 passos'}</Text>
          <Text style={s.sub}>{st.vencido ? 'Reconecte em 1 toque para voltar a puxar seus posts.' : 'Seus posts viram festa ou agenda do bar com 1 toque.'}</Text>
        </View>
      </View>
      {passos.map((p, i) => {
        const eAtivo = i === ativo;
        return (
          <View key={p.n} style={[s.passo, eAtivo && s.passoAtivo]}>
            <View style={[s.bolinha, p.feito && s.bolinhaFeita]}>
              {p.feito ? <Feather name="check" size={13} color="#C13584" /> : <Text style={s.bolinhaTxt}>{p.n}</Text>}
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[s.passoTit, p.feito && { textDecorationLine: 'line-through', opacity: 0.8 }]}>{p.tit}</Text>
              {eAtivo || !p.feito ? <Text style={s.passoTxt}>{p.txt}</Text> : null}
              {eAtivo && (p.acao || p.extra) ? (
                <View style={s.botoes}>
                  {p.acao ? (
                    <TouchableOpacity style={s.botao} onPress={p.acao.fn} disabled={indo} accessibilityRole="button" accessibilityLabel={p.acao.rotulo}>
                      <Text style={s.botaoTxt}>{p.acao.rotulo}</Text>
                    </TouchableOpacity>
                  ) : null}
                  {p.extra ? (
                    <TouchableOpacity style={s.agoraNao} onPress={p.extra.fn} accessibilityRole="button" accessibilityLabel={p.extra.rotulo}>
                      <Text style={s.agoraNaoTxt}>{p.extra.rotulo}</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : null}
            </View>
          </View>
        );
      })}
      {!st.vencido && (
        <TouchableOpacity onPress={adiar} style={s.depois} accessibilityRole="button" accessibilityLabel="Agora não, lembrar amanhã">
          <Text style={s.agoraNaoTxt}>Agora não · lembrar amanhã</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  caixa: { backgroundColor: '#C13584', borderRadius: 18, padding: 14, gap: 10, marginBottom: 12 },
  topo: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  icone: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  tit: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  sub: { color: 'rgba(255,255,255,0.92)', fontSize: 13, lineHeight: 18, marginTop: 1 },
  passo: { flexDirection: 'row', gap: 10, padding: 10, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.14)' },
  passoAtivo: { backgroundColor: 'rgba(255,255,255,0.26)' },
  bolinha: { width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.35)', alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  bolinhaFeita: { backgroundColor: '#FFFFFF' },
  bolinhaTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  passoTit: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '800' },
  passoTxt: { color: 'rgba(255,255,255,0.92)', fontSize: 12.5, lineHeight: 17 },
  botoes: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  botao: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 999, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  botaoTxt: { color: '#C13584', fontSize: 14, fontWeight: '800' },
  agoraNao: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  agoraNaoTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  depois: { alignSelf: 'center', minHeight: 36, justifyContent: 'center' },
  ok: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#EAF7EE', borderWidth: 1, borderColor: '#248A3D55', borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12, marginBottom: 12 },
  okAviso: { backgroundColor: '#FFF4DC', borderColor: '#A86A0066' },
  okTit: { color: '#1B6B2E', fontSize: 14, fontWeight: '800' },
  okCaixa: { backgroundColor: '#EAF7EE', borderWidth: 1, borderColor: '#248A3D55', borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12, marginBottom: 12, gap: 8 },
  okLinha: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chave: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#248A3D44' },
  chaveTit: { color: '#1B6B2E', fontSize: 13, fontWeight: '700' },
  okTxt: { color: '#3C4A40', fontSize: 12, lineHeight: 16, marginTop: 1 },
  okBotao: { backgroundColor: '#C13584', borderRadius: 999, minHeight: 36, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  okBotaoTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
});
