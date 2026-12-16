// 14/12/2026 — aba Agenda do parceiro: a semana numa faixa de 7 bolinhas + o dia a dia.
// Junta as festas (tabela eventos) e a agenda do bar (agenda_semanal), numa coisa só.
// Origem pela cor: Shotgun (preto) e Sympla (laranja) pelo link do ingresso; o resto, rosa (festa ou agenda da casa).
// Dia vazio: "Repetir" (copia o mesmo dia da semana passada, se existir) e "+ Festa" (abre a festa já com a data).
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { recursosDaCategoria } from '../../lib/modoParceiro';
import { somarDias } from '../../lib/parceiro/agenda';
import { DiaVazio, diasSemAgenda, repetirSemanaPassada } from '../../lib/parceiro/agendaRepetir';
import { supabase } from '../../lib/supabase';
import { chaveData } from './form/CampoData';
import { TIPO } from './tema';
import type { CoresParceiro } from './tema';

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
type Fonte = 'shotgun' | 'sympla' | 'casa';
const COR_FONTE: Record<Fonte, string> = { shotgun: '#111111', sympla: '#F26B21', casa: '' };
const NOME_FONTE: Record<Fonte, string> = { shotgun: 'Shotgun', sympla: 'Sympla', casa: '' };
type Item = { id: string; tipo: 'festa' | 'agenda'; titulo: string; hora: string | null; fonte: Fonte; status: string | null };
type Dia = { chave: string; dow: number; itens: Item[]; vazio: DiaVazio | null };

const fonteDoLink = (link?: string | null): Fonte => (/shotgun/i.test(link || '') ? 'shotgun' : /sympla/i.test(link || '') ? 'sympla' : 'casa');
const horaDe = (iso: string) => { const d = new Date(iso); return `${d.getHours()}h${d.getMinutes() ? String(d.getMinutes()).padStart(2, '0') : ''}`; };

export default function SemanaAgenda({ localId, categoria, c }: { localId?: string; categoria: string; c: CoresParceiro }) {
  const router = useRouter();
  const r = recursosDaCategoria(categoria);
  const [dias, setDias] = useState<Dia[] | null>(null);
  const [repetindo, setRepetindo] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!localId) return;
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    const ini = chaveData(hoje);
    const fim = chaveData(somarDias(hoje, 6));
    const fimTs = somarDias(hoje, 7).toISOString();
    const [ev, ag, vz] = await Promise.all([
      r.eventos
        ? supabase.from('eventos').select('id, titulo, data_inicio, status, link_ingresso').eq('local_id', localId)
            .gte('data_inicio', hoje.toISOString()).lt('data_inicio', fimTs).not('status', 'in', '(cancelado,rejeitado,suspenso)')
        : Promise.resolve({ data: [] as any[] }),
      r.agenda
        ? supabase.from('agenda_semanal').select('id, dia_semana, data, titulo, horario, link, ativo').eq('local_id', localId).eq('tipo', 'dia')
            .or(`data.is.null,and(data.gte.${ini},data.lte.${fim})`)
        : Promise.resolve({ data: [] as any[] }),
      r.agenda ? diasSemAgenda(localId, 7).catch(() => [] as DiaVazio[]) : Promise.resolve([] as DiaVazio[]),
    ]);
    const evs = ((ev as any).data || []) as { id: string; titulo: string; data_inicio: string; status: string; link_ingresso: string | null }[];
    const ags = (((ag as any).data || []) as { id: string; dia_semana: number; data: string | null; titulo: string; horario: string | null; link: string | null; ativo: boolean }[]).filter((a) => a.ativo);
    const lista: Dia[] = [];
    for (let i = 0; i < 7; i++) {
      const d = somarDias(hoje, i);
      const chave = chaveData(d);
      const dow = d.getDay();
      const itens: Item[] = [
        ...evs.filter((e) => chaveData(new Date(e.data_inicio)) === chave).map((e) => ({
          id: e.id, tipo: 'festa' as const, titulo: e.titulo, hora: horaDe(e.data_inicio), fonte: fonteDoLink(e.link_ingresso), status: e.status,
        })),
        // Dia marcado só para esta data vale mais que o "toda semana" do mesmo dia.
        ...(() => {
          const daData = ags.filter((a) => a.data === chave);
          const fixos = daData.length ? daData : ags.filter((a) => !a.data && a.dia_semana === dow);
          return fixos.map((a) => ({ id: a.id, tipo: 'agenda' as const, titulo: a.titulo, hora: a.horario, fonte: fonteDoLink(a.link), status: null }));
        })(),
      ];
      lista.push({ chave, dow, itens, vazio: vz.find((v) => v.chave === chave) || null });
    }
    setDias(lista);
  }, [localId, r.eventos, r.agenda]);
  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));

  if (!localId || (!r.eventos && !r.agenda)) return null;
  if (!dias) return <View style={[s.cartao, { backgroundColor: c.bloco, alignItems: 'center', paddingVertical: 28 }]}><ActivityIndicator color={c.rosa} /></View>;

  const cheios = dias.filter((d) => d.itens.length > 0).length;
  const corItem = (f: Fonte) => COR_FONTE[f] || c.rosa;
  const novaFesta = (chave?: string) => {
    if (r.eventos) router.push({ pathname: '/parceiro/festa-editar', params: chave ? { data: chave } : {} } as any);
    else router.push('/parceiro/agenda' as any);
  };
  const abrirItem = (it: Item) => {
    if (it.tipo === 'festa') router.push(`/parceiro/festa-editar?id=${it.id}` as any);
    else router.push('/parceiro/agenda' as any);
  };
  const repetir = async (d: Dia) => {
    if (!d.vazio || repetindo) return;
    setRepetindo(d.chave);
    try {
      const n = await repetirSemanaPassada(localId, [d.vazio]);
      if (n === 0) Alert.alert('Nada para repetir', 'Na semana passada esse dia também estava vazio.');
      await carregar();
    } catch (e: any) {
      Alert.alert('Não deu certo', e?.message || 'Tente de novo.');
    } finally { setRepetindo(null); }
  };

  return (
    <>
      <View style={[s.cartao, { backgroundColor: c.bloco }]}>
        <View style={s.topo}>
          <Text style={[TIPO.textoForte, { color: c.texto, fontSize: 15 }]}>Esta semana</Text>
          <Text style={[TIPO.legenda, { color: c.secundario }]}>{cheios} de 7 dias com programação</Text>
        </View>
        <View style={s.faixa}>
          {dias.map((d, i) => {
            const it = d.itens[0];
            const rotulo = `${DIAS[d.dow]} ${d.chave.slice(8, 10)}`;
            return (
              <Pressable
                key={d.chave}
                onPress={() => (it ? abrirItem(it) : novaFesta(d.chave))}
                style={({ pressed }) => [s.dia, pressed && { opacity: 0.6 }]}
                accessibilityRole="button"
                accessibilityLabel={it ? `${rotulo}: ${it.titulo}` : `${rotulo}: vazio, adicionar`}
              >
                <Text style={[s.diaTxt, { color: i === 0 ? c.rosa : c.secundario }]}>{i === 0 ? 'Hoje' : DIAS[d.dow]}</Text>
                {it ? (
                  <View style={[s.bola, { backgroundColor: corItem(it.fonte) }]}>
                    <Feather name={it.fonte === 'casa' ? 'check' : 'tag'} size={16} color="#FFFFFF" />
                  </View>
                ) : (
                  <View style={[s.bola, s.bolaVazia, { borderColor: c.seta }]}><Feather name="plus" size={16} color={c.secundario} /></View>
                )}
                <Text style={[s.num, { color: c.texto }]}>{d.chave.slice(8, 10)}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={s.legenda}>
          <Text style={[TIPO.legenda, { color: c.secundario }]}><Text style={{ color: c.rosa }}>●</Text> Da casa</Text>
          <Text style={[TIPO.legenda, { color: c.secundario }]}><Text style={{ color: COR_FONTE.shotgun }}>●</Text> Shotgun</Text>
          <Text style={[TIPO.legenda, { color: c.secundario }]}><Text style={{ color: COR_FONTE.sympla }}>●</Text> Sympla</Text>
        </View>
      </View>

      <TouchableOpacity style={[s.subir, { backgroundColor: c.rosa }]} onPress={() => novaFesta()} accessibilityRole="button">
        <Feather name="plus" size={18} color="#FFFFFF" />
        <Text style={s.subirTxt}>{r.eventos ? 'Subir festa' : 'Montar a agenda'}</Text>
      </TouchableOpacity>

      <Text style={[s.secao, { color: c.secundario }]}>DIA A DIA</Text>
      <View style={[s.lista, { backgroundColor: c.bloco }]}>
        {dias.map((d, i) => {
          const borda = i < dias.length - 1 ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.separador } : null;
          const rotulo = `${i === 0 ? 'Hoje' : DIAS[d.dow]} ${d.chave.slice(8, 10)}/${d.chave.slice(5, 7)}`;
          if (d.itens.length === 0) {
            return (
              <View key={d.chave} style={[s.linha, borda]}>
                <View style={{ flex: 1 }}>
                  <Text style={[TIPO.legenda, { color: c.secundario }]}>{rotulo}</Text>
                  <Text style={[TIPO.detalhe, { color: c.secundario }]}>Nada marcado</Text>
                </View>
                {d.vazio?.origem ? (
                  <TouchableOpacity onPress={() => void repetir(d)} disabled={!!repetindo} style={[s.bt, { borderWidth: 1, borderColor: c.separador }]} accessibilityRole="button" accessibilityLabel={`Repetir a semana passada em ${rotulo}`}>
                    {repetindo === d.chave ? <ActivityIndicator color={c.rosa} /> : <Text style={[s.btTxt, { color: c.texto }]}>Repetir</Text>}
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity onPress={() => novaFesta(d.chave)} style={[s.bt, { backgroundColor: c.rosa }]} accessibilityRole="button" accessibilityLabel={`Adicionar em ${rotulo}`}>
                  <Text style={[s.btTxt, { color: '#FFFFFF' }]}>+ {r.eventos ? 'Festa' : 'Agenda'}</Text>
                </TouchableOpacity>
              </View>
            );
          }
          return d.itens.map((it, k) => {
            const emAnalise = it.status === 'pendente';
            return (
              <Pressable key={`${d.chave}-${it.id}`} onPress={() => abrirItem(it)} style={({ pressed }) => [s.linha, (k === d.itens.length - 1 ? borda : { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.separador }), pressed && { backgroundColor: c.tocando }]} accessibilityRole="button">
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[TIPO.legenda, { color: c.secundario }]}>{rotulo}{it.hora ? ` · ${it.hora}` : ''}</Text>
                  <Text style={[TIPO.textoForte, { color: c.texto, fontSize: 16 }]} numberOfLines={1}>{it.titulo}</Text>
                  <View style={s.chips}>
                    <Text style={[s.chip, { color: corItem(it.fonte), backgroundColor: `${corItem(it.fonte)}1A` }]}>{it.fonte === 'casa' ? (it.tipo === 'festa' ? 'Festa' : 'Agenda do bar') : NOME_FONTE[it.fonte]}</Text>
                    <Text style={[s.chip, emAnalise ? { color: '#B25E00', backgroundColor: '#B25E001A' } : { color: c.verde, backgroundColor: `${c.verde}1A` }]}>{emAnalise ? 'Em análise' : 'No ar'}</Text>
                  </View>
                </View>
                <Feather name="chevron-right" size={16} color={c.seta} />
              </Pressable>
            );
          });
        })}
      </View>
    </>
  );
}

const s = StyleSheet.create({
  cartao: { borderRadius: 14, paddingVertical: 14, paddingHorizontal: 8, marginTop: 8 },
  topo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 10 },
  faixa: { flexDirection: 'row' },
  dia: { flex: 1, alignItems: 'center', gap: 4, minHeight: 44 },
  diaTxt: { fontSize: 12, fontWeight: '600' },
  bola: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  bolaVazia: { borderWidth: 1.5, borderStyle: 'dashed' },
  num: { fontSize: 13, fontWeight: '600' },
  legenda: { flexDirection: 'row', justifyContent: 'center', gap: 14, marginTop: 12 },
  subir: { marginTop: 12, minHeight: 48, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  subirTxt: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  secao: { fontSize: 13, letterSpacing: 0.3, marginTop: 22, marginBottom: 6, marginHorizontal: 16 },
  lista: { borderRadius: 14, overflow: 'hidden' },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 10, minHeight: 56 },
  chips: { flexDirection: 'row', gap: 6, marginTop: 4 },
  chip: { fontSize: 11, fontWeight: '700', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, overflow: 'hidden' },
  bt: { minHeight: 36, borderRadius: 18, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  btTxt: { fontSize: 14, fontWeight: '600' },
});
