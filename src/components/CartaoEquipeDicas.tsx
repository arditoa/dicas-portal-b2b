// Atalho para o Modo equipe (app admin) no topo da Conta. Só aparece para a equipe Dicas (profiles.role = 'admin').
// O banco só reconhece admin com senha + código do app autenticador (migração 085). Por isso, ao tocar,
// se a sessão ainda não passou pelo código, o cartão pede os 6 dígitos (o mesmo autenticador do portal /admin).
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { confirmarCodigoAdmin, iniciarAutenticador, sessaoComCodigo, temAutenticador, useContaAdmin } from '../lib/admin';
import { useAuth } from '../lib/authContext';

// dez/2026 (B5): `naLista` = linha dentro de um grupo da Conta (sem moldura própria).
export default function CartaoEquipeDicas({ naLista = false }: { naLista?: boolean } = {}) {
  const router = useRouter();
  const { user } = useAuth();
  const eh = useContaAdmin(user?.id);
  const [pedindo, setPedindo] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  // 08/12/2026: conta nova sem autenticador configura aqui mesmo (antes mandava para o portal).
  const [novo, setNovo] = useState<{ id: string; uri: string; chave: string } | null>(null);
  const [semAutenticador, setSemAutenticador] = useState(false);
  if (!eh) return null;

  const abrir = async () => {
    setErro(null);
    setOcupado(true);
    try {
      if (await sessaoComCodigo()) { router.push('/adm' as any); return; }
      setSemAutenticador(!(await temAutenticador()));
      setPedindo(true);
    } catch { setPedindo(true); } finally { setOcupado(false); }
  };
  const confirmar = async () => {
    setErro(null);
    setOcupado(true);
    try {
      await confirmarCodigoAdmin(codigo, novo?.id);
      setPedindo(false); setCodigo(''); setNovo(null); setSemAutenticador(false);
      router.push('/adm' as any);
    } catch (e: any) { setErro(e?.message || 'Não deu. Tente de novo.'); } finally { setOcupado(false); }
  };

  const configurar = async () => {
    setErro(null); setOcupado(true);
    try {
      const n = await iniciarAutenticador();
      setNovo(n);
      await Linking.openURL(n.uri).catch(() => {}); // abre o Google Authenticator já com a conta
    } catch (e: any) { setErro(e?.message || 'Não deu. Tente de novo.'); } finally { setOcupado(false); }
  };

  return (
    <View style={naLista ? s.naLista : s.card}>
      <TouchableOpacity style={naLista ? s.linhaLista : s.linha} onPress={abrir} disabled={ocupado} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Abrir o Modo equipe">
        {/* 09/12/2026 — na Conta, mesma letra e tamanho das outras linhas (como o Modo Parceiro): sem subtítulo. */}
        <View style={naLista ? s.iconeLista : s.icone}><Feather name="shield" size={15} color="#FFF" /></View>
        {naLista ? <Text style={s.titLista}>Modo equipe Dicas</Text> : (
          <View style={{ flex: 1 }}>
            <Text style={s.tit}>Modo equipe Dicas</Text>
            <Text style={s.sub}>Banners, vitrine, aprovações e casas</Text>
          </View>
        )}
        {naLista && <View style={s.selo}><Text style={s.seloTxt}>EQUIPE</Text></View>}
        {ocupado && !pedindo ? <ActivityIndicator color="#A0A0B2" /> : <Feather name={pedindo ? 'chevron-down' : 'chevron-right'} size={16} color="#8E86A3" />}
      </TouchableOpacity>
      {pedindo && (
        <View style={s.codigoBox}>
          {semAutenticador && !novo ? (
            <>
              <Text style={[s.tit, { fontSize: 13 }]}>Primeira vez: configure o código de segurança</Text>
              <Text style={[s.sub, { fontSize: 12, lineHeight: 17, marginTop: 4 }]}>1. Instale o Google Authenticator (grátis).{'\n'}2. Toque em "Configurar agora": ele abre e guarda a conta Dicas sozinho.{'\n'}3. Volte aqui e digite os 6 números que ele mostra.</Text>
              <TouchableOpacity style={[s.btn, { marginTop: 10, minHeight: 44 }]} onPress={() => void configurar()} disabled={ocupado} accessibilityRole="button">
                {ocupado ? <ActivityIndicator color="#FFF" /> : <Text style={s.btnTxt}>Configurar agora</Text>}
              </TouchableOpacity>
            </>
          ) : novo ? (
            <>
              <Text style={[s.sub, { fontSize: 12, lineHeight: 17 }]}>Se o app autenticador não abriu, adicione à mão em "Inserir chave de configuração" com esta chave:</Text>
              <Text selectable style={s.chave}>{novo.chave}</Text>
              <Text style={[s.sub, { fontSize: 12, marginTop: 6 }]}>Depois digite os 6 números que aparecem lá:</Text>
            </>
          ) : (
            <Text style={s.sub}>Digite o código de 6 números do seu app autenticador.</Text>
          )}
          {!(semAutenticador && !novo) && <View style={s.codigoLinha}>
            <TextInput value={codigo} onChangeText={(t) => setCodigo(t.replace(/\D/g, '').slice(0, 6))} placeholder="000000" placeholderTextColor="#626274"
              keyboardType="number-pad" textContentType="oneTimeCode" autoFocus maxLength={6} style={s.input} onSubmitEditing={confirmar} />
            <TouchableOpacity style={[s.btn, (codigo.length < 6 || ocupado) && { opacity: 0.5 }]} onPress={confirmar} disabled={codigo.length < 6 || ocupado} accessibilityRole="button">
              {ocupado ? <ActivityIndicator color="#FFF" /> : <Text style={s.btnTxt}>Entrar</Text>}
            </TouchableOpacity>
          </View>}
          {!!erro && <Text style={s.erro}>{erro}</Text>}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  // 12/12/2026 — o Modo equipe aparece diferente das demais linhas da Conta: fundo verde-água suave, título em negrito e selo "EQUIPE".
  naLista: { backgroundColor: 'rgba(20,184,166,0.16)', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(20,184,166,0.45)' },
  // Igual às linhas da Conta (linhaNova / iconeNovo / linhaNovaTxt em (tabs)/profile.tsx)
  linhaLista: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 52 },
  iconeLista: { width: 28, height: 28, borderRadius: 8, backgroundColor: '#14B8A6', alignItems: 'center', justifyContent: 'center' },
  titLista: { flex: 1, color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  selo: { backgroundColor: '#14B8A6', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
  seloTxt: { color: '#04201D', fontSize: 9.5, fontWeight: '900', letterSpacing: 0.6 },
  card: { backgroundColor: '#161520', borderWidth: 1, borderColor: '#232230', borderRadius: 16, marginBottom: 12, overflow: 'hidden' },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 13 },
  icone: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#0F766E', alignItems: 'center', justifyContent: 'center' },
  tit: { color: '#FFF', fontSize: 12, fontWeight: '600' },
  sub: { color: '#A0A0B2', fontSize: 10, marginTop: 1 },
  codigoBox: { borderTopWidth: 1, borderTopColor: '#232230', paddingHorizontal: 14, paddingVertical: 12 },
  codigoLinha: { flexDirection: 'row', gap: 8, marginTop: 8 },
  input: { flex: 1, borderWidth: 1, borderColor: '#232230', backgroundColor: '#0F0E16', borderRadius: 12, color: '#FFF', fontSize: 18, letterSpacing: 6, paddingHorizontal: 12, paddingVertical: 10 },
  btn: { backgroundColor: '#0F766E', borderRadius: 12, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  btnTxt: { color: '#FFF', fontSize: 13, fontWeight: '700' },
  erro: { color: '#F87171', fontSize: 11, marginTop: 8 },
  chave: { color: '#FFF', fontSize: 15, fontWeight: '700', letterSpacing: 1.5, backgroundColor: '#0F0E16', borderRadius: 10, padding: 10, marginTop: 8 },
});
