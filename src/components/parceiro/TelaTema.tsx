// Moldura das telas redesenhadas do Modo parceiro (estilo Apple): fundo do tema, margens de 16, puxar para
// atualizar e espaço no fim para a barra de abas flutuante. Substitui o TelaParceiro tela a tela.
import React from 'react';
import { RefreshControl, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MEDIDA, useEspacoDaBarra, useTemaParceiro } from './tema';

type Props = {
  children: React.ReactNode;
  atualizando?: boolean;
  aoAtualizar?: () => void;
};

export function TelaTema({ children, atualizando, aoAtualizar }: Props) {
  const c = useTemaParceiro();
  const insets = useSafeAreaInsets();
  const espacoBarra = useEspacoDaBarra();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.fundo }}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: MEDIDA.margem, paddingBottom: espacoBarra + 24 }}
      refreshControl={aoAtualizar ? <RefreshControl refreshing={!!atualizando} onRefresh={aoAtualizar} tintColor={c.rosa} colors={[c.rosa]} /> : undefined}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    >
      {children}
    </ScrollView>
  );
}
