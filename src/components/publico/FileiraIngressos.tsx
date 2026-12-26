// 26/12/2026 — fileira "Compre seu ingresso" da Home: festas com venda aberta pelo Dicas (cidade primeiro).
// Mesmo tamanho de cartaz de "Próximos rolês". Só aparece com 1 festa ou mais. "Ver tudo" abre a tela Compre seu ingresso.
import { Feather } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { TITULO_SECAO } from '../../constants/theme';
import { FestaComIngresso, festasComIngresso, quandoFesta, situacaoFesta } from '../../lib/compreIngresso';
import { tituloBonito } from '../../lib/nomeBonito';
import { FAIXA, larguraCartaz } from './FileiraEventos';
import { COR } from './tema';

const GAP = 10;

export default function FileiraIngressos({ cidade, onAbrir, onVerTudo }: { cidade?: string | null; onAbrir: (id: string) => void; onVerTudo: () => void }) {
  const { width } = useWindowDimensions();
  const [lista, setLista] = useState<FestaComIngresso[]>([]);
  useEffect(() => {
    let vivo = true;
    festasComIngresso(cidade).then((l) => { if (vivo) setLista(l.slice(0, 12)); }, () => {});
    return () => { vivo = false; };
  }, [cidade]);

  if (!lista.length) return null;
  const larg = larguraCartaz(width);
  const altFlyer = Math.round(larg * 1.25);
  return (
    <View style={s.bloco}>
      <View style={s.cab}>
        <Text style={s.titulo} numberOfLines={1} accessibilityRole="header">Compre seu ingresso</Text>
        <Pressable onPress={onVerTudo} hitSlop={10} accessibilityRole="button" accessibilityLabel="Ver tudo: Compre seu ingresso">
          <Text style={s.verTudo}>Ver tudo</Text>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: GAP }}>
        {lista.map((f) => {
          const sit = situacaoFesta(f);
          const onde = [f.onde, f.bairro].filter(Boolean).join(' · ');
          return (
            <Pressable key={f.id} style={({ pressed }) => [{ width: larg }, pressed && { opacity: 0.85 }]} onPress={() => onAbrir(f.id)}
              accessibilityRole="button" accessibilityLabel={[tituloBonito(f.titulo), quandoFesta(f.data_inicio), onde, sit.texto].filter(Boolean).join(', ')}>
              <View style={[s.cartaz, { width: larg, height: altFlyer + FAIXA }]}>
                <View style={[s.flyer, { width: larg, height: altFlyer }]}>
                  {f.foto_capa_url
                    ? <Image source={{ uri: f.foto_capa_url }} style={{ width: larg, height: altFlyer }} resizeMode="cover" />
                    : <Feather name="music" size={28} color="rgba(255,255,255,0.55)" />}
                  <View style={s.etiqueta}><Feather name="tag" size={10} color="#FFFFFF" /><Text style={s.etiquetaTxt}>Ingresso</Text></View>
                </View>
                <View style={s.faixa}>
                  <Text style={s.quando} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1}>{quandoFesta(f.data_inicio)}</Text>
                </View>
              </View>
              <Text style={s.nome} numberOfLines={1}>{tituloBonito(f.titulo)}</Text>
              {!!onde && <Text style={s.onde} numberOfLines={1}>{onde}</Text>}
              <Text style={[s.preco, !sit.aVenda && { color: COR.detalhe }]} numberOfLines={1}>{sit.texto}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  bloco: { marginTop: 22, marginBottom: 4 },
  cab: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 16, marginBottom: 12, gap: 10 },
  titulo: { ...TITULO_SECAO, color: COR.texto, flex: 1 },
  verTudo: { color: '#FF4FA3', fontSize: 14, fontWeight: '500', paddingVertical: 4 },
  cartaz: { borderRadius: 12, overflow: 'hidden', backgroundColor: '#1F1830' },
  flyer: { backgroundColor: '#3B1B5E', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  etiqueta: { position: 'absolute', top: 6, left: 6, flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#DB2777', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2 },
  etiquetaTxt: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '800' },
  faixa: { height: FAIXA, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  quando: { color: '#FF8AC4', fontSize: 11, fontWeight: '800' },
  nome: { color: '#FFFFFF', fontSize: 13, fontWeight: '700', marginTop: 7 },
  onde: { color: '#A0A0B2', fontSize: 11.5, marginTop: 2 },
  preco: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700', marginTop: 2 },
});
