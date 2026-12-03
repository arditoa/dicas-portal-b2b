// 02/12/2026 — "Escolher cidade" (Home). A pessoa pode ver o que vai rolar em outra
// cidade antes de viajar. A escolha fica só no aparelho (hooks/useCidadeAtual).
import { Feather } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import { nomeBonito } from '../lib/nomeBonito';
import { escolherCidade } from '../hooks/useCidadeAtual';

type Props = {
  visivel: boolean;
  onFechar: () => void;
  cidadeGps: string | null;
  escolhida: string | null;
  autorizado: boolean;
  ativar: () => Promise<boolean>;
};

function norm(c?: string | null) {
  return (c || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
}

let cacheCidades: { nome: string; qtd: number }[] | null = null;

export default function EscolherCidade({ visivel, onFechar, cidadeGps, escolhida, autorizado, ativar }: Props) {
  const insets = useSafeAreaInsets();
  const [cidades, setCidades] = useState(cacheCidades || []);
  const [carregando, setCarregando] = useState(!cacheCidades);
  const [busca, setBusca] = useState('');

  useEffect(() => {
    if (!visivel || cacheCidades) return;
    let vivo = true;
    (async () => {
      const { data } = await supabase.from('locais').select('cidade').eq('status', 'aprovado').limit(5000);
      const m = new Map<string, { nome: string; qtd: number }>();
      for (const l of (data as any[]) || []) {
        const nome = nomeBonito(l.cidade);
        if (!nome) continue;
        const k = norm(nome);
        const g = m.get(k) || { nome, qtd: 0 };
        g.qtd += 1;
        m.set(k, g);
      }
      const lista = Array.from(m.values()).sort((a, b) => b.qtd - a.qtd);
      cacheCidades = lista;
      if (vivo) { setCidades(lista); setCarregando(false); }
    })();
    return () => { vivo = false; };
  }, [visivel]);

  const filtradas = useMemo(() => {
    const q = norm(busca);
    return q ? cidades.filter((c) => norm(c.nome).includes(q)) : cidades;
  }, [cidades, busca]);

  const atual = norm(escolhida || cidadeGps);

  const escolher = async (c: string | null) => {
    await escolherCidade(c);
    setBusca('');
    onFechar();
  };

  return (
    <Modal visible={visivel} animationType="slide" transparent onRequestClose={onFechar}>
      <Pressable style={s.fundo} onPress={onFechar} accessibilityLabel="Fechar" />
      <View style={[s.folha, { paddingBottom: insets.bottom + 12 }]}>
        <View style={s.alca} />
        <View style={s.cab}>
          <Text style={s.titulo}>Escolher cidade</Text>
          <TouchableOpacity onPress={onFechar} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} accessibilityRole="button" accessibilityLabel="Fechar">
            <Feather name="x" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
        <Text style={s.sub}>Vai viajar? Veja o que vai rolar em outra cidade.</Text>

        <View style={s.campo}>
          <Feather name="search" size={17} color="#B8B0C8" />
          <TextInput
            style={s.input}
            placeholder="Buscar cidade"
            placeholderTextColor="#B8B0C8"
            value={busca}
            onChangeText={setBusca}
            autoCorrect={false}
          />
        </View>

        <TouchableOpacity
          style={s.gps}
          activeOpacity={0.8}
          accessibilityRole="button"
          onPress={async () => {
            if (!autorizado) await ativar();
            await escolher(null);
          }}
        >
          <View style={s.gpsIcone}><Feather name="navigation" size={17} color="#FF4FA3" /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.gpsTitulo}>Usar minha localização</Text>
            <Text style={s.gpsSub}>{cidadeGps ? cidadeGps : autorizado ? 'Localizando…' : 'Ativar localização'}</Text>
          </View>
          {!escolhida && !!cidadeGps && <Feather name="check" size={20} color="#34D399" />}
        </TouchableOpacity>

        <Text style={s.secao}>CIDADES COM LUGARES NO APP</Text>
        {carregando ? (
          <ActivityIndicator color="#FF4FA3" style={{ marginTop: 20 }} />
        ) : (
          <FlatList
            data={filtradas}
            keyExtractor={(c) => c.nome}
            keyboardShouldPersistTaps="handled"
            style={{ flexGrow: 0 }}
            ListEmptyComponent={<Text style={s.vazio}>Nenhuma cidade encontrada.</Text>}
            renderItem={({ item }) => {
              const marcada = !!escolhida && norm(item.nome) === atual;
              return (
                <TouchableOpacity style={s.linha} activeOpacity={0.7} onPress={() => void escolher(item.nome)} accessibilityRole="button" accessibilityState={{ selected: marcada }}>
                  <Feather name="map-pin" size={16} color={marcada ? '#FF4FA3' : '#8A829C'} />
                  <Text style={[s.linhaNome, marcada && { color: '#FF4FA3' }]}>{item.nome}</Text>
                  <Text style={s.linhaQtd}>{item.qtd} {item.qtd === 1 ? 'lugar' : 'lugares'}</Text>
                  {marcada && <Feather name="check" size={18} color="#FF4FA3" />}
                </TouchableOpacity>
              );
            }}
          />
        )}
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  folha: { maxHeight: '82%', backgroundColor: '#15121F', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 18, paddingTop: 8 },
  alca: { alignSelf: 'center', width: 38, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.22)', marginBottom: 10 },
  cab: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titulo: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  sub: { fontSize: 13, color: '#B8B0C8', marginTop: 4, marginBottom: 14 },
  campo: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, borderRadius: 22, paddingHorizontal: 14, backgroundColor: '#211C30' },
  input: { flex: 1, color: '#FFFFFF', fontSize: 15 },
  gps: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.12)', marginTop: 6 },
  gpsIcone: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(225,48,108,0.14)', alignItems: 'center', justifyContent: 'center' },
  gpsTitulo: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  gpsSub: { fontSize: 12.5, color: '#B8B0C8', marginTop: 1 },
  secao: { fontSize: 11, fontWeight: '800', letterSpacing: 1, color: '#8A829C', marginTop: 16, marginBottom: 4 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.08)' },
  linhaNome: { flex: 1, fontSize: 15, color: '#FFFFFF', fontWeight: '600' },
  linhaQtd: { fontSize: 12.5, color: '#8A829C' },
  vazio: { fontSize: 13, color: '#8A829C', textAlign: 'center', marginTop: 20 },
});
