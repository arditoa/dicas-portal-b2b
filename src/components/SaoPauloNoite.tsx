// 12/12/2026 — Fundo "São Paulo à noite" do topo da Home (ilustração vetorial própria: Altino Arantes, Edifício Itália, Copan,
// Ponte Estaiada e MASP, com janelas acesas). Fica atrás da saudação/busca; escurece à esquerda (onde está o texto) e some
// num degradê escuro embaixo. Sem imagem e sem biblioteca nova (react-native-svg). Janelas geradas com semente fixa (sempre iguais).
import React, { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

const FUNDO = '#0C0A12';
const BASE = 300; // linha do chão antes do deslocamento (-80)

function semente(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Janela = { x: number; y: number; c: string; o: number };

function montar() {
  const rnd = semente(7);
  const janelas: Janela[] = [];
  const luz = ['#FFD166', '#FFD166', '#FF8AC4', '#FFF1C9'];
  const prediosJanela = (x: number, w: number, h: number, prob = 0.34, passoX = 7, passoY = 9, topo = 4) => {
    const cols = Math.floor(w / passoX), rows = Math.floor(h / passoY);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (rnd() < prob) janelas.push({ x: x + 3 + c * passoX, y: BASE + 30 - h + topo + r * passoY, c: luz[Math.floor(rnd() * luz.length)], o: 0.5 + rnd() * 0.45 });
    }
  };
  const estrelas = Array.from({ length: 38 }, () => ({ x: 8 + rnd() * 374, y: 20 + rnd() * 120, r: [0.6, 0.8, 1.1][Math.floor(rnd() * 3)], o: 0.35 + rnd() * 0.55 }));
  const longe = [[0, 40, 70], [38, 30, 95], [66, 36, 60], [100, 26, 110], [124, 34, 80], [156, 28, 120], [182, 40, 70], [220, 30, 100], [248, 36, 64], [282, 28, 114], [308, 40, 84], [346, 30, 100], [374, 30, 70]];
  const perto = [[-4, 44, 120], [40, 34, 160], [112, 34, 130], [290, 30, 150], [322, 40, 110], [364, 34, 170]];
  perto.forEach(([x, w, h]) => prediosJanela(x, w, h));
  // torres com janelas próprias (Altino Arantes, Copan, Edifício Itália)
  prediosJanela(82, 24, 185, 0.4, 8, 10, 5);
  prediosJanela(250, 36, 195, 0.4, 7, 10, 5);
  const copan: Janela[] = [];
  for (let r = 0; r < 11; r++) for (let c = 0; c < 10; c++) if (rnd() < 0.38) copan.push({ x: 154 + c * 8.4, y: BASE + 30 - 100 + r * 10, c: '#FFB86B', o: 0.8 });
  const cabos: string[] = [];
  for (let i = 0; i < 9; i++) { cabos.push(`M282 ${200 + i * 6} L${225 - i * 10} 300`); cabos.push(`M282 ${200 + i * 6} L${338 + i * 6} 300`); }
  return { janelas: [...janelas, ...copan], estrelas, longe, perto, cabos: cabos.join(' ') };
}

export default function SaoPauloNoite() {
  const d = useMemo(montar, []);
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 390 300" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id="spCeu" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#140826" />
          <Stop offset="0.55" stopColor="#3A1170" />
          <Stop offset="0.85" stopColor="#A8307F" />
          <Stop offset="1" stopColor="#F2468F" stopOpacity={0.8} />
        </LinearGradient>
        <LinearGradient id="spVeu" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={FUNDO} stopOpacity={0} />
          <Stop offset="0.65" stopColor={FUNDO} stopOpacity={0.85} />
          <Stop offset="1" stopColor={FUNDO} stopOpacity={1} />
        </LinearGradient>
        <LinearGradient id="spTopo" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={FUNDO} stopOpacity={0.55} />
          <Stop offset="1" stopColor={FUNDO} stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id="spEsq" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={FUNDO} stopOpacity={0.8} />
          <Stop offset="0.55" stopColor={FUNDO} stopOpacity={0.28} />
          <Stop offset="1" stopColor={FUNDO} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="390" height="300" fill="url(#spCeu)" />
      {d.estrelas.map((e, i) => <Circle key={`e${i}`} cx={e.x} cy={e.y} r={e.r} fill="#FFFFFF" opacity={e.o} />)}
      <Circle cx="320" cy="64" r="15" fill="#FFF1C9" opacity={0.95} />
      <Circle cx="326" cy="60" r="13" fill="#2A1060" />
      <G transform="translate(0,-80)">
        {d.longe.map(([x, w, h], i) => <Rect key={`l${i}`} x={x} y={BASE - h} width={w} height={h + 40} fill="#2B0F52" opacity={0.9} />)}
        {/* Ponte Estaiada */}
        <Path d="M262 300 L282 196 M302 300 L282 196 M270 300 L282 196" stroke="#7E3FD0" strokeWidth={3} fill="none" opacity={0.95} />
        <Path d={d.cabos} stroke="#F6B6D8" strokeWidth={0.8} opacity={0.8} fill="none" />
        <Rect x="212" y="298" width="190" height="4" fill="#4B1C8C" />
        {d.perto.map(([x, w, h], i) => <Rect key={`p${i}`} x={x} y={BASE + 30 - h} width={w} height={h + 20} fill="#1B0A36" />)}
        {/* Altino Arantes */}
        <Rect x="82" y={BASE + 30 - 190} width="26" height="210" fill="#1B0A36" />
        <Rect x="87" y={BASE + 30 - 205} width="16" height="16" fill="#1B0A36" />
        <Rect x="92" y={BASE + 30 - 216} width="6" height="12" fill="#1B0A36" />
        {/* Copan (a onda) */}
        <Path d={`M150 ${BASE + 30 - 110} q22 -10 44 0 t44 0 v130 h-88 z`} fill="#1F0C3E" />
        {/* Edifício Itália */}
        <Rect x="246" y={BASE + 30 - 200} width="40" height="220" fill="#1B0A36" />
        <Rect x="242" y={BASE + 30 - 206} width="48" height="7" fill="#2A1050" />
        {d.janelas.map((j, i) => <Rect key={`j${i}`} x={j.x} y={j.y} width="3" height="4" fill={j.c} opacity={j.o} />)}
        {/* MASP */}
        <Rect x="196" y={BASE + 8} width="70" height="14" fill="#E63A56" />
        <Rect x="204" y={BASE + 22} width="2.5" height="26" fill="#E63A56" />
        <Rect x="256" y={BASE + 22} width="2.5" height="26" fill="#E63A56" />
        <Rect x="0" y={BASE + 30} width="390" height="40" fill="#1A0B2E" />
        <Path d={`M0 ${BASE + 40} H390`} stroke="#FFD166" strokeWidth={1.2} opacity={0.5} />
        <Path d={`M0 ${BASE + 50} H390`} stroke="#FF4FA3" strokeWidth={1.2} opacity={0.45} />
      </G>
      <Rect x="0" y="100" width="390" height="170" fill="url(#spEsq)" />
      <Rect x="0" y="120" width="390" height="180" fill="url(#spVeu)" />
      <Rect x="0" y="0" width="390" height="90" fill="url(#spTopo)" />
    </Svg>
  );
}
