// dez/2026 (B5) — moldura das telas novas do público: voltar, título grande e rolagem no fundo #0F0A1A.
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import TopoApp from '../TopoApp';
import { TituloTela } from '../CabecalhoTela';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COR, MARGEM } from './tema';

// 03/12/2026 (Andrea: "manter cabeçalho padrão em todos") — mesmo topo das outras telas (logo + voltar, TopoApp)
// e título discreto (TituloTela), como Segurança, Termômetro, Memórias e Serviços.
export function TelaPublica({ titulo, subtitulo, children }: { titulo: string; subtitulo?: string; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: COR.fundo }}>
      <TopoApp voltar />
      <ScrollView contentContainerStyle={{ paddingTop: 16, paddingHorizontal: MARGEM, paddingBottom: insets.bottom + 32 }} keyboardShouldPersistTaps="handled">
        <View style={{ marginBottom: 6 }}><TituloTela titulo={titulo} subtitulo={subtitulo} discreto semMargem /></View>
        {children}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  voltar: { width: 44, height: 44, borderRadius: 22, backgroundColor: COR.cartao, alignItems: 'center', justifyContent: 'center' },
  titulo: { color: COR.texto, fontSize: 30, lineHeight: 36, fontWeight: '800', marginTop: 14 },
  sub: { color: COR.detalhe, fontSize: 15, lineHeight: 21, marginTop: 6 },
});

export const estiloSecao = StyleSheet.create({
  titulo: { color: COR.detalhe, fontSize: 13, letterSpacing: 0.4, marginTop: 22, marginBottom: 7, marginHorizontal: 6 },
  bloco: { backgroundColor: COR.cartao, borderRadius: 16, overflow: 'hidden' },
});
