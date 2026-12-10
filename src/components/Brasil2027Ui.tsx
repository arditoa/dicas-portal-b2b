// Peças visuais do módulo Brasil 2027 (rota /adm/brasil2027, só equipe).
// 09/12/2026 — redesenho no PADRÃO DO APP (Andrea: "manter modelo app"): mesmas cores do público (publico/tema),
// mesmo topo (TopoApp: voltar + logo), mesmos títulos de seção (TituloSecao), bolinhas com degradê e fileiras
// horizontais que vão até a borda. O selo "Prévia · só equipe" fica pequeno, só para a equipe saber que não está no ar.
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BolinhaDegrade from './publico/BolinhaDegrade';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { ScrollView } from 'react-native';
import { COR } from './publico/tema';
import { SEDES, T, tx, txv } from '../lib/brasil2027';
import { IDIOMAS, useI18n } from '../lib/i18n';
import MarcaApp from './MarcaApp';

export const C = {
  bg: COR.fundo, card: COR.cartao, borda: COR.separador, texto: COR.texto, dim: COR.detalhe, fraco: COR.fraco,
  rosa: COR.rosa, verde: COR.verde, amarelo: COR.dourado, roxo: COR.roxo, vermelho: COR.vermelho,
};
export const MARGEM = 16;

export function SeloPrototipo() {
  const { idioma } = useI18n();
  return (
    <View style={st.selo}><Feather name="eye" size={10} color={C.amarelo} /><Text style={st.seloTxt}>{tx(T.previa, idioma)}</Text></View>
  );
}

// Atalho redondo igual às categorias da Home (bolinha com degradê + rótulo embaixo).
export function Atalho({ icone, rotulo, cor, onPress }: { icone: string; rotulo: string; cor: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [st.atalho, pressed && { opacity: 0.8 }]} accessibilityRole="button" accessibilityLabel={rotulo}>
      <BolinhaDegrade cor={cor} tamanho={56}><Feather name={icone as any} size={23} color="#FFFFFF" /></BolinhaDegrade>
      <Text style={st.atalhoTxt} numberOfLines={rotulo.includes(' ') ? 2 : 1} adjustsFontSizeToFit minimumFontScale={0.75}>{rotulo}</Text>
    </Pressable>
  );
}

// Topo no padrão do app: linha 1 = voltar + logo do Dicas à esquerda, Segurança (escudo verde) e idioma à direita
// (os mesmos botões do cabeçalho da Home); linha 2 = busca, como nas categorias.
export function TopoBusca({ placeholder, valor, onChange }: { placeholder: string; valor: string; onChange: (t: string) => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { idioma, proximoIdioma } = useI18n();
  const atual = IDIOMAS.find((i) => i.code === idioma) || IDIOMAS[0];
  return (
    <View style={{ paddingTop: insets.top + 4, paddingBottom: 8 }}>
      <View style={st.linha1}>
        <View style={st.esq}>
          <TouchableOpacity style={st.voltarMini} onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)' as any))} accessibilityRole="button" accessibilityLabel="Voltar">
            <Feather name="chevron-left" size={26} color={C.texto} />
          </TouchableOpacity>
          <MarcaApp semFrase />
        </View>
        <View style={st.dir}>
          <TouchableOpacity style={st.botaoTopo} onPress={() => router.push('/seguranca' as any)} accessibilityRole="button" accessibilityLabel="Segurança">
            <Feather name="shield" size={15} color="#34D399" />
          </TouchableOpacity>
          <TouchableOpacity style={st.botaoTopo} onPress={proximoIdioma} accessibilityRole="button" accessibilityLabel={`Idioma: ${atual.nome}`}>
            <Feather name="globe" size={14} color={C.texto} />
            <Text style={st.botaoTopoTxt}>{atual.sigla}</Text>
          </TouchableOpacity>
        </View>
      </View>
      <View style={st.campo}>
        <Feather name="search" size={18} color="#B8B0C8" />
        <TextInput style={st.input} placeholder={placeholder} placeholderTextColor="#B8B0C8" value={valor} onChangeText={onChange} returnKeyType="search" keyboardAppearance="dark" accessibilityLabel={placeholder} />
        {!!valor && (
          <Pressable onPress={() => onChange('')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Limpar"><Feather name="x" size={16} color="#B8B0C8" /></Pressable>
        )}
      </View>
    </View>
  );
}

// Cartão "Agenda dos jogos" no mesmo formato do cartão Experiências da Home (roxo em degradê + pílulas).
export function CartaoAgenda({ onAbrir }: { onAbrir: (sede?: string) => void }) {
  const { idioma } = useI18n();
  return (
    <View style={st.ag}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none"><Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs><LinearGradient id="b27-ag" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#4C1D95" /><Stop offset="0.55" stopColor="#6D28D9" /><Stop offset="1" stopColor="#A855F7" /></LinearGradient></Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#b27-ag)" />
      </Svg></View>
      <Pressable style={st.agTopo} onPress={() => onAbrir()} accessibilityRole="button" accessibilityLabel={tx(T.agendaTit, idioma)}>
        <View style={{ flex: 1 }}>
          <Text style={st.agTit}>{tx(T.agendaTit, idioma)}</Text>
          <Text style={st.agSub}>{tx(T.agendaSub, idioma)}</Text>
        </View>
        <Feather name="chevron-right" size={22} color="#FFFFFF" />
      </Pressable>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
        {SEDES.map((c) => (
          <Pressable key={c.slug} style={({ pressed }) => [st.agPil, pressed && { opacity: 0.8 }]} onPress={() => onAbrir(c.slug)} accessibilityRole="button" accessibilityLabel={`${c.cidade}, ${txv(T.nJogos, idioma, { n: c.jogos })}`}>
            <Feather name="map-pin" size={13} color="#FFFFFF" />
            <Text style={st.agPilTxt}>{c.cidade}</Text>
            <Text style={st.agPilN}>{c.jogos}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  ag: { marginHorizontal: 16, marginTop: 22, borderRadius: 18, overflow: 'hidden', paddingVertical: 16, backgroundColor: '#4C1D95' },
  agTopo: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, marginBottom: 12 },
  agTit: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  agSub: { color: 'rgba(255,255,255,0.85)', fontSize: 13, marginTop: 2 },
  agPil: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' },
  agPilTxt: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
  agPilN: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '700' },
  linha1: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 8, paddingRight: 16, minHeight: 48 },
  esq: { flexDirection: 'row', alignItems: 'center' },
  voltarMini: { width: 40, height: 44, alignItems: 'flex-start', justifyContent: 'center', paddingLeft: 2 },
  dir: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  botaoTopo: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 36, minWidth: 36, paddingHorizontal: 10, borderRadius: 18, backgroundColor: '#161520', borderWidth: 1, borderColor: '#232230', justifyContent: 'center' },
  botaoTopoTxt: { color: C.texto, fontSize: 12, fontWeight: '800' },
  campo: { marginHorizontal: 16, marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 10, height: 44, borderRadius: 22, paddingHorizontal: 16, backgroundColor: '#1C1B26' },
  input: { flex: 1, color: C.texto, fontSize: 15 },
  selo: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.amarelo + '1A', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 },
  seloTxt: { color: C.amarelo, fontSize: 9.5, fontWeight: '800', letterSpacing: 0.7 },
  atalho: { width: 82, alignItems: 'center', gap: 7 },
  atalhoTxt: { color: C.texto, fontSize: 12, fontWeight: '600', textAlign: 'center', lineHeight: 15 },
});
