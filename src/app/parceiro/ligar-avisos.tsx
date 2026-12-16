// 16/12/2026 — primeiro acesso do parceiro: logo depois de criar a senha, um convite para ligar os avisos.
// Um toque pede a permissão do celular e liga "Novidades do app" e "Lembretes". Quem já permitiu passa direto.
import { Feather } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../lib/authContext';
import { ativarAvisosDoParceiro } from '../../lib/push';

const C = { bg: '#0B0B0E', card: '#161520', borda: '#232230', texto: '#FFFFFF', dim: '#A0A0B2', rosa: '#E1306C' };
const ITENS: { icone: 'calendar' | 'users' | 'star'; texto: string }[] = [
  { icone: 'calendar', texto: 'Festa sem flyer ou cupom para vencer' },
  { icone: 'users', texto: 'Gente esperando na Lista VIP' },
  { icone: 'star', texto: 'Novidades do app e do lançamento' },
];

export default function LigarAvisos() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const userId = user?.id;
  const [pronto, setPronto] = useState(false);
  const [ligando, setLigando] = useState(false);
  const [problema, setProblema] = useState<'negado' | 'indisponivel' | null>(null);

  useEffect(() => {
    let vivo = true;
    (async () => {
      let permitido = Platform.OS === 'web'; // no navegador não há avisos do app
      try {
        if (!permitido) permitido = (await Notifications.getPermissionsAsync()).status === 'granted';
        if (permitido && Platform.OS !== 'web' && userId) void ativarAvisosDoParceiro(userId);
      } catch { permitido = true; /* sem módulo de avisos: segue */ }
      if (!vivo) return;
      if (permitido) router.replace('/parceiro');
      else setPronto(true);
    })();
    return () => { vivo = false; };
  }, [router, userId]);

  const seguir = () => router.replace('/parceiro');
  const ligar = async () => {
    if (!userId || ligando) return;
    setLigando(true);
    setProblema(null);
    const r = await ativarAvisosDoParceiro(userId);
    setLigando(false);
    if (r === 'ok') seguir();
    else setProblema(r);
  };

  if (!pronto) return <View style={[s.tela, s.centro]}><ActivityIndicator color={C.rosa} /></View>;

  return (
    <ScrollView style={s.tela} contentContainerStyle={[s.conteudo, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 32 }]}>
      <View style={s.icone}><Feather name="bell" size={26} color={C.rosa} /></View>
      <Text style={s.titulo}>Senha criada. Agora, ligue os avisos</Text>
      <Text style={s.texto}>Assim você não precisa abrir o app para saber o que a sua casa precisa.</Text>

      <View style={s.lista}>
        {ITENS.map((i) => (
          <View key={i.icone} style={s.linha}>
            <Feather name={i.icone} size={18} color={C.rosa} />
            <Text style={s.linhaTexto}>{i.texto}</Text>
          </View>
        ))}
      </View>

      {problema ? (
        <Text style={s.aviso} accessibilityRole="alert">
          {problema === 'negado'
            ? 'As notificações estão bloqueadas neste celular. Libere em Ajustes para receber os avisos.'
            : 'Não foi possível ligar agora. Você pode tentar de novo ou ligar depois, no Início do Modo parceiro.'}
        </Text>
      ) : null}

      {problema === 'negado' ? (
        <TouchableOpacity style={s.botao} onPress={() => void Linking.openSettings()} accessibilityRole="button">
          <Text style={s.botaoTexto}>Abrir Ajustes</Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity style={[s.botao, ligando && { opacity: 0.6 }]} onPress={ligar} disabled={ligando} accessibilityRole="button">
          {ligando ? <ActivityIndicator color="#FFF" /> : <Text style={s.botaoTexto}>{problema ? 'Tentar de novo' : 'Ligar avisos'}</Text>}
        </TouchableOpacity>
      )}
      <TouchableOpacity style={s.link} onPress={seguir} accessibilityRole="button">
        <Text style={s.linkTexto}>{problema ? 'Continuar sem avisos' : 'Agora não'}</Text>
      </TouchableOpacity>
      <Text style={s.nota}>Dá para mudar quando quiser em Conta › Notificações.</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: C.bg },
  centro: { alignItems: 'center', justifyContent: 'center' },
  conteudo: { paddingHorizontal: 24 },
  icone: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#2A1420', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  titulo: { color: C.texto, fontSize: 24, fontWeight: '800', marginBottom: 8 },
  texto: { color: C.dim, fontSize: 15, lineHeight: 22, marginBottom: 24 },
  lista: { backgroundColor: C.card, borderColor: C.borda, borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 6, marginBottom: 20 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  linhaTexto: { color: C.texto, fontSize: 15, flex: 1 },
  aviso: { color: '#FFD466', fontSize: 14, lineHeight: 20, marginBottom: 12 },
  botao: { backgroundColor: C.rosa, borderRadius: 12, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  botaoTexto: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  link: { alignItems: 'center', justifyContent: 'center', minHeight: 48, marginTop: 4 },
  linkTexto: { color: C.dim, fontSize: 14 },
  nota: { color: C.dim, fontSize: 12, textAlign: 'center', marginTop: 8 },
});
