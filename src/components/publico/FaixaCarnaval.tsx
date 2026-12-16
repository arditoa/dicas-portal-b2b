// 14/12/2026 — Carnaval numa faixa fina (Home nova e Trip): um terço da altura do cartão grande.
// Animação leve: confete caindo do lado direito e a contagem pulsando. Com "Reduzir movimento" ligado, fica parado.
// Contagem até o pré-Carnaval (30/01/2027); tocar abre a mesma janela "O que vem por aí" (CartaoCarnaval soJanela).
// Some sozinha depois do Pós-Carnaval (14/02/2027).
import { Feather } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { useI18n } from '../../lib/i18n';
import CartaoCarnaval from '../CartaoCarnaval';

const INICIO_PRE = new Date('2027-01-30T00:00:00-03:00').getTime();
const FIM_POS = new Date('2027-02-14T23:59:59-03:00').getTime();
const CORES = ['#FFC94D', '#FF4F9A', '#3DDC97', '#5AA9FF', '#FFFFFF', '#A77BFF'];
const N = 9;

const TX = {
  pt: { faltam: (n: number) => `CARNAVAL 2027 · ${n} ${n === 1 ? 'DIA' : 'DIAS'}`, hoje: 'CARNAVAL 2027 · É HOJE', folia: 'CARNAVAL 2027 · AO VIVO', sub: 'Blocos LGBT+ com trajeto e metrô', ver: 'Ver blocos' },
  en: { faltam: (n: number) => `CARNIVAL 2027 · ${n} ${n === 1 ? 'DAY' : 'DAYS'}`, hoje: 'CARNIVAL 2027 · TODAY', folia: 'CARNIVAL 2027 · LIVE', sub: 'LGBTQ+ street parties, routes, metro', ver: 'See all' },
  es: { faltam: (n: number) => `CARNAVAL 2027 · ${n} ${n === 1 ? 'DÍA' : 'DÍAS'}`, hoje: 'CARNAVAL 2027 · ES HOY', folia: 'CARNAVAL 2027 · EN VIVO', sub: 'Bloques LGBT+ con recorrido y metro', ver: 'Ver todo' },
};

function useParado() {
  const [parado, setParado] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setParado).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setParado);
    return () => sub.remove();
  }, []);
  return parado;
}

// Confete caindo pela metade direita da faixa (atrás do botão), em loop.
function Confete({ largura, altura, parado }: { largura: number; altura: number; parado: boolean }) {
  const pecas = useMemo(() => Array.from({ length: N }, (_, i) => ({
    cor: CORES[i % CORES.length],
    x: 0.66 + ((i * 37) % 32) / 100, // só atrás do botão, longe do texto
    w: i % 2 ? 5 : 3, h: i % 2 ? 3 : 7,
    v: new Animated.Value(0), atraso: (i * 340) % 2400, dur: 2200 + (i % 4) * 380,
  })), []);
  useEffect(() => {
    if (parado || altura <= 0) return;
    const loops = pecas.map((p) => Animated.loop(Animated.sequence([
      Animated.delay(p.atraso),
      Animated.timing(p.v, { toValue: 1, duration: p.dur, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(p.v, { toValue: 0, duration: 0, useNativeDriver: true }),
    ])));
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [parado, altura, pecas]);
  if (largura <= 0) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {pecas.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute', left: p.x * largura, top: parado ? (i * 11) % Math.max(1, altura - 6) : -8,
            width: p.w, height: p.h, borderRadius: 1, backgroundColor: p.cor, opacity: 0.7,
            transform: parado ? [{ rotate: `${i * 40}deg` }] : [
              { translateY: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, altura + 14] }) },
              { rotate: p.v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${i % 2 ? 300 : -300}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

export default function FaixaCarnaval({ onPress, semMargem }: { onPress: () => void; semMargem?: boolean }) {
  const { idioma } = useI18n();
  const parado = useParado();
  const [tam, setTam] = useState({ w: 0, h: 0 });
  const pulso = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (parado) return;
    const l = Animated.loop(Animated.sequence([
      Animated.timing(pulso, { toValue: 1.06, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(pulso, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.delay(1600),
    ]));
    l.start();
    return () => l.stop();
  }, [parado, pulso]);

  const tx = TX[(idioma as keyof typeof TX) in TX ? (idioma as keyof typeof TX) : 'pt'];
  const agora = Date.now();
  if (agora > FIM_POS) return null;
  const dias = Math.ceil((INICIO_PRE - agora) / 86400000);
  const topo = dias > 0 ? tx.faltam(dias) : agora < INICIO_PRE + 86400000 ? tx.hoje : tx.folia;
  return (
    <Pressable
      onPress={onPress}
      onLayout={(e) => setTam({ w: Math.round(e.nativeEvent.layout.width), h: Math.round(e.nativeEvent.layout.height) })}
      style={({ pressed }) => [s.faixa, !semMargem && s.margem, pressed && { opacity: 0.85 }]}
      accessibilityRole="button"
      accessibilityLabel={`${topo}. ${tx.sub}. ${tx.ver}`}
    >
      <Confete largura={tam.w} altura={tam.h} parado={parado} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Animated.Text style={[s.topo, { transform: [{ scale: pulso }] }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.1}>{topo}</Animated.Text>
        <Text style={s.sub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} maxFontSizeMultiplier={1.1}>{tx.sub}</Text>
      </View>
      <View style={s.ver}>
        <Text style={s.verTxt} maxFontSizeMultiplier={1.1}>{tx.ver}</Text>
        <Feather name="arrow-right" size={13} color="#FFFFFF" />
      </View>
    </Pressable>
  );
}

/** Faixa + a janela "O que vem por aí" juntas (para usar onde não há estado por fora, ex.: carrossel da Trip). */
export function FaixaCarnavalComJanela({ semMargem, onToque }: { semMargem?: boolean; onToque?: () => void }) {
  const [aberta, setAberta] = useState(false);
  return (
    <>
      <FaixaCarnaval semMargem={semMargem} onPress={() => { onToque?.(); setAberta(true); }} />
      <CartaoCarnaval soJanela abertaFora={aberta} aoFechar={() => setAberta(false)} />
    </>
  );
}

const s = StyleSheet.create({
  faixa: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, paddingVertical: 9, paddingLeft: 14, paddingRight: 10, borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: '#7C3AED', backgroundColor: '#4A1385' },
  margem: { marginHorizontal: 16, marginTop: 14, marginBottom: 16 }, // 14/12: respiro entre a busca e o carrossel
  topo: { color: '#FFC94D', fontSize: 12, fontWeight: '800', letterSpacing: 0.3, alignSelf: 'flex-start' },
  sub: { color: '#E9DDFF', fontSize: 12.5, marginTop: 2 },
  ver: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', borderRadius: 16, paddingHorizontal: 9, minHeight: 32, backgroundColor: 'rgba(255,255,255,0.12)' },
  verTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});
