// Home no modelo Netflix (09/12/2026): fileira de cartazes verticais (2:3), 3 por tela e um pedaço do 4º à mostra,
// com o texto por cima do rodapé do cartaz (etiqueta rosa + nome). Sem flyer/foto, o cartaz vira um degradê com o nome.
// Regra anti-vazio: com menos de `minimo` cartazes (padrão 3) a fileira não aparece.
// Os cartazes pagos entram primeiro na lista que a tela monta — sem nenhuma marcação de "patrocinado" (decisão da Andrea).
import { Feather } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { TITULO_SECAO } from '../../constants/theme';

export type Cartaz = {
  chave: string;
  foto?: string | null;
  etiqueta?: string;          // "HOJE · 22h", "BARES · REPÚBLICA"…
  titulo: string;
  degrade?: [string, string]; // cartaz sem foto
  icone?: keyof typeof Feather.glyphMap;
  onPress: () => void;
  aoExibir?: () => void;      // medição (vitrine_eventos)
  rotulo?: string;            // leitor de tela
  localId?: string;           // 14/12: Home nova (cartões largos) lê nota e benefício da casa
  ehLogo?: boolean;           // 16/12: a foto é o logo da casa → aparece inteira, sem corte
  sub?: string;               // 14/12: "Bares · Consolação" nos cartões largos
};

const DEGRADES: [string, string][] = [['#7E57C2', '#E1306C'], ['#2563EB', '#7E57C2'], ['#0E7490', '#0E9F6E'], ['#E1306C', '#F59E0B']];

function Degrade({ id, cores }: { id: string; cores: [string, string] }) {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none" pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={cores[0]} /><Stop offset="1" stopColor={cores[1]} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

export default function FileiraCartazes({ id, titulo, itens, onVerTudo, minimo = 3, maximo = 12, textoEmbaixo = false }: {
  id: string; titulo: string; itens: Cartaz[]; onVerTudo?: () => void; minimo?: number; maximo?: number;
  /** 17/12/2026 (Andrea): flyer inteiro (4:5) e o texto embaixo, como em "Em alta": não cobre a arte. */
  textoEmbaixo?: boolean;
}) {
  const { width } = useWindowDimensions();
  // 3 cartazes inteiros + ~1/4 do 4º: convida a arrastar.
  const w = Math.round((width - 16 - 3 * 10) / 3.25);
  const h = Math.round(w * (textoEmbaixo ? 1.25 : 1.5));
  const lista = itens.slice(0, maximo);
  const exibidos = useRef(new Set<string>());
  useEffect(() => {
    if (lista.length < minimo) return;
    lista.slice(0, 4).forEach((c) => { if (c.aoExibir && !exibidos.current.has(c.chave)) { exibidos.current.add(c.chave); c.aoExibir(); } });
  }, [lista, minimo]);
  if (lista.length < minimo) return null;

  return (
    <View style={s.bloco}>
      <View style={s.cab}>
        <Text style={s.titulo} numberOfLines={1}>{titulo}</Text>
        {!!onVerTudo && (
          <TouchableOpacity onPress={onVerTudo} accessibilityRole="button" accessibilityLabel={`Ver tudo: ${titulo}`} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <View style={s.verTudo}><Text style={s.verTudoTxt}>Ver tudo</Text></View>
          </TouchableOpacity>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}
        onScroll={(e) => {
          // mede os cartazes que entram na tela ao arrastar
          const ate = Math.ceil((e.nativeEvent.contentOffset.x + width) / (w + 10));
          lista.slice(0, ate).forEach((c) => { if (c.aoExibir && !exibidos.current.has(c.chave)) { exibidos.current.add(c.chave); c.aoExibir(); } });
        }} scrollEventThrottle={250}>
        {lista.map((c, i) => (
          <TouchableOpacity key={c.chave} style={{ width: w }} onPress={c.onPress} activeOpacity={0.88} accessibilityRole="button" accessibilityLabel={c.rotulo || [c.titulo, c.etiqueta].filter(Boolean).join(', ')}>
            <View style={[s.cartaz, { width: w, height: h }]}>
              {c.foto ? <Image source={{ uri: c.foto }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : (
                <>
                  <Degrade id={`${id}-d-${i}`} cores={c.degrade || DEGRADES[i % DEGRADES.length]} />
                  <View style={s.iconeVazio}><Feather name={c.icone || 'star'} size={28} color="rgba(255,255,255,0.55)" /></View>
                </>
              )}
              {!textoEmbaixo && (<>
              {/* degradê logo acima da faixa: a foto se funde com ela, sem a "emenda" reta */}
              <View style={s.emenda} pointerEvents="none">
                <Svg width="100%" height="100%" preserveAspectRatio="none">
                  <Defs><LinearGradient id={`${id}-e-${i}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#0C0818" stopOpacity="0" /><Stop offset="1" stopColor="#0C0818" stopOpacity="0.82" /></LinearGradient></Defs>
                  <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id}-e-${i})`} />
                </Svg>
              </View>
              {/* 09/12/2026 — faixa escura de altura fixa: o texto lê bem em qualquer foto (clara ou escura) e a etiqueta
                  fica na mesma altura em todos os cartazes, com nome de 1 ou 2 linhas. */}
              <View style={s.rodape}>
                <Text style={s.etiqueta} numberOfLines={1}>{c.etiqueta || ' '}</Text>
                <Text style={s.nome} numberOfLines={2}>{c.titulo}</Text>
              </View>
              </>)}
            </View>
            {textoEmbaixo && (
              <View style={s.embaixo}>
                <Text style={s.etiqueta} numberOfLines={1}>{c.etiqueta || ' '}</Text>
                <Text style={s.nomeEmbaixo} numberOfLines={2}>{c.titulo}</Text>
              </View>
            )}
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  bloco: { marginTop: 22, marginBottom: 4 },
  cab: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 16, marginBottom: 12, gap: 10 },
  titulo: { ...TITULO_SECAO, flex: 1 },
  verTudo: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 4 }, // 09/12/2026: só texto rosa (estilo iFood)
  verTudoTxt: { color: '#FF4FA3', fontSize: 14, fontWeight: '500' },
  cartaz: { borderRadius: 12, overflow: 'hidden', backgroundColor: '#2A2142', justifyContent: 'flex-end' },
  iconeVazio: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingBottom: 40 },
  emenda: { position: 'absolute', left: 0, right: 0, bottom: 58, height: 36 },
  rodape: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 58, paddingHorizontal: 8, paddingTop: 7, backgroundColor: 'rgba(12,8,24,0.82)', gap: 2 },
  etiqueta: { color: '#FF7AB8', fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  nome: { color: '#FFFFFF', fontSize: 12.5, lineHeight: 15, height: 30, fontWeight: '700' },
  embaixo: { paddingTop: 8, gap: 2 },
  nomeEmbaixo: { color: '#FFFFFF', fontSize: 14, lineHeight: 18, minHeight: 36, fontWeight: '700' },
});
