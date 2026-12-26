// 26/12/2026 — "Compre seu ingresso": todas as festas com venda aberta pelo Dicas (Pix ou cartão), da cidade primeiro.
// Tocar abre a festa, onde fica o botão de compra. A mesma lista está no site dicaslgbt.com.br/compreseuingresso.
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TituloTela } from '../components/CabecalhoTela';
import TopoApp from '../components/TopoApp';
import { COR } from '../components/publico/tema';
import { useCidadeAtual } from '../hooks/useCidadeAtual';
import { FestaComIngresso, festasComIngresso, quandoFesta, situacaoFesta } from '../lib/compreIngresso';
import { tituloBonito } from '../lib/nomeBonito';

export default function CompreSeuIngresso() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const local = useCidadeAtual();
  const [lista, setLista] = useState<FestaComIngresso[] | null>(null);
  const [atualizando, setAtualizando] = useState(false);

  const carregar = useCallback(async () => { setLista(await festasComIngresso(local.cidade)); }, [local.cidade]);
  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));

  return (
    <View style={s.tela}>
      <TopoApp voltar />
      <ScrollView
        contentContainerStyle={{ paddingTop: 16, paddingHorizontal: 16, paddingBottom: insets.bottom + 32 }}
        refreshControl={<RefreshControl refreshing={atualizando} onRefresh={async () => { setAtualizando(true); await carregar(); setAtualizando(false); }} tintColor={COR.rosa} />}
      >
        <View style={{ marginBottom: 16 }}>
          <TituloTela titulo="Compre seu ingresso" subtitulo="Pix ou cartão. O ingresso chega com QR Code em Meus ingressos." discreto semMargem />
        </View>

        {lista === null && <ActivityIndicator color={COR.rosa} style={{ marginTop: 40 }} />}

        {lista?.length === 0 && (
          <View style={s.vazio}>
            <Feather name="calendar" size={26} color={COR.fraco} />
            <Text style={s.vazioTxt}>Nenhuma venda aberta agora.</Text>
            <Text style={s.vazioSub}>Quando uma festa abrir a venda pelo Dicas, ela aparece aqui.</Text>
            <Pressable onPress={() => router.push('/(tabs)/events' as any)} style={{ minHeight: 44, justifyContent: 'center' }} accessibilityRole="button">
              <Text style={s.link}>Ver agenda de festas</Text>
            </Pressable>
          </View>
        )}

        {(lista || []).map((f, i) => {
          const sit = situacaoFesta(f);
          const outraCidade = !!local.cidade && i > 0 && f.cidade !== lista![i - 1].cidade;
          const onde = [f.onde, f.bairro].filter(Boolean).join(' · ');
          return (
            <View key={f.id}>
              {outraCidade && <Text style={s.grupo}>Outras cidades</Text>}
              <Pressable onPress={() => router.push(`/evento/${f.id}` as any)} style={({ pressed }) => [s.cartao, pressed && { opacity: 0.85 }]}
                accessibilityRole="button" accessibilityLabel={[tituloBonito(f.titulo), quandoFesta(f.data_inicio), onde, f.cidade, sit.texto].filter(Boolean).join(', ')}>
                <View style={s.flyer}>
                  {f.foto_capa_url
                    ? <Image source={{ uri: f.foto_capa_url }} style={s.flyerImg} resizeMode="cover" />
                    : <Feather name="music" size={24} color="rgba(255,255,255,0.55)" />}
                </View>
                <View style={s.info}>
                  <Text style={s.quando} numberOfLines={1}>{quandoFesta(f.data_inicio)}</Text>
                  <Text style={s.nome} numberOfLines={2}>{tituloBonito(f.titulo)}</Text>
                  {!!onde && <Text style={s.onde} numberOfLines={1}>{onde}</Text>}
                  {!!f.cidade && <Text style={s.onde} numberOfLines={1}>{f.cidade}</Text>}
                  <View style={[s.selo, !sit.aVenda && s.seloApagado]}>
                    <Text style={[s.seloTxt, !sit.aVenda && { color: COR.detalhe }]}>{sit.texto}</Text>
                  </View>
                </View>
                <Feather name="chevron-right" size={20} color={COR.fraco} />
              </Pressable>
            </View>
          );
        })}

        {(lista?.length || 0) > 0 && (
          <Pressable onPress={() => router.push('/ingressos' as any)} style={s.meus} accessibilityRole="button">
            <Feather name="credit-card" size={16} color={COR.rosa} />
            <Text style={s.link}>Ver meus ingressos</Text>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: COR.fundo },
  cartao: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: COR.cartao, borderRadius: 14, padding: 10, marginBottom: 10 },
  flyer: { width: 84, height: 105, borderRadius: 10, overflow: 'hidden', backgroundColor: '#3B1B5E', alignItems: 'center', justifyContent: 'center' },
  flyerImg: { width: 84, height: 105 },
  info: { flex: 1, gap: 2 },
  quando: { color: '#FF8AC4', fontSize: 12, fontWeight: '800' },
  nome: { color: COR.texto, fontSize: 15, fontWeight: '700', lineHeight: 19 },
  onde: { color: COR.detalhe, fontSize: 12.5 },
  selo: { alignSelf: 'flex-start', marginTop: 6, backgroundColor: 'rgba(255,79,163,0.16)', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  seloApagado: { backgroundColor: 'rgba(255,255,255,0.06)' },
  seloTxt: { color: COR.rosa, fontSize: 12.5, fontWeight: '800' },
  grupo: { color: COR.detalhe, fontSize: 13, fontWeight: '700', marginTop: 12, marginBottom: 10 },
  vazio: { alignItems: 'center', gap: 8, paddingVertical: 40, paddingHorizontal: 20 },
  vazioTxt: { color: COR.texto, fontSize: 15, fontWeight: '700' },
  vazioSub: { color: COR.detalhe, fontSize: 13, textAlign: 'center' },
  link: { color: COR.rosa, fontSize: 14, fontWeight: '700' },
  meus: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, marginTop: 8 },
});
