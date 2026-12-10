// Título de seção do público: 20 bold e, à direita, um link rosa ("Ver tudo") ou outro conteúdo.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { COR } from './tema';
import { TITULO_SECAO } from '../../constants/theme';

type Props = {
  texto: string;
  link?: string;
  aoTocarLink?: () => void;
  direita?: React.ReactNode;
};

export function TituloSecao({ texto, link, aoTocarLink, direita }: Props) {
  return (
    <View style={s.linha}>
      <Text style={s.texto} accessibilityRole="header" numberOfLines={1}>{texto}</Text>
      {direita}
      {!!link && !!aoTocarLink && (
        <Pressable onPress={aoTocarLink} hitSlop={10} accessibilityRole="button" accessibilityLabel={`${link}: ${texto}`} style={s.link}>
          {({ pressed }) => (
            <View style={[s.linkPilula, pressed && { opacity: 0.6 }]}>
              <Text style={s.linkTxt}>{link}</Text>
                          </View>
          )}
        </Pressable>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 24, marginBottom: 10, marginHorizontal: 2 },
  // 02/12/2026: mesmo título discreto da Home e das categorias (antes 20 negrito).
  texto: { ...TITULO_SECAO, color: COR.texto, flexShrink: 1 },
  link: { minHeight: 44, justifyContent: 'center' },
  linkTxt: { color: COR.rosa, fontSize: 15, fontWeight: '500' },
  // 02/12/2026: "Ver tudo" numa pílula discreta com seta (mesmo da Home)
  // 09/12/2026: link só em texto rosa, sem pílula (estilo iFood).
  linkPilula: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 4 },
});
