// 23/11 — Trip: faixa "Agências e viagens" (pedido da Andrea): as casas de viagem cadastradas (categoria Turismo),
// na hierarquia dos planos (Fundador > Premium > Intermediário > demais, depois ordem de cadastro).
import FotoRedonda from './publico/FotoRedonda';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { compararHierarquia } from '../lib/hierarquia';
import { nomeBonito } from '../lib/nomeBonito';
import { supabase } from '../lib/supabase';
import { TITULO_SECAO } from '../constants/theme';

type Agencia = { id: string; nome: string; logo_url: string | null; foto_capa_url: string | null; cidade: string | null; subcategoria: string | null; atendimento_tipo?: string | null; plano_comercial: string | null; plano_comercial_status: string | null; created_at: string | null };

export default function AgenciasTrip({ titulo = 'Agências e viagens', verTodas = 'Ver todas ›' }: { titulo?: string; verTodas?: string }) {
  const router = useRouter();
  const [lista, setLista] = useState<Agencia[]>([]);
  useEffect(() => {
    let vivo = true;
    (async () => {
      const campos = 'id, nome, logo_url, foto_capa_url, cidade, subcategoria, plano_comercial, plano_comercial_status, created_at';
      let r: any = await supabase.from('locais').select(`${campos}, atendimento_tipo`).eq('status', 'aprovado').eq('categoria', 'turismo').limit(40);
      if (r.error) r = await supabase.from('locais').select(campos).eq('status', 'aprovado').eq('categoria', 'turismo').limit(40);
      if (vivo && !r.error) setLista(((r.data as Agencia[]) || []).sort(compararHierarquia).slice(0, 12));
    })().catch(() => {});
    return () => { vivo = false; };
  }, []);
  if (!lista.length) return null;
  const abrirTodas = () => router.push({ pathname: '/category/[id]' as any, params: { id: 'turismo', title: encodeURIComponent('Agências e viagens') } });
  return (
    <View style={{ marginTop: 22 }}>
      <View style={s.cab}>
        <Text style={s.titulo}>{titulo}</Text>
        <TouchableOpacity onPress={abrirTodas} accessibilityRole="button"><Text style={s.ver}>{verTodas}</Text></TouchableOpacity>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}>
        {lista.map((a) => {
          const img = a.logo_url || a.foto_capa_url;
          const fundador = a.plano_comercial === 'fundador' && (a.plano_comercial_status ?? 'ativo') === 'ativo';
          const onde = a.atendimento_tipo === 'online' ? 'Atende online' : nomeBonito(a.cidade) || 'Agência';
          return (
            <TouchableOpacity key={a.id} style={s.cartao} onPress={() => router.push(`/business/${a.id}` as any)} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={`${a.nome}, ${onde}`}>
              <View style={s.logo}>
                {img ? <FotoRedonda logo={a.logo_url} foto={a.foto_capa_url} /> : <Feather name="briefcase" size={20} color="#E8A317" />}
              </View>
              <Text style={s.nome} numberOfLines={2}>{a.nome}</Text>
              <Text style={s.sub} numberOfLines={1}>{onde}</Text>
              {fundador && <View style={s.selo}><Text style={s.seloTxt}>FUNDADOR</Text></View>}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  cab: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 10 },
  titulo: { ...TITULO_SECAO },
  ver: { color: '#E1306C', fontSize: 13, fontWeight: '700' },
  cartao: { width: 124, backgroundColor: '#161520', borderColor: '#232230', borderWidth: 1, borderRadius: 16, padding: 12, alignItems: 'center' },
  logo: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#E8A3171F', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginBottom: 8 },
  nome: { color: '#FFF', fontSize: 13, fontWeight: '800', textAlign: 'center', lineHeight: 17 },
  sub: { color: 'rgba(255,255,255,0.55)', fontSize: 11, marginTop: 3 },
  selo: { marginTop: 6, backgroundColor: '#E1306C22', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
  seloTxt: { color: '#E1306C', fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
});
