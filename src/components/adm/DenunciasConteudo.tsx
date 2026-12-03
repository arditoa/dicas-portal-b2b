// 03/12/2026 — Admin › Denúncias › Conteúdo denunciado (App Store 1.2).
// Lê a tabela `denuncias` (locais, festas e avaliações denunciados pelo público, folha FolhaDenuncia).
// A equipe muda a situação e, numa avaliação, pode ocultá-la. Quem denunciou não é mostrado.
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { CA, sa } from './TelaAdm';

type Den = { id: string; created_at: string; status: string; alvo_tipo: string; alvo_id: string; motivo: string; descricao: string | null };
type Alvo = { nome: string; extra?: string; localId?: string; avaliacaoVisivel?: boolean };

const TIPO: Record<string, string> = { local: 'Local', evento: 'Festa', avaliacao: 'Avaliação', usuario: 'Pessoa' };
const STATUS: [string, string][] = [['aberta', 'Nova'], ['em_analise', 'Em análise'], ['resolvida', 'Resolvida'], ['rejeitada', 'Sem fundamento']];

export default function DenunciasConteudo() {
  const router = useRouter();
  const [filtro, setFiltro] = useState<'abertas' | 'todas'>('abertas');
  const [lista, setLista] = useState<Den[] | null>(null);
  const [alvos, setAlvos] = useState<Record<string, Alvo>>({});
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(async () => {
    let q = supabase.from('denuncias').select('id, created_at, status, alvo_tipo, alvo_id, motivo, descricao').order('created_at', { ascending: false }).limit(100);
    if (filtro === 'abertas') q = q.in('status', ['aberta', 'em_analise']);
    const { data, error } = await q;
    const l = error ? [] : ((data as Den[]) || []);
    setLista(l);
    const ids = (t: string) => [...new Set(l.filter((d) => d.alvo_tipo === t).map((d) => d.alvo_id))];
    const mapa: Record<string, Alvo> = {};
    const [locs, evs, avs] = await Promise.all([
      ids('local').length ? supabase.from('locais').select('id, nome, cidade').in('id', ids('local')) : Promise.resolve({ data: [] as any[] }),
      ids('evento').length ? supabase.from('eventos').select('id, titulo, data_inicio').in('id', ids('evento')) : Promise.resolve({ data: [] as any[] }),
      ids('avaliacao').length ? supabase.from('avaliacoes').select('id, comentario, nota, local_id, status, locais(nome)').in('id', ids('avaliacao')) : Promise.resolve({ data: [] as any[] }),
    ]);
    for (const x of (locs.data as any[]) || []) mapa[x.id] = { nome: x.nome, extra: x.cidade, localId: x.id };
    for (const x of (evs.data as any[]) || []) mapa[x.id] = { nome: x.titulo, extra: x.data_inicio ? new Date(x.data_inicio).toLocaleDateString('pt-BR') : undefined };
    for (const x of (avs.data as any[]) || []) mapa[x.id] = { nome: `${x.nota}★ “${x.comentario || 'sem texto'}”`, extra: x.locais?.nome, localId: x.local_id, avaliacaoVisivel: x.status === 'visivel' };
    setAlvos(mapa);
  }, [filtro]);
  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));

  const mudarStatus = async (d: Den, status: string) => {
    setOcupado(true);
    const fim = status === 'resolvida' || status === 'rejeitada';
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from('denuncias').update({ status, resolved_at: fim ? new Date().toISOString() : null, resolved_by: fim ? u.user?.id ?? null : null }).eq('id', d.id);
    setOcupado(false);
    if (error) return Alert.alert('Não deu', error.message);
    void carregar();
  };

  const ocultarAvaliacao = (d: Den) => Alert.alert('Ocultar avaliação?', 'Ela some da página da casa para todo mundo.', [
    { text: 'Voltar', style: 'cancel' },
    {
      text: 'Ocultar', style: 'destructive', onPress: async () => {
        setOcupado(true);
        const { error } = await supabase.from('avaliacoes').update({ status: 'oculta_denuncia' }).eq('id', d.alvo_id);
        if (!error) await supabase.from('denuncias').update({ status: 'resolvida', resolved_at: new Date().toISOString() }).eq('id', d.id);
        setOcupado(false);
        if (error) return Alert.alert('Não deu', error.message);
        void carregar();
      },
    },
  ]);

  const abrirAlvo = (d: Den) => {
    if (d.alvo_tipo === 'evento') return router.push(`/evento/${d.alvo_id}` as any);
    const a = alvos[d.alvo_id];
    if (a?.localId) router.push(`/business/${a.localId}` as any);
  };

  return (
    <View>
      <View style={st.filtros}>
        {(['abertas', 'todas'] as const).map((f) => (
          <TouchableOpacity key={f} style={[st.filtro, filtro === f && st.filtroOn]} onPress={() => setFiltro(f)} accessibilityRole="button">
            <Text style={[st.filtroTxt, filtro === f && { color: '#000' }]}>{f === 'abertas' ? 'Abertas' : 'Todas'}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {lista === null ? <ActivityIndicator color={CA.rosa} /> : lista.length === 0 ? <Text style={sa.sub}>Nenhum conteúdo denunciado{filtro === 'abertas' ? ' em aberto' : ''}.</Text> : lista.map((d) => {
        const a = alvos[d.alvo_id];
        return (
          <View key={d.id} style={[sa.card, { gap: 6 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Feather name="flag" size={14} color={CA.rosa} />
              <Text style={[sa.tit, { flex: 1 }]}>{TIPO[d.alvo_tipo] || d.alvo_tipo} · {d.motivo}</Text>
              <Text style={st.status}>{STATUS.find((x) => x[0] === d.status)?.[1] || d.status}</Text>
            </View>
            <TouchableOpacity onPress={() => abrirAlvo(d)} accessibilityRole="link">
              <Text style={st.alvo} numberOfLines={3}>{a ? a.nome : d.alvo_tipo === 'avaliacao' ? 'Avaliação já oculta ou apagada' : 'Item não encontrado'}</Text>
              {!!a?.extra && <Text style={sa.sub}>{a.extra} · toque para abrir</Text>}
            </TouchableOpacity>
            {!!d.descricao && <Text style={st.relato}>{d.descricao}</Text>}
            <Text style={sa.sub}>{new Date(d.created_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</Text>
            <View style={st.filtros}>
              {STATUS.map(([v, r]) => (
                <TouchableOpacity key={v} style={[st.chip, d.status === v && st.filtroOn]} onPress={() => void mudarStatus(d, v)} disabled={ocupado} accessibilityRole="button">
                  <Text style={[st.chipTxt, d.status === v && { color: '#000' }]}>{r}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {d.alvo_tipo === 'avaliacao' && a?.avaliacaoVisivel && (
              <TouchableOpacity style={st.botao} onPress={() => ocultarAvaliacao(d)} disabled={ocupado} accessibilityRole="button">
                <Text style={st.botaoTxt}>Ocultar avaliação</Text>
              </TouchableOpacity>
            )}
          </View>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  filtros: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 },
  filtro: { borderWidth: 1, borderColor: CA.borda, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  filtroOn: { backgroundColor: '#FFF', borderColor: '#FFF' },
  filtroTxt: { color: CA.texto, fontSize: 13, fontWeight: '700' },
  status: { color: CA.dim, fontSize: 11.5, fontWeight: '700' },
  alvo: { color: CA.texto, fontSize: 13.5, fontWeight: '600', lineHeight: 19 },
  relato: { color: CA.texto, fontSize: 13, lineHeight: 18, backgroundColor: '#0F0E16', borderRadius: 10, padding: 10 },
  chip: { borderWidth: 1, borderColor: CA.borda, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  chipTxt: { color: CA.texto, fontSize: 12, fontWeight: '700' },
  botao: { backgroundColor: '#B91C1C', borderRadius: 10, paddingVertical: 11, alignItems: 'center' },
  botaoTxt: { color: '#FFF', fontSize: 13, fontWeight: '800' },
});
