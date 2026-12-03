// Linha da lista agrupada: ícone 30×30 colorido (branco por dentro), nome 17, detalhe 15 cinza e seta.
// Separador começa depois do ícone e some no último item (o ListaGrupo cuida disso).
// `bloqueado`: cadeado no lugar do detalhe (o plano atual não inclui).
import { Feather, Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MEDIDA, TIPO, useTemaParceiro } from './tema';

type Props = {
  nome: string;
  detalhe?: string;
  /** Número/valor em destaque à direita (17 semibold, cor do texto), ex.: "42". */
  valor?: string | number;
  /** Ícone Feather (o mesmo conjunto do resto do Modo parceiro)… */
  icone?: React.ComponentProps<typeof Feather>['name'];
  /** …ou Ionicons, quando o Feather não tiver o desenho. */
  ionicone?: React.ComponentProps<typeof Ionicons>['name'];
  corIcone?: string;
  /** Cor do nome (ex.: rosa em "Quero aparecer mais"). */
  corNome?: string;
  /** Linha que abre/fecha algo logo abaixo: seta para baixo/cima no lugar da seta para a direita. */
  expandido?: boolean;
  bloqueado?: boolean;
  /** Algo no lugar da seta, à direita (ex.: interruptor). */
  acessorio?: React.ReactNode;
  /** Sem seta (linha só informativa). Sem onPress a seta também some. */
  semSeta?: boolean;
  onPress?: () => void;
  /** Preenchido pelo ListaGrupo; só passe à mão fora dele. */
  ultimo?: boolean;
};

const GAP = 14;

export function LinhaLista({ nome, detalhe, valor, icone, ionicone, corIcone, corNome, expandido, bloqueado, acessorio, semSeta, onPress, ultimo }: Props) {
  const c = useTemaParceiro();
  const temIcone = !!(icone || ionicone);
  const seta = !semSeta && !!onPress;
  const rotulo = [nome, bloqueado ? 'Não incluído no seu plano' : detalhe, valor != null ? String(valor) : ''].filter(Boolean).join(', ');

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={rotulo}
      accessibilityState={expandido !== undefined ? { expanded: expandido } : undefined}
      style={({ pressed }) => [st.linha, pressed && { backgroundColor: c.tocando }]}
    >
      {temIcone && (
        <View style={[st.icone, { backgroundColor: corIcone || c.rosa }]}>
          {icone
            ? <Feather name={icone} size={17} color="#FFFFFF" />
            : <Ionicons name={ionicone!} size={18} color="#FFFFFF" />}
        </View>
      )}
      <View
        style={[
          st.miolo,
          !ultimo && { borderBottomColor: c.separador, borderBottomWidth: StyleSheet.hairlineWidth },
        ]}
      >
        <Text style={[TIPO.texto, st.nome, { color: corNome || c.texto }]} numberOfLines={2}>{nome}</Text>
        <View style={st.direita}>
          {bloqueado ? (
            <Feather name="lock" size={15} color={c.secundario} />
          ) : !!detalhe ? (
            <Text style={[TIPO.detalhe, { color: c.secundario }]} numberOfLines={1}>{detalhe}</Text>
          ) : null}
          {valor != null && !bloqueado && <Text style={[TIPO.textoForte, { color: c.texto }]}>{valor}</Text>}
          {acessorio}
          {seta && !acessorio && (
            <Ionicons
              name={expandido === undefined ? 'chevron-forward' : expandido ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={c.seta}
              style={st.seta}
            />
          )}
        </View>
      </View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', paddingLeft: MEDIDA.margem, gap: GAP, minHeight: MEDIDA.linhaMin },
  icone: { width: MEDIDA.icone, height: MEDIDA.icone, borderRadius: MEDIDA.cantoIcone, alignItems: 'center', justifyContent: 'center' },
  miolo: {
    flex: 1, flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', minHeight: MEDIDA.linhaMin,
    paddingVertical: 11, paddingRight: MEDIDA.margem - 2, gap: 8,
  },
  nome: { flex: 1 },
  direita: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '55%' },
  seta: { marginRight: -2 },
});
