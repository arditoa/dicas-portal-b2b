// 23/11 — Cardápio da casa, estilo app de delivery: seções (Drinks, Petiscos…), item com nome, descrição, preço e foto.
// No topo, atalhos para o cardápio digital e o PDF, quando a casa tiver.
// 18/12/2026: o conteúdo foi para components/CardapioConteudo (também abre na bolinha "Cardápio" da página da casa).
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import CardapioConteudo from '../../components/CardapioConteudo';

export default function CardapioDaCasa() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [nome, setNome] = useState('');

  return (
    <View style={[st.tela, { paddingTop: insets.top }]}>
      <View style={st.topo}>
        <TouchableOpacity onPress={() => router.back()} style={st.voltar} accessibilityRole="button" accessibilityLabel="Voltar"><Feather name="chevron-left" size={22} color="#FFF" /></TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={st.titulo}>Cardápio</Text>
          {!!nome && <Text style={st.sub} numberOfLines={1}>{nome}</Text>}
        </View>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 30 }}>
        {!!id && <CardapioConteudo localId={String(id)} aoNome={setNome} />}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#0B0B0E' },
  topo: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
  voltar: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#161520', alignItems: 'center', justifyContent: 'center' },
  titulo: { color: '#FFF', fontSize: 20, fontWeight: '800' },
  sub: { color: 'rgba(255,255,255,0.6)', fontSize: 13 },
});
