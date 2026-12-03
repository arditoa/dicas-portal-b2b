// Linha de lista do público: ícone colorido (ou "sigla", ex.: -20%, 3/5, VIP), título 16, detalhe cinza,
// e à direita uma ação em rosa ("Usar", "Entrar") ou a seta. Separador some no último item (GrupoLista cuida).
import { Feather } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COR } from './tema';

type Props = {
  titulo: string;
  detalhe?: string;
  icone?: React.ComponentProps<typeof Feather>['name'];
  /** Texto curto no lugar do ícone (-20%, 3/5, VIP, GRÁTIS). */
  sigla?: string;
  corFundo?: string;
  corIcone?: string;
  /** Ação em rosa à direita; sem ação, mostra a seta (se houver onPress). */
  acao?: string;
  acaoApagada?: boolean;
  onPress?: () => void;
  desabilitado?: boolean;
  /** Conteúdo extra embaixo do detalhe (ex.: selo da marca). */
  abaixo?: React.ReactNode;
  destaque?: boolean;
  rotulo?: string;
  ultimo?: boolean;
};

export function LinhaLista({
  titulo, detalhe, icone, sigla, corFundo, corIcone, acao, acaoApagada, onPress, desabilitado, abaixo, destaque, rotulo, ultimo,
}: Props) {
  const temIcone = !!(icone || sigla);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress || desabilitado}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={rotulo || [titulo, detalhe, acao].filter(Boolean).join('. ')}
      accessibilityState={desabilitado ? { disabled: true } : undefined}
      style={({ pressed }) => [s.linha, destaque && s.destaque, pressed && { backgroundColor: '#2A2142' }]}
    >
      {temIcone && (
        <View style={[s.icone, { backgroundColor: corFundo || COR.roxo }]}>
          {sigla ? (
            <Text style={[s.sigla, { color: corIcone || '#FFFFFF' }]} numberOfLines={1} adjustsFontSizeToFit>{sigla}</Text>
          ) : (
            <Feather name={icone!} size={18} color={corIcone || '#FFFFFF'} />
          )}
        </View>
      )}
      <View style={[s.miolo, !ultimo && s.separador]}>
        <View style={{ flex: 1 }}>
          <Text style={s.titulo} numberOfLines={2}>{titulo}</Text>
          {!!detalhe && <Text style={s.detalhe} numberOfLines={2}>{detalhe}</Text>}
          {abaixo}
        </View>
        {acao ? (
          <Text style={[s.acao, acaoApagada && { color: COR.fraco }]}>{acao}</Text>
        ) : onPress ? (
          <Feather name="chevron-right" size={18} color={COR.fraco} />
        ) : null}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14 },
  destaque: { backgroundColor: 'rgba(245,196,81,0.10)' },
  icone: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  sigla: { fontSize: 12, fontWeight: '800' },
  miolo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 66, paddingVertical: 10, paddingRight: 14 },
  separador: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COR.separador },
  titulo: { color: COR.texto, fontSize: 15, lineHeight: 20, fontWeight: '700' },
  detalhe: { color: COR.detalhe, fontSize: 13, lineHeight: 18, marginTop: 1 },
  acao: { color: COR.rosa, fontSize: 15, fontWeight: '700' },
});
