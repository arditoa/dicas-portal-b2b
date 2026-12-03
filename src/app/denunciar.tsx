// Rodada 76 — "Ajuda & Denunciar" é a porta de entrada do registro de ocorrências (migration 045):
// orienta sobre canais oficiais, abre o registro com protocolo e leva para o acompanhamento.
// 03/12/2026 — mesmo padrão das telas do app: topo com logo e voltar, título discreto, emergência com o
// mesmo cartão da tela Segurança, ações num bloco de lista (LinhaLista) e os avisos como rodapé curto.
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import TopoApp from '../components/TopoApp';
import { TituloTela } from '../components/CabecalhoTela';
import { GrupoLista } from '../components/publico/GrupoLista';
import { LinhaLista } from '../components/publico/LinhaLista';
import { TituloSecao } from '../components/publico/TituloSecao';
import { COR } from '../components/publico/tema';
import { useAuth } from '../lib/authContext';
import { CANAIS } from '../lib/ocorrencias';

export default function DenunciarScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();

  return (
    <View style={s.tela}>
      <TopoApp voltar />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: insets.bottom + 40 }}>
        <View style={{ marginBottom: 14 }}>
          <TituloTela titulo="Ajuda & Denúncia" subtitulo="Registre o que aconteceu e acompanhe pelo protocolo." discreto semMargem />
        </View>

        {/* Emergência: mesmo visual da tela Segurança */}
        <View style={s.urgente}>
          <View style={s.urgenteTopo}>
            <View style={s.urgenteIcone}><Feather name="alert-triangle" size={18} color="#FFF" /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.urgenteTit}>Está em perigo agora?</Text>
              <Text style={s.urgenteTxt}>Ligue 190 e vá para um lugar seguro. O Dicas LGBT+ não atende emergências.</Text>
            </View>
          </View>
          <View style={s.botoes}>
            <TouchableOpacity style={[s.btn, { backgroundColor: '#D6334A' }]} onPress={() => Linking.openURL(CANAIS.emergencia)} accessibilityRole="button" accessibilityLabel="Ligar 190, Polícia Militar">
              <Feather name="phone-call" size={15} color="#FFF" /><Text style={s.btnTxt}>Ligar 190</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.btn, { backgroundColor: '#3A2030' }]} onPress={() => Linking.openURL(CANAIS.disque100)} accessibilityRole="button" accessibilityLabel="Ligar para o Disque 100, Direitos Humanos">
              <Feather name="phone" size={15} color="#FFF" /><Text style={s.btnTxt}>Disque 100</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity onPress={() => Linking.openURL(CANAIS.disque100Whats)} style={s.linhaLink} accessibilityRole="button">
            <Text style={s.nota}>Disque 100 · Direitos Humanos, grátis e 24h.</Text>
            <Text style={s.link}>WhatsApp</Text>
          </TouchableOpacity>
        </View>

        <TituloSecao texto="Ocorrências" />
        <GrupoLista>
          <LinhaLista
            icone="file-text"
            corFundo="#E5484D"
            titulo="Registrar uma ocorrência"
            detalhe="Data, local e provas. Você recebe um protocolo e um resumo para o Boletim de Ocorrência."
            onPress={() => router.push('/ocorrencia/nova' as any)}
          />
          <LinhaLista
            icone="clock"
            corFundo="#6D5BD0"
            titulo="Minhas ocorrências"
            detalhe="Acompanhe e converse com a equipe pelo protocolo."
            onPress={() => router.push('/ocorrencia' as any)}
          />
          <LinhaLista
            icone="flag"
            corFundo="#2E2545"
            titulo="Denunciar um local ou avaliação"
            detalhe="Na página do local ou da festa, toque na bandeira."
          />
          <LinhaLista
            icone="list"
            corFundo="#8E8E93"
            titulo="Minhas denúncias"
            detalhe="Acompanhe se a equipe já resolveu."
            onPress={() => router.push('/minhas-denuncias' as any)}
          />
        </GrupoLista>

        {!session && (
          <View style={s.rodapeLinha}>
            <Feather name="lock" size={13} color={COR.detalhe} />
            <Text style={s.rodape}>Para registrar e acompanhar, entre na sua conta (aba Conta).</Text>
          </View>
        )}
        <View style={s.rodapeLinha}>
          <Feather name="shield" size={13} color={COR.detalhe} />
          <Text style={s.rodape}>
            Seu relato é sigiloso: só você e a equipe responsável do Dicas LGBT+ veem, e nada é publicado. Ele não substitui o
            Boletim de Ocorrência na delegacia ou no site da Polícia Civil, que é o que abre uma investigação.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: COR.fundo },
  urgente: { backgroundColor: '#2A1219', borderRadius: 18, borderWidth: 1, borderColor: '#4A2030', padding: 16, marginBottom: 4 },
  urgenteTopo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  urgenteIcone: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#D6334A', alignItems: 'center', justifyContent: 'center' },
  urgenteTit: { color: '#FFF', fontSize: 16, fontWeight: '800' },
  urgenteTxt: { color: '#E8C9D0', fontSize: 13, lineHeight: 18, marginTop: 2 },
  botoes: { flexDirection: 'row', gap: 8, marginTop: 14 },
  btn: { flex: 1, flexDirection: 'row', gap: 8, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  btnTxt: { color: '#FFF', fontSize: 15, fontWeight: '800' },
  linhaLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 40, marginTop: 6 },
  nota: { color: '#C9AEB5', fontSize: 12.5, flex: 1 },
  link: { color: '#FF8AC4', fontSize: 13, fontWeight: '800' },
  rodapeLinha: { flexDirection: 'row', gap: 8, marginTop: 12, marginHorizontal: 4 },
  rodape: { flex: 1, color: COR.detalhe, fontSize: 12, lineHeight: 17 },
});
