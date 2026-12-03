// dez/2026 (B5) — Conta › "Ajuda e como usar": o que antes era o grupo COMUNIDADE da Conta.
//   como usar (tour) · nossa missão (abertura) · registrar ocorrência · indicar a amigos · indicar parceiro · Câmara LGBT+.
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Alert, Linking, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { estiloSecao, TelaPublica } from '../components/publico/TelaPublica';
import { COR } from '../components/publico/tema';

const WHATSAPP_PARCEIROS = '5511942942028';

type Linha = { icone: keyof typeof Feather.glyphMap; cor: string; titulo: string; sub?: string; externo?: boolean; onPress: () => void };

export default function AjudaApp() {
  const router = useRouter();

  const indicarAmigos = async () => {
    try {
      await Share.share({
        message: '🌈 Olá! Acabei de encontrar esse aplicativo incrível do Diretório LGBT+! Nele dá pra descobrir bares, eventos, restaurantes, hospedagens e espaços seguros e acolhedores na cidade.\n\nBora conferir e escolher o nosso próximo rolê juntos? Baixe agora: https://meuapplgbt.com',
        title: 'Convite - Diretório LGBT+',
      });
    } catch { Alert.alert('Erro', 'Não foi possível compartilhar no momento.'); }
  };
  const indicarParceiro = async () => {
    const msg = encodeURIComponent('Olá! Gostaria de indicar/cadastrar um novo estabelecimento parceiro no aplicativo do Diretório LGBT+.');
    const app = `whatsapp://send?phone=${WHATSAPP_PARCEIROS}&text=${msg}`;
    try {
      if (await Linking.canOpenURL(app)) await Linking.openURL(app);
      else await Linking.openURL(`https://api.whatsapp.com/send?phone=${WHATSAPP_PARCEIROS}&text=${msg}`);
    } catch { Alert.alert('Erro', 'Não foi possível abrir o WhatsApp.'); }
  };

  const grupos: { titulo: string; linhas: Linha[] }[] = [
    { titulo: 'COMO USAR', linhas: [
      { icone: 'compass', cor: '#38BDF8', titulo: 'Como usar o app', sub: 'Guia rápido em 6 passos, na própria tela', onPress: () => router.push({ pathname: '/(tabs)', params: { tour: String(Date.now()) } } as any) },
      { icone: 'heart', cor: '#FF4FA3', titulo: 'Nossa missão e objetivo', sub: 'Rever a abertura do Dicas LGBT+', onPress: () => router.push('/onboarding' as any) },
    ] },
    { titulo: 'SEGURANÇA', linhas: [
      { icone: 'shield', cor: '#FF3B30', titulo: 'Registrar ocorrência', sub: 'Canal seguro contra discriminação', onPress: () => router.push('/denunciar' as any) },
    ] },
    { titulo: 'COMUNIDADE', linhas: [
      { icone: 'share-2', cor: '#A855F7', titulo: 'Indicar a amigos', sub: 'Compartilhe o app', onPress: () => void indicarAmigos() },
      { icone: 'message-circle', cor: '#34C759', titulo: 'Indicar parceiro ou espaço', sub: 'WhatsApp: (11) 94294-2028', externo: true, onPress: () => void indicarParceiro() },
      { icone: 'briefcase', cor: '#F5C451', titulo: 'Câmara de Comércio LGBT+', sub: 'Parceira oficial de desenvolvimento', externo: true, onPress: () => void Linking.openURL('https://camaralgbt.com.br/') },
    ] },
  ];

  return (
    <TelaPublica titulo="Ajuda e como usar">
      {grupos.map((g) => (
        <View key={g.titulo}>
          <Text style={estiloSecao.titulo}>{g.titulo}</Text>
          <View style={estiloSecao.bloco}>
            {g.linhas.map((l, i) => (
              <Pressable
                key={l.titulo}
                onPress={l.onPress}
                style={({ pressed }) => [s.linha, i < g.linhas.length - 1 && s.separador, pressed && { backgroundColor: '#2A2142' }]}
                accessibilityRole={l.externo ? 'link' : 'button'}
              >
                <View style={[s.icone, { backgroundColor: l.cor }]}><Feather name={l.icone} size={16} color="#FFF" /></View>
                <View style={{ flex: 1 }}>
                  <Text style={s.titulo}>{l.titulo}</Text>
                  {!!l.sub && <Text style={s.sub}>{l.sub}</Text>}
                </View>
                <Feather name={l.externo ? 'external-link' : 'chevron-right'} size={16} color={COR.fraco} />
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </TelaPublica>
  );
}

const s = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10, minHeight: 56 },
  separador: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COR.separador },
  icone: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  titulo: { color: COR.texto, fontSize: 16, fontWeight: '600' },
  sub: { color: COR.detalhe, fontSize: 13, marginTop: 1 },
});
