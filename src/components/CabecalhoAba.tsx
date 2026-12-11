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
        {/* 11/12/2026 — ícones numa cápsula só, em relevo (referência Globoplay): brilho no topo, sombra embaixo, divisor fino */}
        <View style={s.capsula}>
          {/* Migração 136 — Segurança a 1 toque em qualquer momento: Cheguei bem, Me ajuda aqui, 190 */}
          <TouchableOpacity
            style={s.item}
            onPress={() => router.push('/seguranca' as any)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Segurança"
          >
            <Feather name="shield" size={18} color="#34D399" />
          </TouchableOpacity>
          <View style={s.divisor} />
          <TouchableOpacity
            style={s.item}
            onPress={proximoIdioma}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={`${t('conta.idioma')}: ${idiomaAtual.nome}`}
          >
            <Feather name="globe" size={16} color={C.texto} />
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
  capsula: {
    flexDirection: 'row', alignItems: 'center', height: 44, borderRadius: 22, backgroundColor: '#1F1D2B',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', borderTopColor: 'rgba(255,255,255,0.22)',
    shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 8,
  },
  item: { height: 44, minWidth: 48, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  divisor: { width: StyleSheet.hairlineWidth * 2, height: 20, backgroundColor: 'rgba(255,255,255,0.14)' },
  botaoTxt: { fontSize: 12, fontWeight: '800', color: C.texto },
  tituloLinha: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  titulo: { color: C.texto, fontSize: 28, lineHeight: 34, fontWeight: '800', letterSpacing: -0.3 },
  subtitulo: { color: C.sub, fontSize: 14, lineHeight: 19, marginTop: 2 },
});
