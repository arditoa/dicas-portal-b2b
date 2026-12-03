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
              <Feather name="chevron-right" size={15} color={COR.rosa} />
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
  linkTxt: { color: COR.rosa, fontSize: 13.5, fontWeight: '600' },
  // 02/12/2026: "Ver tudo" numa pílula discreta com seta (mesmo da Home)
  linkPilula: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 4, paddingLeft: 10, paddingRight: 6, borderRadius: 999, backgroundColor: 'rgba(225,48,108,0.12)' },
});
