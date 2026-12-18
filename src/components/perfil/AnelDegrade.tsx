// 18/12/2026 — anel em degradê rosa → roxo em volta do logo do perfil do local (logo de 88 px).
import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { CORES_PERFIL as C } from './cores';

export default function AnelDegrade({ tamanho = 88, espessura = 3, children }: { tamanho?: number; espessura?: number; children: React.ReactNode }) {
  const fora = tamanho + (espessura + 3) * 2;
  const r = fora / 2 - espessura / 2;
  return (
    <View style={{ width: fora, height: fora, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={fora} height={fora} style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id="anelPerfil" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={C.rosa} />
            <Stop offset="1" stopColor={C.roxo} />
          </LinearGradient>
        </Defs>
        <Circle cx={fora / 2} cy={fora / 2} r={r} stroke="url(#anelPerfil)" strokeWidth={espessura} fill="none" />
      </Svg>
      <View style={{ width: tamanho, height: tamanho, borderRadius: tamanho / 2, overflow: 'hidden', backgroundColor: '#2E2545', alignItems: 'center', justifyContent: 'center' }}>
        {children}
      </View>
    </View>
  );
}
