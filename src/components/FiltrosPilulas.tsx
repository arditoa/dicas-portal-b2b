// Linha de pílulas de filtro que abrem uma lista (mesmo padrão de "Experiências e roteiros").
// Usada em Hospedagem, Passeios, Agências e Pacotes da Trip. As opções vêm sempre da lista
// já filtrada pelo tipo da tela — nunca de tudo —, para não aparecer pílula sem resultado.
import { Feather } from '@expo/vector-icons';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const C = { card: '#161520', border: '#232230', text: '#F5F5F7', dim: '#A0A0B2', pink: '#E1306C' };

export type FiltroDef = {
  id: string;
  label: string;
  icone: string;
  opcoes: string[];
  valor?: string;
  curto?: string; // rótulo enxuto da pílula nas páginas de categoria (compacto)
  titulo?: string; // título da lista que abre (padrão: label)
};

type Props = {
  filtros: FiltroDef[];
  onSelecionar: (id: string, valor?: string) => void;
  onLimpar?: () => void;
  compacto?: boolean; // pílulas menores (páginas de categoria)
};

export default function FiltrosPilulas({ filtros, onSelecionar, onLimpar, compacto }: Props) {
  const [abrindo, setAbrindo] = useState<string | null>(null);
  const insets = useSafeAreaInsets();
  const visiveis = filtros.filter((f) => f.opcoes.length > 0 || f.valor);
  if (visiveis.length === 0) return null;
  const aberto = visiveis.find((f) => f.id === abrindo);
  const algumAtivo = visiveis.some((f) => !!f.valor);

  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.linha, compacto && styles.linhaCompacta]}>
        {visiveis.map((f) => {
          const ativo = !!f.valor;
          return (
            <TouchableOpacity
              key={f.id}
              style={[styles.pilula, compacto && styles.pilulaCompacta, ativo && styles.pilulaAtiva]}
              onPress={() => setAbrindo(f.id)}
              accessibilityRole="button"
              accessibilityLabel={`${f.label}${f.valor ? `: ${f.valor}` : ''}`}
            >
              <Feather name={f.icone as any} size={14} color={ativo ? '#FFF' : C.pink} />
              <Text style={[styles.pilulaTxt, compacto && { fontSize: 12.5 }, ativo && { color: '#FFF' }]} numberOfLines={1}>{f.valor || (compacto && f.curto) || f.label}</Text>
              <Feather name="chevron-down" size={14} color={ativo ? '#FFF' : C.dim} />
            </TouchableOpacity>
          );
        })}
        {algumAtivo && onLimpar && (
          <TouchableOpacity style={styles.pilula} onPress={onLimpar} accessibilityRole="button">
            <Feather name="x" size={14} color={C.dim} />
            <Text style={styles.pilulaTxt}>Limpar</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      <Modal visible={!!aberto} transparent animationType="slide" onRequestClose={() => setAbrindo(null)}>
        <Pressable style={styles.overlay} onPress={() => setAbrindo(null)} accessibilityLabel="Fechar" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          {aberto && (
            <>
              <View style={styles.alca} />
              <View style={styles.sheetCab}>
                <View style={styles.sheetIcone}><Feather name={aberto.icone as any} size={18} color="#FF4FA3" /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sheetTitulo}>{aberto.titulo || aberto.label}</Text>
                  <Text style={styles.sheetSub}>Escolha uma opção</Text>
                </View>
                <TouchableOpacity onPress={() => setAbrindo(null)} style={styles.fechar} accessibilityRole="button" accessibilityLabel="Fechar">
                  <Feather name="x" size={18} color={C.text} />
                </TouchableOpacity>
              </View>
              <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={styles.cartao}>
                {[undefined, ...aberto.opcoes].map((v, i, arr) => {
                  const ativo = aberto.valor === v;
                  return (
                    <TouchableOpacity
                      key={v || 'todos'}
                      style={[styles.opcao, i < arr.length - 1 && styles.opcaoSep]}
                      activeOpacity={0.7}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: ativo }}
                      onPress={() => {
                        onSelecionar(aberto.id, v);
                        setAbrindo(null);
                      }}
                    >
                      <Text style={[styles.opcaoTxt, ativo && styles.opcaoTxtAtivo]}>{v === undefined ? 'Todos' : v}</Text>
                      <View style={[styles.radio, ativo && styles.radioAtivo]}>
                        {ativo && <Feather name="check" size={13} color="#FFFFFF" />}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
              {!!aberto.valor && (
                <TouchableOpacity style={styles.limparBtn} onPress={() => { onSelecionar(aberto.id, undefined); setAbrindo(null); }} accessibilityRole="button">
                  <Text style={styles.limparTxt}>Limpar este filtro</Text>
                </TouchableOpacity>
              )}
            </>
          )}
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  linha: { gap: 8, paddingHorizontal: 16, paddingVertical: 4 },
  pilula: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, borderRadius: 12, paddingHorizontal: 12, height: 38, maxWidth: 220 },
  linhaCompacta: { paddingVertical: 0, gap: 6 },
  pilulaCompacta: { height: 34, paddingHorizontal: 12, gap: 6, borderRadius: 999 },
  pilulaAtiva: { backgroundColor: C.pink, borderColor: C.pink },
  pilulaTxt: { color: C.text, fontSize: 12, fontWeight: '700', flexShrink: 1 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: { backgroundColor: '#15121F', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 16, paddingTop: 8 },
  alca: { alignSelf: 'center', width: 38, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.22)', marginBottom: 12 },
  sheetCab: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  sheetIcone: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(225,48,108,0.14)', alignItems: 'center', justifyContent: 'center' },
  sheetTitulo: { color: C.text, fontSize: 17, fontWeight: '800' },
  sheetSub: { color: C.dim, fontSize: 12.5, marginTop: 1 },
  fechar: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  cartao: { backgroundColor: '#1C1530', borderRadius: 16, paddingHorizontal: 14 },
  opcao: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14 },
  opcaoSep: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.10)' },
  opcaoTxt: { color: C.text, fontSize: 15, fontWeight: '500' },
  opcaoTxtAtivo: { color: '#FFFFFF', fontWeight: '800' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.28)', alignItems: 'center', justifyContent: 'center' },
  radioAtivo: { backgroundColor: C.pink, borderColor: C.pink },
  limparBtn: { alignSelf: 'center', paddingVertical: 12, marginTop: 4 },
  limparTxt: { color: '#FF4FA3', fontSize: 14, fontWeight: '700' },
});
