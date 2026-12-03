// Bloco de lista do público (#1C1530, cantos 16, separador #2E2545) com rodapé opcional.
// Coloque <LinhaLista> dentro: o grupo tira sozinho o separador da última linha.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinhaLista } from './LinhaLista';
import { COR, RAIO } from './tema';

export function GrupoLista({ children, rodape }: { children: React.ReactNode; rodape?: string }) {
  const itens = React.Children.toArray(children).filter(React.isValidElement);
  if (!itens.length) return null;
  // 03/12/2026: a última LinhaLista perde o separador mesmo com outro item depois (ex.: enquete, que some quando não há)
  let ultimaLinha = -1;
  itens.forEach((f, i) => { if ((f as React.ReactElement).type === LinhaLista) ultimaLinha = i; });
  return (
    <View>
      <View style={s.bloco}>
        {itens.map((filho, i) => {
          const el = filho as React.ReactElement<{ ultimo?: boolean }>;
          if (el.type === LinhaLista && el.props.ultimo === undefined) return React.cloneElement(el, { ultimo: i === ultimaLinha });
          return el;
        })}
      </View>
      {!!rodape && <Text style={s.rodape}>{rodape}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  bloco: { backgroundColor: COR.cartao, borderRadius: RAIO.bloco, overflow: 'hidden' },
  rodape: { color: COR.detalhe, fontSize: 12, lineHeight: 17, marginTop: 7, marginHorizontal: 4 },
});
