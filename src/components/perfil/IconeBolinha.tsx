// 18/12/2026 — Bolinhas de informação do perfil do local (formato dos destaques salvos): círculo de 64 px preenchido na
// cor do ícone que a página já usa (cupom amarelo, fidelidade roxo com "N/M", enquete verde, cardápio laranja,
// endereço azul, Instagram rosa, horários roxo…), rótulo curto embaixo e anel rosa de 2 px quando há novidade.
import { Feather } from '@expo/vector-icons';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CORES_PERFIL as C } from './cores';

export type BolinhaDef = {
  chave: string;
  titulo: string;
  /** rótulo curto embaixo do círculo */
  curto: string;
  icone: React.ComponentProps<typeof Feather>['name'];
  cor: string;
  corIcone?: string;
  /** texto no lugar do ícone (ex.: 3/5) */
  sigla?: string;
  /** assinatura do conteúdo (para a novidade) */
  assinatura: string;
};

export default function IconeBolinha({ def, tamanho = 56 }: { def: BolinhaDef; tamanho?: number }) {
  const cor = def.corIcone || '#FFFFFF';
  return (
    <View style={{ width: tamanho, height: tamanho, borderRadius: tamanho / 2, backgroundColor: def.cor, alignItems: 'center', justifyContent: 'center' }}>
      {def.sigla
        ? <Text style={{ color: cor, fontSize: tamanho * 0.27, fontWeight: '900' }} numberOfLines={1}>{def.sigla}</Text>
        : <Feather name={def.icone} size={Math.round(tamanho * 0.43)} color={cor} />}
    </View>
  );
}

export function FileiraBolinhas({ itens, novas, aoAbrir }: { itens: BolinhaDef[]; novas: Set<string>; aoAbrir: (i: number) => void }) {
  if (!itens.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 16, paddingHorizontal: 16, paddingVertical: 4 }}>
      {itens.map((b, i) => {
        const nova = novas.has(b.chave);
        return (
          <Pressable key={b.chave} onPress={() => aoAbrir(i)} style={s.item} accessibilityRole="button" accessibilityLabel={`${b.titulo}${nova ? ', novidade' : ''}`}>
            <View style={[s.anel, nova && { borderColor: C.rosa }]}>
              <IconeBolinha def={b} />
            </View>
            <Text style={s.rotulo} numberOfLines={1}>{b.curto}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  item: { width: 64, alignItems: 'center' },
  // anel de 2 px + 2 px de respiro: a bolinha de 56 fica com 64 por fora (tamanho dos destaques do Instagram)
  anel: { width: 64, height: 64, borderRadius: 32, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  rotulo: { color: C.detalhe, fontSize: 12, fontWeight: '600', marginTop: 5, maxWidth: 68, textAlign: 'center' },
});
