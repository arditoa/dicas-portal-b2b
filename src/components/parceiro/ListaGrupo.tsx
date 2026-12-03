// Lista agrupada (estilo Ajustes do iPhone): título opcional em maiúsculas, bloco com cantos 14 e explicação
// opcional embaixo. Coloque <LinhaLista> dentro: o grupo tira sozinho o separador do último item.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinhaLista } from './LinhaLista';
import { MEDIDA, TIPO, useTemaParceiro } from './tema';

type Props = {
  titulo?: string;
  /** Algo na mesma linha do título, à direita (ex.: número em rosa). */
  direita?: React.ReactNode;
  explicacao?: string;
  children: React.ReactNode;
};

export function ListaGrupo({ titulo, direita, explicacao, children }: Props) {
  const c = useTemaParceiro();
  const itens = React.Children.toArray(children).filter(React.isValidElement);
  return (
    <View style={st.grupo}>
      {(!!titulo || !!direita) && (
        <View style={st.tituloLinha}>
          <Text style={[TIPO.legenda, { color: c.secundario, flexShrink: 1 }]} accessibilityRole="header">
            {(titulo || '').toUpperCase()}
          </Text>
          {direita}
        </View>
      )}
      <View style={[st.bloco, { backgroundColor: c.bloco }]}>
        {itens.map((filho, i) => {
          const el = filho as React.ReactElement<{ ultimo?: boolean }>;
          if (el.type === LinhaLista && el.props.ultimo === undefined) {
            return React.cloneElement(el, { ultimo: i === itens.length - 1 });
          }
          return el;
        })}
      </View>
      {!!explicacao && <Text style={[TIPO.legenda, st.explicacao, { color: c.secundario }]}>{explicacao}</Text>}
    </View>
  );
}

const st = StyleSheet.create({
  grupo: { marginTop: 22 },
  tituloLinha: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 7, marginHorizontal: MEDIDA.margem },
  bloco: { borderRadius: MEDIDA.canto, overflow: 'hidden' },
  explicacao: { marginTop: 7, marginHorizontal: MEDIDA.margem },
});
