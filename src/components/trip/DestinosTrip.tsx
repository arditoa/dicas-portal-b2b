// dez/2026 (B13) — Trip: destinos em cartões verticais (foto, cidade e "N lugares parceiros").
// Mesma ordem e regras de antes (ordenarDestinos: eventos especiais primeiro, depois as cidades abertas).
// A contagem é das casas aprovadas no app com a cidade do destino. Tocar abre /destino/<slug> (também os "em breve").
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import FundoCaixaDegrade from '../FundoCaixaDegrade';
import { TituloSecao } from '../publico/TituloSecao';
import { COR } from '../publico/tema';
import { Destino, estaAberto, ordenarDestinos } from '../../lib/destinos';
import { supabase } from '../../lib/supabase';

const DEGRADES: [string, string][] = [['#0E7490', '#1E3A8A'], ['#15803D', '#0E7490'], ['#B45309', '#DB2777'], ['#6D28D9', '#DB2777'], ['#0EA5E9', '#4338CA']];
const norm = (t?: string | null) => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export default function DestinosTrip({ destinos, emBreveTxt }: { destinos: Destino[]; emBreveTxt: string }) {
  const router = useRouter();
  const [porCidade, setPorCidade] = useState<Record<string, number>>({});

  useEffect(() => {
    let vivo = true;
    (supabase.from('locais') as any).select('cidade').eq('status', 'aprovado').limit(5000).then(({ data, error }: any) => {
      if (!vivo || error || !data) return;
      const m: Record<string, number> = {};
      for (const l of data as { cidade: string | null }[]) { const k = norm(l.cidade); if (k) m[k] = (m[k] || 0) + 1; }
      setPorCidade(m);
    }, () => {});
    return () => { vivo = false; };
  }, []);

  const lista = ordenarDestinos(destinos).slice(0, 10);
  if (!lista.length) return null;
  return (
    <View>
      <View style={{ marginHorizontal: 16 }}>
        <TituloSecao texto="Destinos" link="Ver todos" aoTocarLink={() => router.push('/destinos' as any)} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}>
        {lista.map((d, i) => {
          const aberto = estaAberto(d);
          const n = porCidade[norm(d.cidade)] || 0;
          const info = !aberto ? emBreveTxt : n > 0 ? `${n} ${n === 1 ? 'lugar parceiro' : 'lugares parceiros'}` : d.uf || '';
          return (
            <Pressable
              key={d.slug}
              style={({ pressed }) => [s.cartao, pressed && { opacity: 0.85 }]}
              onPress={() => router.push(`/destino/${d.slug}` as any)}
              accessibilityRole="button"
              accessibilityLabel={`${d.cidade}${d.uf ? `, ${d.uf}` : ''}. ${info}`}
            >
              {d.foto_url ? (
                <Image source={{ uri: d.foto_url }} style={StyleSheet.absoluteFill} resizeMode="cover" />
              ) : (
                <FundoCaixaDegrade id={`dest-${d.slug}`} cores={DEGRADES[i % DEGRADES.length]} />
              )}
              {d.evento && !!d.selo && <View style={s.selo}><Text style={s.seloTxt}>{d.selo}</Text></View>}
              <View style={s.rodape}>
                <Text style={s.nome} numberOfLines={2}>{d.cidade}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                  {!aberto && <Feather name="bell" size={11} color="#E5DDF2" />}
                  <Text style={s.info} numberOfLines={1}>{info}</Text>
                </View>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  cartao: { width: 150, height: 190, borderRadius: 18, overflow: 'hidden', backgroundColor: COR.cartao },
  selo: { position: 'absolute', top: 10, left: 10, backgroundColor: COR.dourado, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  seloTxt: { color: '#1A1300', fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  rodape: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, backgroundColor: 'rgba(0,0,0,0.55)' },
  nome: { color: '#FFFFFF', fontSize: 17, lineHeight: 21, fontWeight: '800' },
  info: { color: '#E5DDF2', fontSize: 12, flexShrink: 1 },
});
