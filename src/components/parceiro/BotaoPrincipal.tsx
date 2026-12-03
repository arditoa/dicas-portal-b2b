// Botão principal do Modo parceiro: altura 56, cantos 14, fundo rosa, texto branco 17 semibold, ícone opcional.
import { Feather } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { MEDIDA, TIPO, useTemaParceiro } from './tema';

type Props = {
  titulo: string;
  onPress: () => void;
  icone?: React.ComponentProps<typeof Feather>['name'];
  desabilitado?: boolean;
  carregando?: boolean;
};

export function BotaoPrincipal({ titulo, onPress, icone, desabilitado, carregando }: Props) {
  const c = useTemaParceiro();
  const parado = desabilitado || carregando;
  return (
    <Pressable
      onPress={onPress}
      disabled={parado}
      accessibilityRole="button"
      accessibilityLabel={titulo}
      accessibilityState={{ disabled: !!desabilitado, busy: !!carregando }}
      style={({ pressed }) => [
        st.botao,
        { backgroundColor: c.rosa, opacity: desabilitado ? 0.4 : pressed ? 0.8 : 1 },
      ]}
    >
      {carregando ? (
        <ActivityIndicator color="#FFFFFF" />
      ) : (
        <>
          {!!icone && <Feather name={icone} size={19} color="#FFFFFF" />}
          <Text style={[TIPO.textoForte, st.texto]} numberOfLines={1}>{titulo}</Text>
        </>
      )}
    </Pressable>
  );
}

const st = StyleSheet.create({
  botao: {
    height: 56, borderRadius: MEDIDA.canto, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingHorizontal: 20,
  },
  texto: { color: '#FFFFFF' },
});
