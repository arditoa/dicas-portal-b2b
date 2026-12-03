// dez/2026 (B2) — "Ofertas de hoje" na Home: cupons e Listas VIP que valem HOJE na cidade.
// Regra "um cupom, dois lugares" (migração 109): o mesmo cupom da página da casa; tocar abre a casa com ele
// em destaque (/business/<id>?cupom=<id>). Espaço "Intermediário+": casas Intermediário, Premium e Fundador
// com plano ativo, mais os cupons criados pela equipe. Um por casa. Some quando não há nada.
// Medição: vitrine_eventos com secao 'oferta:home' (não conta como banner no painel do parceiro).
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { registrarVitrine } from '../../lib/vitrine';
import { supabase } from '../../lib/supabase';
import { TituloSecao } from './TituloSecao';
import { COR, RAIO } from './tema';

type Card = {
  chave: string; localId: string; tipo: 'cupom' | 'vip'; sigla: string | null; titulo: string; sub: string; rota: string;
};

const PLANOS = ['intermediario', 'premium', 'fundador'];
const planoOk = (l: any, equipe = false) => equipe || (PLANOS.includes(l?.plano_comercial) && (l?.plano_comercial_status ?? 'ativo') === 'ativo');
const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const minutos = (h?: string | null) => {
  const m = /^(\d{1,2}):?(\d{2})?/.exec((h || '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2] || 0) : null;
};
const horaCurta = (h?: string | null) => {
  const m = minutos(h);
  return m === null ? '' : `${Math.floor(m / 60) % 24}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`;
};
// Vale hoje: o dia da semana bate e o horário de fim ainda não passou (fim antes do início = vira a noite).
function valeHoje(c: { dias_semana?: number[] | null; hora_inicio?: string | null; hora_fim?: string | null }, agora = new Date()) {
  const dia = agora.getDay();
  if (c.dias_semana && c.dias_semana.length > 0 && c.dias_semana.length < 7 && !c.dias_semana.includes(dia)) return false;
  const ini = minutos(c.hora_inicio);
  const fim = minutos(c.hora_fim);
  if (fim === null) return true;
  const min = agora.getHours() * 60 + agora.getMinutes();
  if (ini !== null && fim < ini) return true;
  return min < fim;
}
function sigla(titulo: string): string | null {
  const pct = /(\d{1,3})\s*%/.exec(titulo);
  if (pct) return `-${pct[1]}%`;
  if (/gr[áa]tis|cortesia/i.test(titulo)) return 'GRÁTIS';
  return null;
}

export default function OfertasDeHoje({ cidade, titulo }: { cidade?: string | null; titulo: string }) {
  const router = useRouter();
  const [cards, setCards] = useState<Card[] | null>(null);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const agora = new Date();
      const ate = new Date(agora);
      if (agora.getHours() >= 6) ate.setDate(ate.getDate() + 1);
      ate.setHours(6, 0, 0, 0);
      const doLocal = 'locais!inner(id, nome, cidade, status, plano_comercial, plano_comercial_status)';
      const [cup, ev] = await Promise.all([
        (supabase.from('cupons') as any)
          .select(`id, local_id, titulo, valido_de, valido_ate, dias_semana, hora_inicio, hora_fim, criado_pela_equipe, ${doLocal}`)
          .eq('ativo', true).eq('locais.status', 'aprovado').limit(80),
        (supabase.from('eventos') as any)
          .select(`id, titulo, data_inicio, local_id, listas_vip(id, descricao, ativa), ${doLocal}`)
          .eq('status', 'aprovado').eq('locais.status', 'aprovado')
          .gte('data_inicio', new Date(agora.getTime() - 6 * 3600 * 1000).toISOString())
          .lte('data_inicio', ate.toISOString())
          .order('data_inicio').limit(40),
      ]);
      if (!vivo) return;
      const naCidade = (l: any) => !cidade || semAcento(l?.cidade || '') === semAcento(cidade);
      const ts = agora.getTime();
      const out: Card[] = [];
      const vistos = new Set<string>();

      for (const c of ((cup.error ? [] : cup.data) as any[]) || []) {
        if (vistos.has(c.local_id) || !naCidade(c.locais) || !planoOk(c.locais, !!c.criado_pela_equipe)) continue;
        if (c.valido_de && new Date(c.valido_de).getTime() > ts) continue;
        if (c.valido_ate && new Date(c.valido_ate).getTime() < ts) continue;
        if (!valeHoje(c, agora)) continue;
        vistos.add(c.local_id);
        out.push({
          chave: `c-${c.id}`, localId: c.local_id, tipo: 'cupom', sigla: sigla(c.titulo),
          titulo: `${c.locais.nome} · ${c.titulo}`,
          sub: `${c.hora_fim ? `Até ${horaCurta(c.hora_fim)}` : 'Hoje'} · cupom no app`,
          rota: `/business/${c.local_id}?cupom=${c.id}`,
        });
      }
      for (const e of ((ev.error ? [] : ev.data) as any[]) || []) {
        const lista = (e.listas_vip || []).find((l: any) => l.ativa);
        if (!lista || vistos.has(e.local_id) || !naCidade(e.locais) || !planoOk(e.locais)) continue;
        vistos.add(e.local_id);
        out.push({
          chave: `v-${e.id}`, localId: e.local_id, tipo: 'vip', sigla: 'VIP',
          titulo: `${e.titulo} · Lista VIP`,
          sub: lista.descricao || 'Peça seu nome na lista',
          rota: `/evento/${e.id}`,
        });
      }
      setCards(out.slice(0, 10));
    })().catch(() => { if (vivo) setCards([]); });
    return () => { vivo = false; };
  }, [cidade]);

  useEffect(() => {
    (cards || []).slice(0, 3).forEach((c) => registrarVitrine(c.localId, 'oferta:home', 'exibicao'));
  }, [cards]);

  if (!cards || cards.length === 0) return null;
  return (
    <View>
      <View style={{ marginHorizontal: 16 }}><TituloSecao texto={titulo} /></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.linha}>
        {cards.map((c) => (
          <Pressable
            key={c.chave}
            style={({ pressed }) => [s.card, pressed && { opacity: 0.8 }]}
            onPress={() => { registrarVitrine(c.localId, 'oferta:home', 'clique'); router.push(c.rota as any); }}
            accessibilityRole="button"
            accessibilityLabel={`${c.titulo}. ${c.sub}`}
          >
            <View style={[s.sigla, { backgroundColor: c.tipo === 'vip' ? COR.verde : '#F59E0B' }]}>
              {c.sigla ? <Text style={[s.siglaTxt, { color: c.tipo === 'vip' ? '#0B2A1F' : '#1A1300' }]} numberOfLines={1} adjustsFontSizeToFit>{c.sigla}</Text>
                : <Feather name="tag" size={18} color="#1A1300" />}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.titulo} numberOfLines={2}>{c.titulo}</Text>
              <Text style={s.sub} numberOfLines={1}>{c.sub}</Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  linha: { gap: 10, paddingHorizontal: 16 },
  card: { width: 240, minHeight: 72, borderRadius: RAIO.bloco, backgroundColor: COR.cartao, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  sigla: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  siglaTxt: { fontSize: 13, fontWeight: '800' },
  titulo: { color: COR.texto, fontSize: 14, fontWeight: '700', lineHeight: 18 },
  sub: { color: COR.detalhe, fontSize: 12, marginTop: 2 },
});
