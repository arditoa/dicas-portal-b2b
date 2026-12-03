// Cartão de resumo (topo do Início): legenda 13, número grande 34 bold + texto 15, e uma linha de status embaixo.
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MEDIDA, TIPO, useTemaParceiro } from './tema';

type Tom = 'ok' | 'alerta' | 'neutro';
type Props = {
  legenda: string;
  numero: string | number;
  texto?: string;
  status?: { texto: string; tom?: Tom };
  onPress?: () => void;
};

const ICONE: Record<Tom, React.ComponentProps<typeof Ionicons>['name']> = {
  ok: 'checkmark-circle',
  alerta: 'alert-circle',
  neutro: 'information-circle',
};

export function CartaoResumo({ legenda, numero, texto, status, onPress }: Props) {
  const c = useTemaParceiro();
  const tom = status?.tom ?? 'neutro';
  const corStatus = tom === 'ok' ? c.verde : tom === 'alerta' ? c.rosa : c.secundario;
  const rotulo = [legenda, `${numero}${texto ? ' ' + texto : ''}`, status?.texto].filter(Boolean).join('. ');

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'summary'}
      accessibilityLabel={rotulo}
      style={({ pressed }) => [st.cartao, { backgroundColor: pressed ? c.tocando : c.bloco }]}
    >
      <Text style={[TIPO.legenda, st.legenda, { color: c.secundario }]}>{legenda}</Text>
      <View style={st.linhaNumero}>
        <Text style={[TIPO.numero, { color: c.texto }]}>{numero}</Text>
        {!!texto && <Text style={[TIPO.detalhe, st.texto, { color: c.secundario }]}>{texto}</Text>}
      </View>
      {!!status && (
        <View style={[st.status, { borderTopColor: c.separador }]}>
          <Ionicons name={ICONE[tom]} size={18} color={corStatus} />
          <Text style={[TIPO.detalhe, { color: c.texto, flex: 1 }]}>{status.texto}</Text>
        </View>
      )}
    </Pressable>
  );
}

const st = StyleSheet.create({
  cartao: { borderRadius: MEDIDA.canto, paddingHorizontal: MEDIDA.margem, paddingTop: 14, paddingBottom: 12 },
  legenda: { fontWeight: '500' },
  linhaNumero: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 2, flexWrap: 'wrap' },
  texto: { flexShrink: 1 },
  status: {
    flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
