// Modo equipe · Locais: buscar uma casa e abrir a ficha (onde aparece, plano, caixas da Home).
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import TelaAdm, { CA, sa } from '../../../components/adm/TelaAdm';
import { PLANOS } from '../../../lib/admin';
import { CAMPOS_FALTAS, faltasDaCasa } from '../../../lib/adm/faltas';
import { itensEntrega, lerSinaisEntrega, pendentes } from '../../../lib/adm/entregaPlano';
import { PLANOS_PAGOS, situacaoVencimento, textoVencimento } from '../../../lib/adm/vencimento';
import { ROTULO_FALTA } from '../../../components/adm/MensagemCasa';
import { CATEGORIA_REAL_LABEL } from '../../../lib/categorias';
import { supabase } from '../../../lib/supabase';

type Casa = { id: string; nome: string; categoria: string; bairro: string | null; cidade: string | null; status: string; plano_comercial: string | null; plano_comercial_status: string | null; foto_capa_url: string | null; logo_url?: string | null;
  updated_at?: string | null; galeria_fotos?: string[] | null; instagram?: string | null; lat?: number | null; lng?: number | null; contato_telefone?: string | null; plano_vence_em?: string | null };
const FILTROS = [{ valor: '', rotulo: 'Todas' }, { valor: 'pagos', rotulo: 'Plano pago' }, ...PLANOS, { valor: 'interesse', rotulo: 'Querem plano pago' }, { valor: 'aguardando', rotulo: 'Esperando pagamento' }, { valor: 'pendente', rotulo: 'Em análise' },
  // Dez/2026 — filtros de decisão que o Resumo abre ("Precisa de você").
  { valor: 'vencendo', rotulo: 'Vencem em 7 dias' }, { valor: 'vencidos', rotulo: 'Plano vencido' }, { valor: 'semdata', rotulo: 'Pago sem vencimento' },
  { valor: 'entrega', rotulo: 'Falta pôr no app' }, { valor: 'falta', rotulo: 'Falta algo' }, { valor: 'semagenda', rotulo: 'Bares sem agenda' }, { valor: 'parada', rotulo: 'Paradas há 60 dias' }];
const FILTROS_AMPLOS = ['falta', 'semagenda', 'vencendo', 'vencidos', 'semdata', 'entrega'];
const NOME_PLANO: Record<string, string> = Object.fromEntries(PLANOS.map((p) => [p.valor, p.rotulo]));

export default function LocaisAdm() {
  const router = useRouter();
  // Dez/2026 — o painel Números abre esta aba já filtrada por cidade e/ou categoria.
  const { plano, cidade, categoria } = useLocalSearchParams<{ plano?: string; cidade?: string; categoria?: string }>();
  const [cid, setCid] = useState(cidade || '');
  const [cat, setCat] = useState(categoria ?? '');
  useEffect(() => { setCid(cidade || ''); setCat(categoria ?? ''); }, [cidade, categoria]);
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState(plano || '');
  const [lista, setLista] = useState<Casa[] | null>(null);
  useEffect(() => { if (plano !== undefined) setFiltro(plano); }, [plano]);

  useEffect(() => {
    const t = setTimeout(async () => {
      let q = supabase.from('locais').select(`id, nome, categoria, bairro, cidade, status, plano_comercial, plano_comercial_status, logo_url, updated_at, plano_vence_em, ${CAMPOS_FALTAS}`).order('nome').limit(FILTROS_AMPLOS.includes(filtro) ? 1000 : 80);
      if (busca.trim().length >= 2) q = q.ilike('nome', `%${busca.trim()}%`);
      if (cid) q = q.ilike('cidade', cid);
      if (cat === '__vazia') q = q.is('categoria', null);
      else if (cat) q = q.eq('categoria', cat);
      if (filtro === 'interesse') q = q.eq('plano_comercial_status', 'interesse');
      else if (filtro === 'aguardando') q = q.eq('plano_comercial_status', 'aguardando_pagamento');
      else if (filtro === 'falta') q = q.eq('status', 'aprovado');
      else if (['vencendo', 'vencidos', 'semdata', 'entrega'].includes(filtro)) q = q.in('plano_comercial', PLANOS_PAGOS).eq('plano_comercial_status', 'ativo');
      else if (filtro === 'semagenda') q = q.eq('status', 'aprovado').eq('categoria', 'lugares');
      else if (filtro === 'parada') q = q.eq('status', 'aprovado').lt('updated_at', new Date(Date.now() - 60 * 864e5).toISOString());
      else if (filtro === 'pendente') q = q.eq('status', 'pendente');
      else if (filtro === 'pagos') q = q.in('plano_comercial', ['fundador', 'premium', 'intermediario']).eq('status', 'aprovado');
      else if (filtro) q = q.eq('plano_comercial', filtro).eq('status', 'aprovado');
      const { data } = await q;
      let res = (data as Casa[]) || [];
      if (filtro === 'falta') res = res.filter((c) => faltasDaCasa(c).length > 0);
      if (filtro === 'vencendo') res = res.filter((c) => situacaoVencimento(c) === 'vencendo');
      if (filtro === 'vencidos') res = res.filter((c) => situacaoVencimento(c) === 'vencido');
      if (filtro === 'semdata') res = res.filter((c) => situacaoVencimento(c) === 'semdata');
      // Dez/2026 — pagou e ainda falta pôr no app (frase do banner, cupom, foto ou vencimento).
      if (filtro === 'entrega') { const sx = await lerSinaisEntrega(res.map((c) => c.id)); res = res.filter((c) => pendentes(itensEntrega(c as any, sx)).length > 0); }
      if (filtro === 'semagenda') {
        const ag = await supabase.from('agenda_semanal').select('local_id').eq('ativo', true).in('local_id', res.map((c) => c.id));
        const com = new Set(((ag.data as { local_id: string }[]) || []).map((x) => x.local_id));
        res = res.filter((c) => !com.has(c.id));
      }
      setLista(res);
    }, 250);
    return () => clearTimeout(t);
  }, [busca, filtro, cid, cat]);

  return (
    <TelaAdm titulo="Casas" subtitulo="Busque uma casa ou use os filtros de decisão (Falta algo, Esperando pagamento…).">
      {(!!cid || !!cat) && (
        <TouchableOpacity style={[sa.card, { flexDirection: 'row', alignItems: 'center', gap: 8 }]} onPress={() => { setCid(''); setCat(''); }} accessibilityRole="button" accessibilityLabel="Tirar filtro de cidade e categoria">
          <Feather name="filter" size={14} color={CA.rosa} />
          <Text style={[sa.tit, { flex: 1, fontSize: 13 }]}>{[cid, cat ? (cat === 'lugares' ? 'Bares & Vida Noturna' : CATEGORIA_REAL_LABEL[cat] || cat) : ''].filter(Boolean).join(' · ')}</Text>
          <Feather name="x" size={16} color={CA.dim} />
        </TouchableOpacity>
      )}
      <TextInput style={sa.campoBusca} value={busca} onChangeText={setBusca} placeholder="Nome da casa" placeholderTextColor={CA.fraco} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 10 }}>
        {FILTROS.map((f) => (
          <TouchableOpacity key={f.valor} style={[e.chip, filtro === f.valor && e.chipOn]} onPress={() => setFiltro(f.valor)} accessibilityRole="button">
            <Text style={[e.chipTxt, filtro === f.valor && { color: '#FFF' }]}>{f.rotulo}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      {lista === null ? <ActivityIndicator color={CA.rosa} /> : lista.length === 0 ? <Text style={sa.vazio}>Nenhuma casa encontrada.</Text> : (
        <View style={sa.lista}>
          {lista.map((c, i) => (
            <TouchableOpacity key={c.id} style={[sa.linha, i < lista.length - 1 && sa.borda]} onPress={() => router.push(`/adm/local/${c.id}` as any)} accessibilityRole="button">
              {c.logo_url || c.foto_capa_url ? <Image source={{ uri: (c.logo_url || c.foto_capa_url) as string }} style={[e.foto, !!c.logo_url && { backgroundColor: '#FFF' }]} resizeMode={c.logo_url ? 'contain' : 'cover'} /> : <View style={[e.foto, { alignItems: 'center', justifyContent: 'center' }]}><Feather name="map-pin" size={14} color={CA.fraco} /></View>}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={sa.tit} numberOfLines={1}>{c.nome}</Text>
                <Text style={sa.sub} numberOfLines={1}>{CATEGORIA_REAL_LABEL[c.categoria] || c.categoria} · {c.bairro || c.cidade || ''}</Text>
                {(situacaoVencimento(c) === 'vencido' || situacaoVencimento(c) === 'vencendo') && (
                  <Text style={[sa.sub, { color: situacaoVencimento(c) === 'vencido' ? '#FF6B6B' : CA.amarelo }]} numberOfLines={1}>{textoVencimento(c)}</Text>
                )}
                {c.status === 'aprovado' && faltasDaCasa(c).length > 0 && (
                  <Text style={[sa.sub, { color: CA.amarelo }]} numberOfLines={1}>Falta: {faltasDaCasa(c).map((f) => ROTULO_FALTA[f]).join(', ')}</Text>
                )}
              </View>
              <View style={[sa.selo, { backgroundColor: c.status !== 'aprovado' ? '#F2C94C22' : '#9B3CFF22' }]}>
                <Text style={[sa.seloTxt, { color: c.status !== 'aprovado' ? CA.amarelo : '#C9A7FF' }]}>{c.status !== 'aprovado' ? c.status : NOME_PLANO[c.plano_comercial || 'freemium'] || c.plano_comercial}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </TelaAdm>
  );
}

const e = StyleSheet.create({
  chip: { borderWidth: 1, borderColor: CA.borda, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  chipOn: { backgroundColor: CA.rosa, borderColor: CA.rosa },
  chipTxt: { color: CA.dim, fontSize: 12.5, fontWeight: '700' },
  foto: { width: 38, height: 38, borderRadius: 10, backgroundColor: '#1B1A26' },
});
