// Botão fixo no pé da tela (público): botão rosa com texto escuro, sobre um degradê que some no fundo,
// respeitando a área segura. Botões quadrados opcionais ao lado (BotaoQuadrado).
// A tela precisa de espaço no fim da rolagem: use ALTURA_BOTAO_FIXO + insets.bottom.
import { Feather } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { COR, RAIO } from './tema';

export const ALTURA_BOTAO_FIXO = 58 + 12 + 14;

type Props = {
  titulo: string;
  icone?: React.ComponentProps<typeof Feather>['name'];
  onPress: () => void;
  carregando?: boolean;
  rotulo?: string;
  /** 02/12/2026 — segunda linha curta dentro do botão (o que acontece ao tocar). */
  subtitulo?: string;
  /** BotaoQuadrado(s) ao lado do botão principal. */
  children?: React.ReactNode;
};

export function BotaoFixoRodape({ titulo, icone, onPress, carregando, rotulo, subtitulo, children }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.faixa, { paddingBottom: Math.max(insets.bottom, 12) + 6 }]} pointerEvents="box-none">
      <Pressable
        onPress={onPress}
        disabled={carregando}
        accessibilityRole="button"
        accessibilityLabel={rotulo || titulo}
        accessibilityState={{ busy: !!carregando }}
        style={({ pressed }) => [s.principal, pressed && { opacity: 0.85 }]}
      >
        {carregando ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <>
            {!!icone && <View style={s.iconeBola}><Feather name={icone} size={17} color="#FFFFFF" /></View>}
            <View style={{ flexShrink: 1 }}>
              <Text style={s.principalTxt} numberOfLines={1}>{titulo}</Text>
              {!!subtitulo && <Text style={s.principalSub} numberOfLines={1}>{subtitulo}</Text>}
            </View>
          </>
        )}
      </Pressable>
      {children}
    </View>
  );
}

export function BotaoQuadrado({ icone, rotulo, curto, onPress }: { icone: React.ComponentProps<typeof Feather>['name']; rotulo: string; curto?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={rotulo} style={({ pressed }) => [s.quadrado, pressed && { opacity: 0.7 }]}>
      <Feather name={icone} size={20} color={COR.texto} />
      <Text style={s.quadradoTxt} numberOfLines={1}>{curto || rotulo.split(' ')[0]}</Text>
    </Pressable>
  );
}

// 02/12/2026 — barra fixa sólida (como os apps de entrega): fundo do app com linha fina em cima; botão rosa com
// ícone num círculo branco, título + uma linha do que acontece; botões laterais com ícone e nome curto.
const s = StyleSheet.create({
  faixa: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12, backgroundColor: 'rgba(15,10,26,0.97)', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.12)' },
  // 02/12/2026 — mesmo estilo das caixas "Hoje na cidade" da Home: fundo escuro com um toque de rosa,
  // contorno rosa e o ícone numa bolinha rosa cheia (antes, botão rosa chapado com sombra, pesado demais).
  principal: {
    flex: 1, height: 58, borderRadius: 18, backgroundColor: '#E1306C2E', borderWidth: 1, borderColor: '#E1306C99',
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12,
  },
  iconeBola: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#E1306C', alignItems: 'center', justifyContent: 'center' },
  principalTxt: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  principalSub: { color: '#E8D9EE', fontSize: 12, fontWeight: '500', marginTop: 1 },
  quadrado: { width: 64, height: 58, borderRadius: 18, backgroundColor: COR.cartao, alignItems: 'center', justifyContent: 'center', gap: 3, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.12)' },
  quadradoTxt: { color: COR.texto, fontSize: 11, fontWeight: '600' },
});
