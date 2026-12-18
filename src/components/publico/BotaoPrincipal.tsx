// 03/12/2026 (Andrea: "manter uma única identidade como o check-in") — botão principal do público, no mesmo modelo
// do "Fazer check-in" (BotaoFixoRodape): fundo escuro com toque de rosa, contorno rosa, ícone numa bolinha rosa,
// título e, se quiser, uma linha do que acontece. Use este em vez de botão rosa chapado.
import { Feather } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';

type Props = {
  titulo: string;
  icone?: React.ComponentProps<typeof Feather>['name'];
  subtitulo?: string;
  onPress: () => void;
  carregando?: boolean;
  desabilitado?: boolean;
  rotulo?: string;
  style?: StyleProp<ViewStyle>;
  /** 18/12: letra menor (14 px), para ficar igual às linhas vizinhas do perfil do local */
  textoMenor?: boolean;
};

export default function BotaoPrincipal({ titulo, icone = 'arrow-right', subtitulo, onPress, carregando, desabilitado, rotulo, style, textoMenor }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={carregando || desabilitado}
      accessibilityRole="button"
      accessibilityLabel={rotulo || titulo}
      accessibilityState={{ busy: !!carregando, disabled: !!desabilitado }}
      style={({ pressed }) => [s.botao, (pressed || desabilitado) && { opacity: desabilitado ? 0.45 : 0.85 }, style]}
    >
      {carregando ? <ActivityIndicator color="#FFFFFF" style={{ flex: 1 }} /> : (
        <>
          <View style={s.bola}><Feather name={icone} size={17} color="#FFFFFF" /></View>
          <View style={{ flexShrink: 1 }}>
            <Text style={[s.titulo, textoMenor && s.tituloMenor]} numberOfLines={1}>{titulo}</Text>
            {!!subtitulo && <Text style={s.sub} numberOfLines={1}>{subtitulo}</Text>}
          </View>
        </>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  botao: { height: 48, borderRadius: 12, backgroundColor: '#E1306C2E', borderWidth: 1, borderColor: '#E1306C99', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12 },
  bola: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#E1306C', alignItems: 'center', justifyContent: 'center' },
  titulo: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  tituloMenor: { fontSize: 14, fontWeight: '700' },
  sub: { color: '#E8D9EE', fontSize: 12, fontWeight: '500', marginTop: 1 },
});
