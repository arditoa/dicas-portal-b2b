// 09/12/2026 — banner ilustrado do Brasil 2027 (Andrea: "ameiii, faça tipo isso na Home e nos demais banners").
// Fundo = ilustração em SVG (lib/ilustracoes2027.ts: bola, mala, estrela, tenda, escudo, drink), texto à esquerda
// e, opcional, um letreiro passando embaixo (igual ao do cartão do Carnaval). Com "Reduzir movimento", o letreiro para.
import { Feather } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { useReduzirMovimento } from '../hooks/useReduzirMovimento';
import { svgBanner, type TemaBanner } from '../lib/ilustracoes2027';
import { BANNER } from '../constants/banner';

const ALT = BANNER.altura;

function Letreiro({ itens, cor }: { itens: string[]; cor: string }) {
  const parado = useReduzirMovimento();
  const [larg, setLarg] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (parado || larg <= 0) return;
    x.setValue(0);
    const l = Animated.loop(Animated.timing(x, { toValue: -larg, duration: larg * 28, easing: Easing.linear, useNativeDriver: true }));
    l.start();
    return () => l.stop();
  }, [parado, larg, x]);
  const linha = (medir: boolean) => (
    <View style={s.linha} onLayout={medir ? (e) => setLarg(Math.round(e.nativeEvent.layout.width)) : undefined}>
      {itens.map((t, i) => (
        <View key={i} style={s.item}>
          <Text style={s.itemTxt}>{t}</Text>
          <Text style={s.sep}>✦</Text>
        </View>
      ))}
    </View>
  );
  return (
    <View style={[s.letreiro, { backgroundColor: cor }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={{ flexDirection: 'row', transform: [{ translateX: x }] }}>
        {linha(true)}
        {!parado && linha(false)}
      </Animated.View>
    </View>
  );
}

export default function BannerIlustrado2027({ tema, tag, titulo, sub, cta, selo, letreiro, corLetreiro = '#FACC15', onPress }: {
  tema: TemaBanner; tag: string; titulo: string; sub?: string; cta?: string; selo?: string;
  letreiro?: string[]; corLetreiro?: string; onPress?: () => void;
}) {
  const xml = useMemo(() => svgBanner(tema), [tema]);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.card, pressed && { opacity: 0.93 }]} accessibilityRole="button" accessibilityLabel={`${tag}. ${titulo}${sub ? `. ${sub}` : ''}`}>
      <View style={{ height: ALT }}>
        <SvgXml xml={xml} width="100%" height={ALT} style={StyleSheet.absoluteFill} />
        {!!selo && <View style={s.selo}><Feather name="eye" size={9} color="#1A1036" /><Text style={s.seloTxt}>{selo}</Text></View>}
        <View style={s.texto}>
          <View style={s.tag}><Text style={s.tagTxt} numberOfLines={1}>{tag}</Text></View>
          <Text style={s.tit} numberOfLines={2}>{titulo}</Text>
          {!!sub && <Text style={s.sub} numberOfLines={1}>{sub}</Text>}
          {!!cta && <View style={s.cta}><Text style={s.ctaTxt}>{cta}</Text><Feather name="arrow-right" size={12} color="#1A1036" /></View>}
        </View>
      </View>
      {!!letreiro?.length && <Letreiro itens={letreiro} cor={corLetreiro} />}
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: 18, overflow: 'hidden', backgroundColor: '#9333EA' },
  texto: { position: 'absolute', left: 14, top: 26, bottom: 10, width: '56%', justifyContent: 'center' },
  selo: { position: 'absolute', right: 8, bottom: 8, flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#FDE68A', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2 },
  seloTxt: { color: '#1A1036', fontSize: 8.5, fontWeight: '900', letterSpacing: 0.5 },
  tag: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.22)', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  tagTxt: { color: '#FFFFFF', fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  tit: { color: '#FFFFFF', fontSize: 17, fontWeight: '900', lineHeight: 20, marginTop: 5, textShadowColor: 'rgba(0,0,0,0.25)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  sub: { color: '#FFF1F8', fontSize: 12, fontWeight: '700', marginTop: 2 },
  cta: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6, backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 11, minHeight: 26 },
  ctaTxt: { color: '#1A1036', fontSize: 11, fontWeight: '900', letterSpacing: 0.4 },
  letreiro: { height: 28, overflow: 'hidden', justifyContent: 'center' },
  linha: { flexDirection: 'row', alignItems: 'center', paddingLeft: 12 },
  item: { flexDirection: 'row', alignItems: 'center' },
  itemTxt: { fontSize: 11, fontWeight: '800', color: '#1A1020', letterSpacing: 1 },
  sep: { fontSize: 10, color: '#D0177A', marginHorizontal: 12 },
});
