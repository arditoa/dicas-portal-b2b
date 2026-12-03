// Título grande do Modo parceiro (estilo Apple): linha pequena com o nome da casa (+ "Trocar" em rosa quando a
// conta tem mais de um local) e o título 34 bold embaixo. A troca usa escolherLocal do useModoParceiro, como a
// moldura antiga (TelaParceiro).
import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NOME_PAPEL, useModoParceiro } from '../../lib/modoParceiro';
import { MEDIDA, TIPO, useTemaParceiro } from './tema';

type Props = {
  titulo: string;
  /** Algo à direita da linha do nome (ex.: sino de avisos). */
  direita?: React.ReactNode;
  /** Esconde a linha com o nome da casa. */
  semLocal?: boolean;
  /** Texto depois do nome da casa, ex.: "hoje" → "Vezpa Bar · hoje". */
  complemento?: string;
};

export function TituloGrande({ titulo, direita, semLocal, complemento }: Props) {
  const c = useTemaParceiro();
  const { localAtivo, locais, escolherLocal } = useModoParceiro();
  const [escolhendo, setEscolhendo] = useState(false);
  const varios = locais.length > 1;
  const mostrarLocal = !semLocal && !!localAtivo;

  return (
    <View style={st.caixa}>
      {(mostrarLocal || direita) && (
        <View style={st.linhaLocal}>
          {mostrarLocal ? (
            <View style={st.local}>
              <Text style={[TIPO.detalhe, st.nome, { color: c.texto }]} numberOfLines={1}>{localAtivo!.nome}</Text>
              {!!complemento && <Text style={[TIPO.detalhe, { color: c.secundario }]}>· {complemento}</Text>}
              {varios && (
                <>
                  <Text style={[TIPO.detalhe, { color: c.secundario }]}>·</Text>
                  <Pressable
                    onPress={() => setEscolhendo(true)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={`Trocar de local. Agora: ${localAtivo!.nome}`}
                  >
                    {({ pressed }) => <Text style={[TIPO.detalhe, st.trocar, { color: c.rosa, opacity: pressed ? 0.5 : 1 }]}>Trocar</Text>}
                  </Pressable>
                </>
              )}
            </View>
          ) : <View />}
          {direita}
        </View>
      )}
      <Text style={[TIPO.tituloGrande, { color: c.texto }]} accessibilityRole="header">{titulo}</Text>

      <Modal visible={escolhendo} transparent animationType="fade" onRequestClose={() => setEscolhendo(false)}>
        <Pressable style={st.fundoModal} onPress={() => setEscolhendo(false)} accessibilityLabel="Fechar">
          <Pressable style={[st.folha, { backgroundColor: c.fundo }]} onPress={() => {}}>
            <Text style={[TIPO.legenda, st.folhaTitulo, { color: c.secundario }]}>ESCOLHA O LOCAL</Text>
            <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={[st.folhaBloco, { backgroundColor: c.bloco }]}>
              {locais.map((l, i) => {
                const ativo = l.local_id === localAtivo?.local_id;
                return (
                  <Pressable
                    key={l.local_id}
                    onPress={() => { escolherLocal(l.local_id); setEscolhendo(false); }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: ativo }}
                    accessibilityLabel={`${l.nome}, ${NOME_PAPEL[l.papel] || 'Equipe'}`}
                    style={({ pressed }) => [st.opcao, pressed && { backgroundColor: c.tocando }]}
                  >
                    <View style={[st.opcaoMiolo, i < locais.length - 1 && { borderBottomColor: c.separador, borderBottomWidth: StyleSheet.hairlineWidth }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={[TIPO.texto, { color: c.texto }]} numberOfLines={1}>{l.nome}</Text>
                        <Text style={[TIPO.legenda, { color: c.secundario }]}>{NOME_PAPEL[l.papel] || 'Equipe'}</Text>
                      </View>
                      {ativo && <Ionicons name="checkmark" size={22} color={c.rosa} />}
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const st = StyleSheet.create({
  caixa: { paddingHorizontal: 4, marginBottom: 8 },
  linhaLocal: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 },
  local: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  nome: { fontWeight: '600', flexShrink: 1 },
  trocar: { fontWeight: '600' },
  fundoModal: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 20 },
  folha: { borderRadius: MEDIDA.canto + 4, paddingVertical: 14, paddingHorizontal: MEDIDA.margem },
  folhaTitulo: { marginHorizontal: MEDIDA.margem, marginBottom: 7 },
  folhaBloco: { borderRadius: MEDIDA.canto, overflow: 'hidden' },
  opcao: { paddingLeft: MEDIDA.margem },
  opcaoMiolo: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingVertical: 8, paddingRight: MEDIDA.margem, gap: 12 },
});
