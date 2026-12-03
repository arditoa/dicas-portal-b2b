// 01/12/2026 — cabeçalho ÚNICO das abas (Início, Eventos, Dicas Trip, Conta). O Mapa não tem cabeçalho.
// Linha 1 = exatamente o cabeçalho da Home (mesmos estilos de src/app/(tabs)/index.tsx): logo linear (MarcaApp
// semFrase, 140 de largura) à esquerda e, à direita, os 2 botões redondos de 36: Segurança (escudo verde) e idioma.
// Assim o logo não "pula" ao trocar de aba.
// Linha 2 (opcional, com `titulo`): título da aba 28/800, `subtitulo` 14 cinza e `direita` (um nó ao lado do título).
// `comInsets={false}` quando a tela já soma a área segura no contêiner (o resultado final fica igual ao da Home).
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IDIOMAS, useI18n } from '../lib/i18n';
import MarcaApp from './MarcaApp';

// Mesmas cores do cabeçalho da Home (COLORS.card / COLORS.border / COLORS.textPrimary).
const C = { card: '#161520', border: '#232230', texto: '#FFFFFF', sub: '#B8B0C8' };

type Props = { titulo?: string; subtitulo?: string; direita?: React.ReactNode; comInsets?: boolean };

export default function CabecalhoAba({ titulo, subtitulo, direita, comInsets = true }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t, idioma, proximoIdioma } = useI18n();
  const idiomaAtual = IDIOMAS.find((i) => i.code === idioma) || IDIOMAS[0];

  return (
    <View style={[s.bloco, { paddingTop: (comInsets ? insets.top : 0) + 8 }]}>
      <View style={s.linha}>
        <View style={s.esquerda}>
          <MarcaApp semFrase />
        </View>
        <View style={s.direita}>
          {/* Migração 136 — Segurança a 1 toque em qualquer momento: Cheguei bem, Me ajuda aqui, 190 */}
          <TouchableOpacity
            style={s.botao}
            onPress={() => router.push('/seguranca' as any)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Segurança"
            hitSlop={{ top: 4, bottom: 4, left: 2, right: 2 }}
          >
            <Feather name="shield" size={15} color="#34D399" />
          </TouchableOpacity>
          <TouchableOpacity
            style={s.botao}
            onPress={proximoIdioma}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={`${t('conta.idioma')}: ${idiomaAtual.nome}`}
            hitSlop={{ top: 4, bottom: 4, left: 2, right: 2 }}
          >
            <Feather name="globe" size={14} color={C.texto} />
            <Text style={s.botaoTxt}>{idiomaAtual.sigla}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {!!titulo && (
        <View style={s.tituloLinha}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.titulo} accessibilityRole="header" numberOfLines={2}>{titulo}</Text>
            {!!subtitulo && <Text style={s.subtitulo}>{subtitulo}</Text>}
          </View>
          {direita}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  // = styles.header da Home (paddingHorizontal 16, marginBottom 14) + paddingTop insets.top + 8
  bloco: { paddingHorizontal: 16, marginBottom: 14 },
  linha: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  esquerda: {},
  // = styles.headerDireita da Home
  direita: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  // = styles.idiomaBtn da Home
  botao: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  // = styles.idiomaBtnTexto da Home
  botaoTxt: { fontSize: 12, fontWeight: '800', color: C.texto },
  tituloLinha: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  titulo: { color: C.texto, fontSize: 28, lineHeight: 34, fontWeight: '800', letterSpacing: -0.3 },
  subtitulo: { color: C.sub, fontSize: 14, lineHeight: 19, marginTop: 2 },
});
