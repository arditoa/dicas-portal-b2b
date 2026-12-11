// 11/12/2026 — PADRÃO ÚNICO DE BOTÕES do app (Andrea: "definir um padrão de botão profissional de UX para todo app").
//
// Regras (documentadas em claude/padrao-de-botoes-app-11-12.md):
//  • 3 tamanhos: grande 48 (ação principal da tela), médio 44 (secundária / dentro de cartão), pequeno 36 (compacta, só em listas/chips de ação).
//  • Raio único 14 (pílula 999 fica só para chips/filtros, nunca para botão de ação).
//  • 4 variantes: primario (rosa cheio), secundario (contorno), terciario (texto/link), perigo (vermelho cheio).
//  • Texto: sem caixa-alta, peso 600; 15 (grande) / 14 (médio) / 13 (pequeno).
//  • Contraste: texto branco sobre rosa ≥ 4,5:1 (WCAG AA) → rosa de ação #D6246E (a marca #FF4FA3 fica para detalhes, ícones e destaques).
//  • Estados: pressionado (escurece + leve redução), desabilitado (45% + accessibilityState), carregando (spinner, mesma largura, não aceita toque).
//  • Área de toque mínima 44 (terciário e pequeno ganham hitSlop).
//  • Um só botão primário por tela/passo.
import { Feather } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';

export const BOTAO = {
  // 11/12/2026 — visual TONAL (mesma identidade do botão de check-in): fundo rosa translúcido + contorno rosa + texto branco.
  // Mais calmo e profissional que o rosa chapado, e vale em qualquer fundo escuro. Texto branco sobre o fundo escuro = contraste alto.
  fundo: 'rgba(225,48,108,0.20)',
  fundoPressionado: 'rgba(225,48,108,0.34)',
  borda: 'rgba(225,48,108,0.65)',
  perigoFundo: 'rgba(239,68,68,0.18)',
  perigoFundoPressionado: 'rgba(239,68,68,0.32)',
  perigoBorda: 'rgba(239,68,68,0.60)',
  acao: '#C2185B',        // rosa cheio (só onde não dá para usar o tonal); branco 5,9:1
  contorno: 'rgba(255,255,255,0.22)',
  contornoRosa: 'rgba(255,79,163,0.55)',
  texto: '#FFFFFF',
  textoRosa: '#FF4FA3',   // texto rosa sobre fundo escuro #0F0A1A = 6,6:1
  raio: 12,
  altura: { grande: 48, medio: 44, pequeno: 36 },
  fonte: { grande: 15, medio: 14, pequeno: 13 },
} as const;

export type BotaoVariante = 'primario' | 'secundario' | 'terciario' | 'perigo';
export type BotaoTamanho = 'grande' | 'medio' | 'pequeno';

type Props = {
  titulo: string;
  onPress: () => void;
  variante?: BotaoVariante;
  tamanho?: BotaoTamanho;
  icone?: React.ComponentProps<typeof Feather>['name'];
  iconeDireita?: boolean;
  carregando?: boolean;
  desabilitado?: boolean;
  /** true (padrão) = ocupa a largura toda; false = largura do conteúdo, alinhada pelo contêiner (alignItems do pai) */
  larguraTotal?: boolean;
  estilo?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
};

export default function Botao({
  titulo, onPress, variante = 'primario', tamanho = 'grande', icone, iconeDireita,
  carregando = false, desabilitado = false, larguraTotal = true, estilo, accessibilityLabel, testID,
}: Props) {
  const bloqueado = desabilitado || carregando;
  const altura = BOTAO.altura[tamanho];
  const fonte = BOTAO.fonte[tamanho];
  const terciario = variante === 'terciario';

  const corTexto =
    variante === 'primario' || variante === 'perigo' ? BOTAO.texto
    : variante === 'secundario' ? BOTAO.texto
    : BOTAO.textoRosa;

  return (
    <Pressable
      testID={testID}
      onPress={bloqueado ? undefined : onPress}
      disabled={bloqueado}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? titulo}
      accessibilityState={{ disabled: bloqueado, busy: carregando }}
      hitSlop={terciario || tamanho === 'pequeno' ? { top: 6, bottom: 6, left: 8, right: 8 } : undefined}
      style={({ pressed }) => [
        s.base,
        { minHeight: terciario ? 44 : altura, alignSelf: larguraTotal ? 'stretch' : 'auto' },
        variante === 'primario' && { backgroundColor: pressed ? BOTAO.fundoPressionado : BOTAO.fundo, borderWidth: 1, borderColor: BOTAO.borda },
        variante === 'perigo' && { backgroundColor: pressed ? BOTAO.perigoFundoPressionado : BOTAO.perigoFundo, borderWidth: 1, borderColor: BOTAO.perigoBorda },
        variante === 'secundario' && { borderWidth: 1.5, borderColor: pressed ? BOTAO.contornoRosa : BOTAO.contorno, backgroundColor: pressed ? 'rgba(255,255,255,0.06)' : 'transparent' },
        terciario && { paddingHorizontal: 8, opacity: pressed ? 0.6 : 1 },
        pressed && !terciario && { transform: [{ scale: 0.985 }] },
        bloqueado && !carregando && { opacity: 0.45 },
        estilo,
      ]}
    >
      <View style={[s.linha, iconeDireita && { flexDirection: 'row-reverse' }]}>
        {carregando ? (
          <ActivityIndicator color={corTexto} />
        ) : (
          <>
            {icone ? <Feather name={icone} size={fonte + 3} color={corTexto} /> : null}
            <Text
              style={[s.texto, { fontSize: fonte, color: corTexto }, terciario && { textDecorationLine: 'underline', textDecorationColor: 'rgba(255,79,163,0.5)' }]}
              numberOfLines={1}
            >
              {titulo}
            </Text>
          </>
        )}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  base: { borderRadius: BOTAO.raio, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  linha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  texto: { fontWeight: '600', letterSpacing: 0.1 },
});
