// 09/12/2026 — banner ilustrado "Brasil 2027 · futebol feminino" (primeiro do carrossel do módulo).
// Tudo desenhado em SVG: bola, bandeirinhas de festa, confete, torcida e um morrinho de gramado. Sem marcas da FIFA.
// Mesma altura dos banners do carrossel (128) e mesmo raio.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';
import { diasAte, T, tx, txv } from '../lib/brasil2027';
import { useI18n } from '../lib/i18n';
import { BANNER } from '../constants/banner';

const ALT = BANNER.altura;
const L = 343;

// Pentágono centrado em (cx, cy) com raio r, rotação em graus
function pent(cx: number, cy: number, r: number, rot = -90) {
  return Array.from({ length: 5 }, (_, i) => {
    const a = ((rot + i * 72) * Math.PI) / 180;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
}

function Bola({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  // gomos de fora: pentágonos menores na borda, recortados pelo círculo (aproximação simpática)
  const fora = Array.from({ length: 5 }, (_, i) => {
    const a = ((-90 + 36 + i * 72) * Math.PI) / 180;
    return pent(cx + r * 0.92 * Math.cos(a), cy + r * 0.92 * Math.sin(a), r * 0.3, -90 + 36 + i * 72 + 180);
  });
  return (
    <G>
      <Defs><ClipPath id="b27t-bola"><Circle cx={cx} cy={cy} r={r} /></ClipPath></Defs>
      <Circle cx={cx + 3} cy={cy + 4} r={r} fill="#000000" opacity={0.18} />
      <Circle cx={cx} cy={cy} r={r} fill="#FFFFFF" />
      <G clipPath="url(#b27t-bola)">
        <Polygon points={pent(cx, cy, r * 0.36)} fill="#1A1036" />
        {fora.map((p, i) => <Polygon key={i} points={p} fill="#1A1036" />)}
      {Array.from({ length: 5 }, (_, i) => {
        const a = ((-90 + i * 72) * Math.PI) / 180;
        return <Path key={`l${i}`} d={`M${cx + r * 0.36 * Math.cos(a)} ${cy + r * 0.36 * Math.sin(a)} L${cx + r * 0.7 * Math.cos(a)} ${cy + r * 0.7 * Math.sin(a)}`} stroke="#1A1036" strokeWidth={2} />;
      })}
      </G>
      <Circle cx={cx} cy={cy} r={r} fill="none" stroke="#1A1036" strokeWidth={2.5} />
      <Path d={`M${cx - r * 0.55} ${cy - r * 0.5} q ${r * 0.2} ${-r * 0.25} ${r * 0.5} ${-r * 0.3}`} stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" opacity={0.9} fill="none" />
    </G>
  );
}

const BANDEIRAS = ['#FACC15', '#22C55E', '#3B82F6', '#F472B6', '#FFFFFF', '#FACC15', '#22C55E', '#3B82F6', '#F472B6', '#FFFFFF', '#FACC15', '#22C55E'];
const CONFETE: [number, number, string, number][] = [
  [150, 30, '#FACC15', 20], [178, 52, '#FFFFFF', -30], [205, 24, '#22C55E', 45], [232, 60, '#60A5FA', 10], [318, 22, '#FFFFFF', -20],
  [262, 18, '#F9A8D4', 60], [300, 70, '#FACC15', 30], [140, 70, '#F9A8D4', -40], [330, 50, '#22C55E', 15], [190, 88, '#FFFFFF', 70],
];

export default function BannerTorcida2027({ onPress }: { onPress?: () => void }) {
  const { idioma } = useI18n();
  const dias = diasAte('2027-06-24');
  // Bandeirinhas penduradas num cordão curvo no topo
  const cordao = (x: number) => 10 + 0.0009 * (x - L / 2) ** 2 * -1 + 22; // leve barriga para baixo
  const passo = L / BANDEIRAS.length;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.card, pressed && { opacity: 0.92 }]} accessibilityRole="button" accessibilityLabel={`${tx(T.bnTorcidaTit, idioma)}. ${txv(T.faltam, idioma, { n: dias })}`}>
      <Svg width="100%" height={ALT} viewBox={`0 0 ${L} ${ALT}`} preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="b27t-fundo" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#DB2777" />
            <Stop offset="0.55" stopColor="#9333EA" />
            <Stop offset="1" stopColor="#4C1D95" />
          </LinearGradient>
          <LinearGradient id="b27t-grama" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#34D399" />
            <Stop offset="1" stopColor="#059669" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width={L} height={ALT} fill="url(#b27t-fundo)" />
        {/* brilho suave */}
        <Circle cx={280} cy={40} r={70} fill="#FFFFFF" opacity={0.08} />
        {/* gramado com linha do meio-campo */}
        <Path d={`M150 ${ALT} Q 250 ${ALT - 46} ${L + 10} ${ALT - 30} L ${L + 10} ${ALT} Z`} fill="url(#b27t-grama)" />
        <Path d={`M190 ${ALT} Q 262 ${ALT - 34} ${L + 10} ${ALT - 22}`} stroke="#FFFFFF" strokeWidth={2} opacity={0.6} fill="none" />
        {/* torcida: cabecinhas e bracinhos para cima */}
        {Array.from({ length: 9 }, (_, i) => {
          const x = 8 + i * 17;
          const y = ALT + 2 - (i % 2) * 4;
          const cores = ['#2E1065', '#3B0764', '#4C1D95'];
          return (
            <G key={i}>
              <Path d={`M${x - 8} ${ALT + 2} Q ${x} ${y - 12} ${x + 8} ${ALT + 2} Z`} fill={cores[i % 3]} />
              <Circle cx={x} cy={y - 14} r={5} fill={cores[i % 3]} />
              {i % 3 !== 1 && <Path d={`M${x - 4} ${y - 5} L ${x - 8} ${y - 19} M${x + 4} ${y - 5} L ${x + 8} ${y - 19}`} stroke={cores[i % 3]} strokeWidth={3} strokeLinecap="round" />}
            </G>
          );
        })}
        {/* confete */}
        {CONFETE.map(([x, y, c, r], i) => <Rect key={i} x={x} y={y} width={6} height={3} rx={1} fill={c} transform={`rotate(${r} ${x} ${y})`} opacity={0.95} />)}
        {/* cordão e bandeirinhas */}
        <Path d={`M0 ${cordao(0)} Q ${L / 2} ${cordao(L / 2) + 4} ${L} ${cordao(L)}`} stroke="#FFFFFF" strokeWidth={1.2} opacity={0.7} fill="none" />
        {BANDEIRAS.map((c, i) => {
          const x = i * passo + passo / 2;
          const t = x / L;
          const y = (1 - t) * (1 - t) * cordao(0) + 2 * (1 - t) * t * (cordao(L / 2) + 4) + t * t * cordao(L);
          return <Polygon key={i} points={`${x - 8},${y} ${x + 8},${y} ${x},${y + 15}`} fill={c} opacity={0.95} />;
        })}
        {/* bola no gramado */}
        <Bola cx={292} cy={82} r={26} />
        {/* coraçõezinhos */}
        <Path d="M248 92 c -3 -5 -10 -2 -8 3 l 8 7 l 8 -7 c 2 -5 -5 -8 -8 -3 z" fill="#F9A8D4" />
        <Path d="M326 100 c -2 -3 -7 -1 -5 2 l 5 5 l 5 -5 c 2 -3 -3 -5 -5 -2 z" fill="#FFFFFF" opacity={0.9} />
      </Svg>

      <View style={s.texto}>
        <View style={s.tag}><Text style={s.tagTxt}>{tx(T.bnTorcidaTag, idioma)}</Text></View>
        <Text style={s.tit} numberOfLines={2}>{tx(T.bnTorcidaTit, idioma)}</Text>
        {dias > 0 && <Text style={s.sub}>{txv(T.bnTorcidaSub, idioma, { n: dias })}</Text>}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { height: ALT, borderRadius: BANNER.raio, overflow: 'hidden', backgroundColor: '#9333EA' },
  texto: { position: 'absolute', left: 14, top: 28, width: '54%' },
  tag: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.22)', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  tagTxt: { color: '#FFFFFF', fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  tit: { color: '#FFFFFF', fontSize: 17, fontWeight: '900', lineHeight: 20, marginTop: 6, textShadowColor: 'rgba(0,0,0,0.25)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  sub: { color: '#FDE7F3', fontSize: 12, fontWeight: '700', marginTop: 3 },
});
