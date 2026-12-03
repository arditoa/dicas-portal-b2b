// 03/12/2026 (Andrea: "adorei a estrela com degradê… aplicar em cada ícone") — bolinha das categorias da Home com
// degradê diagonal na cor da categoria (mais clara em cima à esquerda, mais escura embaixo à direita), no mesmo
// espírito do selo de Membros Fundadores. Cada categoria mantém a sua cor, então a grade continua fácil de ler.
import React from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

function misturar(hex: string, alvo: number, t: number) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (alvo - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export default function BolinhaDegrade({ cor, tamanho = 50, children }: { cor: string; tamanho?: number; children?: React.ReactNode }) {
  const id = `g${cor.replace('#', '')}`;
  return (
    <View style={{ width: tamanho, height: tamanho, borderRadius: tamanho / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={tamanho} height={tamanho} style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={misturar(cor, 255, 0.28)} />
            <Stop offset="0.55" stopColor={cor} />
            <Stop offset="1" stopColor={misturar(cor, 0, 0.32)} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width={tamanho} height={tamanho} fill={`url(#${id})`} />
      </Svg>
      {children}
    </View>
  );
}
