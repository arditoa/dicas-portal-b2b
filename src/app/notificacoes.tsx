import { Feather } from '@expo/vector-icons';
import TopoApp from '../components/TopoApp';
import { TituloTela } from '../components/CabecalhoTela';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  SafeAreaView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAuth } from '../lib/authContext';
import {
  PREFS_VAZIAS,
  PrefsPush,
  TipoPush,
  ativarPushNesteAparelho,
  ativarTodosAvisos,
  desativarPushNesteAparelho,
  lerPreferencias,
  salvarPreferencias,
} from '../lib/push';

const ITENS: { tipo: TipoPush; titulo: string; texto: string }[] = [
  { tipo: 'festas', titulo: 'Festas e agenda', texto: 'Festas em destaque e eventos do dia ou do fim de semana.' },
  { tipo: 'cupons', titulo: 'Cupons e ofertas', texto: 'Cupons de bares, festas e parceiros. Mensagens promocionais.' },
  { tipo: 'lembretes', titulo: 'Lembretes', texto: 'Lembretes dos seus eventos salvos, Lista VIP e cupons perto de vencer.' },
  { tipo: 'novidades', titulo: 'Novidades do app', texto: 'Lançamentos, novas categorias e avisos gerais do Dicas LGBT+.' },
  { tipo: 'marcas', titulo: 'Ofertas de marcas parceiras', texto: 'Convites e brindes de marcas que apoiam a comunidade. Quem envia é o Dicas: seus dados não vão para as marcas.' },
];

export default function NotificacoesScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [prefs, setPrefs] = useState<PrefsPush>(PREFS_VAZIAS);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!user?.id) {
      setCarregando(false);
      return;
    }
    lerPreferencias(user.id)
      .then(setPrefs)
      .finally(() => setCarregando(false));
  }, [user?.id]);

  const alternar = useCallback(
    async (tipo: TipoPush, ligado: boolean) => {
      if (!user?.id || salvando) return;
      setSalvando(true);
      try {
        const novo = { ...prefs, [tipo]: ligado };
        if (ligado) {
          const r = await ativarPushNesteAparelho();
          if (r === 'negado') {
            Alert.alert(
              'Permissão necessária',
              'Para receber avisos, permita notificações do Dicas LGBT+ nos Ajustes do seu celular.',
              [
                { text: 'Agora não', style: 'cancel' },
                { text: 'Abrir Ajustes', onPress: () => Linking.openSettings() },
              ]
            );
            return;
          }
          if (r === 'indisponivel') {
            Alert.alert('Não foi possível ativar', 'Os avisos não estão disponíveis neste aparelho agora. Tente de novo mais tarde.');
            return;
          }
        }
        const ok = await salvarPreferencias(user.id, novo);
        if (!ok) {
          Alert.alert('Ops', 'Não foi possível salvar sua escolha. Tente novamente.');
          return;
        }
        setPrefs(novo);
        if (!Object.values(novo).some(Boolean)) await desativarPushNesteAparelho();
      } finally {
        setSalvando(false);
      }
    },
    [prefs, salvando, user?.id]
  );

  const ativarTudo = useCallback(async () => {
    if (!user?.id || salvando) return;
    setSalvando(true);
    try {
      const r = await ativarTodosAvisos(user.id, true);
      if (r === 'ok') {
        setPrefs((p) => ({ ...p, festas: true, cupons: true, lembretes: true, novidades: true, marcas: true }));
      } else if (r === 'negado') {
        Alert.alert('Permissão necessária', 'Para receber avisos, permita notificações do Dicas LGBT+ nos Ajustes do seu celular.', [
          { text: 'Agora não', style: 'cancel' },
          { text: 'Abrir Ajustes', onPress: () => Linking.openSettings() },
        ]);
      } else {
        Alert.alert('Não foi possível ativar', 'Os avisos não estão disponíveis neste aparelho agora. Tente de novo mais tarde.');
      }
    } finally {
      setSalvando(false);
    }
  }, [prefs.marcas, salvando, user?.id]);

  const todosLigados = prefs.festas && prefs.cupons && prefs.lembretes && prefs.novidades;

  return (
    <View style={styles.container}>
      <SafeAreaView style={{ flex: 1 }}>
        {/* 03/12/2026 — cabeçalho padrão (TopoApp + título discreto) */}
        <TopoApp voltar comInsets={false} />
        <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 }}><TituloTela titulo="Notificações" subtitulo="Escolha o que você quer receber." discreto semMargem /></View>

        <View style={{ paddingHorizontal: 16, paddingTop: 10, gap: 0 }}>
          {!user ? (
            <View style={styles.aviso}>
              <Feather name="lock" size={14} color="#A0A0B2" />
              <Text style={styles.avisoTexto}>Entre na sua conta para escolher quais avisos quer receber.</Text>
            </View>
          ) : null}
          {!user ? (
            <TouchableOpacity style={styles.btnTodos} onPress={() => router.push('/(tabs)/profile')} activeOpacity={0.85}>
              <Feather name="user" size={16} color="#FFF" />
              <Text style={styles.btnTodosTexto}>Entrar ou criar conta</Text>
            </TouchableOpacity>
          ) : carregando ? (
            <ActivityIndicator color="#E1306C" />
          ) : (
            <>
              {/* 03/12/2026 (Andrea: "induzir a ligar tudo junto") — um toque liga todos, no mesmo modelo do botão de check-in
                  (e já inclui as ofertas de marcas, como em "Quero os benefícios"). Os itens viram uma lista agrupada. */}
              {todosLigados && prefs.marcas ? (
                <View style={styles.ligados} accessibilityRole="text">
                  {/* 09/12/2026 — já está tudo ligado: só um selinho discreto (o botão grande ficava parecendo algo para tocar) */}
                  <View style={styles.ligadosBola}><Feather name="check" size={12} color="#0B2A1F" /></View>
                  <Text style={styles.ligadosTxt}>Tudo ligado por aqui</Text>
                </View>
              ) : (
                <TouchableOpacity style={styles.btnTodos} onPress={ativarTudo} disabled={salvando} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Ligar todos os avisos">
                  {salvando ? <ActivityIndicator color="#FFF" /> : (
                    <>
                      <View style={styles.btnBola}><Feather name="bell" size={17} color="#FFF" /></View>
                      <View style={{ flexShrink: 1 }}>
                        <Text style={styles.btnTodosTexto}>Ligar todos os avisos</Text>
                        <Text style={styles.btnTodosSub}>Festas, cupons, lembretes e brindes · desliga quando quiser</Text>
                      </View>
                    </>
                  )}
                </TouchableOpacity>
              )}
              <Text style={styles.secao}>OU ESCOLHA UM POR UM</Text>
              <View style={styles.grupo}>
                {ITENS.map((it, i) => (
                  <View key={it.tipo} style={styles.linha}>
                    <View style={[styles.linhaMiolo, i < ITENS.length - 1 && styles.linhaBorda]}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.linhaTitulo}>{it.titulo}</Text>
                        <Text style={styles.linhaTexto}>{it.texto}</Text>
                      </View>
                      <Switch
                        value={prefs[it.tipo]}
                        onValueChange={(v) => alternar(it.tipo, v)}
                        disabled={salvando}
                        trackColor={{ false: '#2D2B3D', true: '#E1306C' }}
                        thumbColor="#FFF"
                        ios_backgroundColor="#2D2B3D"
                        accessibilityLabel={it.titulo}
                      />
                    </View>
                  </View>
                ))}
              </View>
            </>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F0A1A' }, // 03/12/2026: mesmo fundo das telas do público
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, gap: 16 },
  backBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#1C1B26', justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 17, fontWeight: '800', color: '#FFF' },
  btnTodos: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 48, borderRadius: 12, backgroundColor: '#E1306C2E', borderWidth: 1, borderColor: '#E1306C99', paddingHorizontal: 12 },
  btnBola: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#E1306C', alignItems: 'center', justifyContent: 'center' },
  btnTodosTexto: { color: '#FFF', fontSize: 16, fontWeight: '800' },
  btnTodosSub: { color: '#E8D9EE', fontSize: 12, marginTop: 1 },
  ligados: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8, height: 34, paddingLeft: 6, paddingRight: 14, borderRadius: 17,
    backgroundColor: 'rgba(52,211,153,0.12)', borderWidth: 1, borderColor: 'rgba(52,211,153,0.35)' },
  ligadosBola: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#34D399', alignItems: 'center', justifyContent: 'center' },
  ligadosTxt: { color: '#34D399', fontSize: 13.5, fontWeight: '700' },
  secao: { color: '#A0A0B2', fontSize: 12, fontWeight: '700', letterSpacing: 0.6, marginTop: 22, marginBottom: 8, marginHorizontal: 4 },
  grupo: { backgroundColor: '#1C1530', borderRadius: 18, overflow: 'hidden' },
  linhaMiolo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingRight: 14 },
  linhaBorda: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#2E2545' },
  intro: { fontSize: 13, color: '#A0A0B2', lineHeight: 19 },
  linha: { flexDirection: 'row', paddingLeft: 16 },
  linhaTitulo: { fontSize: 14, fontWeight: '700', color: '#FFF' },
  linhaTexto: { fontSize: 12, color: '#A0A0B2', marginTop: 2, lineHeight: 17 },
  aviso: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#1C1B26',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2D2B3D',
    padding: 12,
  },
  avisoTexto: { color: '#A0A0B2', fontSize: 12, flex: 1 },
});
