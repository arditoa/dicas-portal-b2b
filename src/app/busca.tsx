// Rodada 69 — tela de busca (aberta pela barra "Pra onde vamos hoje?" da Home).
//   Sem texto: buscas recentes (salvas no aparelho), sugestões, buscas
//   populares e a cidade da busca ("Buscando em São Paulo · Alterar").
//   Com texto: resultados por tipo — Todos | Lugares | Eventos | Roteiros —
//   com "Ver todos" em cada bloco.
// A busca roda no próprio app sobre os locais aprovados da cidade, os
// eventos dos próximos dias e os roteiros publicados (nome, categoria,
// subcategoria, bairro, descrição e tags), sem acento e sem maiúsculas.
// dez/2026 (B9) — desenho "Busca": campo com borda rosa e "Cancelar", "Buscando em <cidade> · Alterar", abas
// Todos · Lugares · Eventos · Roteiros, "Hoje com <termo>" (agenda dos bares e festas de hoje), lugares em 3 tamanhos
// de foto pela ordem comercial de sempre (ordenarLugaresBusca) com a linha rosa do dia e do cupom, roteiros no fim.
// Versão anterior: _to_delete/antes-dez-2026/src__app__busca.tsx
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CATEGORIA_REAL_LABEL } from '../lib/categorias';
import { carregarDestinos } from '../lib/destinos';
import { pesoRotacaoSemanal } from '../lib/destaque';
import { formatarNome } from '../lib/texto';
import { abertoAgora, fechaAs } from '../lib/horario';
import { listarRoteiros, Roteiro, todasTags } from '../lib/roteiros';
import { supabase } from '../lib/supabase';
import { rotuloTag } from '../lib/taxonomia';
import { useRastrearTela } from '../lib/usoTelas';
import * as Location from 'expo-location';
import { AgendaHoje, carregarHojeDaCidade, ExtraCasa, horaH, minutosDe } from '../components/busca/dadosHoje';
import { COR } from '../components/publico/tema';
import { useI18n } from '../lib/i18n';

type ItemHoje = { chave: string; minutos: number; hora: string; titulo: string; linha: string; rota: string };
function distKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = (x: number) => (x * Math.PI) / 180;
  const x = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

const CHAVE_RECENTES = 'dicas_buscas_recentes';
const POPULARES = [
  { texto: 'Karaokê', cor: '#FF4FA3' },
  { texto: 'Happy hour', cor: '#C4B5FD' },
  { texto: 'Drag show', cor: '#F5C451' },
  { texto: 'Rooftop', cor: '#34D399' },
  { texto: 'Praia LGBT+', cor: '#FF4FA3' },
  { texto: 'Gastronomia', cor: '#C4B5FD' },
];
const MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
const DIAS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
type Aba = 'todos' | 'lugares' | 'eventos' | 'roteiros';

const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function combina(q: string, ...campos: (string | null | undefined)[]) {
  const alvo = norm(campos.filter(Boolean).join(' '));
  return norm(q).split(/\s+/).filter(Boolean).every((p) => alvo.includes(p.replace(/s$/, '')));
}

// Regra comercial da ordem dos LUGARES na busca (mesma lógica das listas de categoria):
//  1) nome igual ao que foi digitado (ou começando por ele, com 4+ letras): quem procura um lugar pelo nome o encontra primeiro;
//  2) até 5 Premium/Fundador ativos cujas 3 tags (plano "Top 5") casam com a busca, sorteados por semana;
//  3) Premium/Fundador, depois Intermediário, depois os demais (só plano com status ativo conta);
//  4) dentro de cada grupo, rodízio semanal, para não ser sempre o mesmo no topo.
function grupoPlanoBusca(l: { plano_comercial?: string | null; plano_comercial_status?: string | null }): number {
  if ((l.plano_comercial_status ?? 'ativo') !== 'ativo') return 3;
  switch (l.plano_comercial) {
    case 'fundador':
    case 'premium':
      return 0;
    case 'intermediario':
      return 1;
    case 'starter':
      return 2;
    default:
      return 3;
  }
}
function ordenarLugaresBusca<T extends { id: string; nome?: string | null; tags?: string[] | null; plano_comercial?: string | null; plano_comercial_status?: string | null }>(q: string, lista: T[]): T[] {
  const alvo = norm(q).trim();
  const nomeForte = (l: T) => {
    const n = norm(l.nome || '').trim();
    return n === alvo || (alvo.length >= 4 && n.startsWith(alvo));
  };
  const top5 = new Set(
    lista
      .filter((l) => grupoPlanoBusca(l) === 0 && (l.tags || []).some((t) => combina(q, t)))
      .sort((a, b) => pesoRotacaoSemanal(a.id) - pesoRotacaoSemanal(b.id))
      .slice(0, 5)
      .map((l) => l.id)
  );
  return lista.slice().sort(
    (a, b) =>
      Number(nomeForte(b)) - Number(nomeForte(a)) ||
      Number(top5.has(b.id)) - Number(top5.has(a.id)) ||
      grupoPlanoBusca(a) - grupoPlanoBusca(b) ||
      pesoRotacaoSemanal(a.id) - pesoRotacaoSemanal(b.id)
  );
}

export default function BuscaScreen() {
  useRastrearTela('busca');
  const router = useRouter();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ cidade?: string; q?: string }>();
  const inputRef = useRef<any>(null); // RN 0.88: TextInput deixou de ser classe

  const [texto, setTexto] = useState(params.q ? String(params.q) : '');
  const [buscado, setBuscado] = useState(params.q ? String(params.q) : '');
  const [cidade, setCidade] = useState<string>(params.cidade ? String(params.cidade) : 'São Paulo');
  const [cidades, setCidades] = useState<string[]>(['São Paulo']);
  const [escolhendoCidade, setEscolhendoCidade] = useState(false);
  const [recentes, setRecentes] = useState<string[]>([]);
  const [aba, setAba] = useState<Aba>('todos');

  const [carregando, setCarregando] = useState(false);
  const [locais, setLocais] = useState<any[]>([]);
  const [eventos, setEventos] = useState<any[]>([]);
  const [roteiros, setRoteiros] = useState<Roteiro[]>([]);
  const [baseCidade, setBaseCidade] = useState<string | null>(null);
  // dez/2026 (B9) — agenda de hoje da cidade e, por casa, o que rola hoje, o cupom do dia e o Nº do fundador.
  const [agendaHoje, setAgendaHoje] = useState<AgendaHoje[]>([]);
  const [extras, setExtras] = useState<Record<string, ExtraCasa>>({});
  // Distância sem pedir permissão: só a localização que o celular já liberou.
  const [posicao, setPosicao] = useState<{ lat: number; lng: number } | null>(null);
  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const p = await Location.getForegroundPermissionsAsync();
        if (p.status !== 'granted') return;
        const u = await Location.getLastKnownPositionAsync();
        if (vivo && u) setPosicao({ lat: u.coords.latitude, lng: u.coords.longitude });
      } catch {}
    })();
    return () => { vivo = false; };
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(CHAVE_RECENTES)
      .then((v) => v && setRecentes(JSON.parse(v)))
      .catch(() => {});
    carregarDestinos().then((d) => setCidades(Array.from(new Set(['São Paulo', ...d.map((x) => x.cidade)]))));
    setTimeout(() => inputRef.current?.focus(), 250);
  }, []);

  const salvarRecentes = (lista: string[]) => {
    setRecentes(lista);
    AsyncStorage.setItem(CHAVE_RECENTES, JSON.stringify(lista)).catch(() => {});
  };

  // Carrega a base da cidade uma vez por cidade (busca roda no aparelho)
  const carregarBase = async (c: string) => {
    if (baseCidade === c) return;
    setCarregando(true);
    try {
      const hoje = new Date();
      hoje.setHours(0, 0, 0, 0);
      const campos =
        'id, nome, categoria, subcategoria, descricao, bairro, bairro_exibicao, cidade, lat, lng, foto_capa_url, galeria_fotos, rating_media, rating_total, horario_funcionamento, tags, plano_comercial, plano_comercial_status';
      const [ls, ev, rt, hj] = await Promise.all([
        supabase.from('locais').select(campos).eq('status', 'aprovado').eq('cidade', c).limit(400),
        (async () => {
          const base = 'id, titulo, descricao, data_inicio, foto_capa_url, estilos_musicais, locais(nome, bairro, cidade)';
          let r: any = await supabase.from('eventos').select(`${base}, tags`).eq('status', 'aprovado').gte('data_inicio', hoje.toISOString()).order('data_inicio').limit(150);
          if (r.error) r = await supabase.from('eventos').select(base).eq('status', 'aprovado').gte('data_inicio', hoje.toISOString()).order('data_inicio').limit(150);
          return r;
        })(),
        listarRoteiros(),
        carregarHojeDaCidade(c).catch(() => ({ agenda: [], extras: {} })),
      ]);
      setLocais((ls.data as any[]) || []);
      setEventos(((ev.data as any[]) || []).filter((e) => !e.locais?.cidade || e.locais.cidade === c));
      setRoteiros(rt.roteiros.filter((r) => r.cidade === c));
      setAgendaHoje(hj.agenda);
      setExtras(hj.extras);
      setBaseCidade(c);
    } finally {
      setCarregando(false);
    }
  };

  const buscar = (q: string) => {
    const t = q.trim();
    setTexto(t);
    setBuscado(t);
    setAba('todos');
    if (!t) return;
    salvarRecentes([t, ...recentes.filter((r) => norm(r) !== norm(t))].slice(0, 6));
    carregarBase(cidade);
  };

  // 12/12/2026 — a base da cidade carrega já ao abrir a busca: a prévia "Hoje em <cidade>" aparece sem digitar nada.
  useEffect(() => {
    setBaseCidade(null);
    carregarBase(cidade);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cidade]);

  const resultados = useMemo(() => {
    if (!buscado) return { lugares: [], eventos: [], roteiros: [], hoje: [] as ItemHoje[] };
    const hojeChave = new Date().toDateString();
    const eventosAchados = eventos.filter((e) =>
      combina(buscado, e.titulo, e.descricao, e.locais?.nome, ...(e.tags || []).map(rotuloTag), ...(e.estilos_musicais || []))
    );
    // dez/2026 (B9) — "Hoje com <termo>": agenda dos bares e festas de hoje que casam com a busca, por horário.
    const hoje: ItemHoje[] = [
      ...agendaHoje
        .filter((a) => combina(buscado, a.titulo, a.descricao, a.casa))
        .map((a) => ({ chave: `a-${a.id}`, minutos: minutosDe(a.horario) ?? 9999, hora: horaH(a.horario), titulo: a.titulo, linha: `${a.casa} · agenda do bar`, rota: `/business/${a.local_id}` })),
      ...eventosAchados
        .filter((e) => new Date(e.data_inicio).toDateString() === hojeChave)
        .map((e) => {
          const d = new Date(e.data_inicio);
          return { chave: `e-${e.id}`, minutos: d.getHours() * 60 + d.getMinutes(), hora: `${d.getHours()}h${d.getMinutes() ? String(d.getMinutes()).padStart(2, '0') : ''}`, titulo: e.titulo, linha: `${e.locais?.nome || 'Local a confirmar'} · festa`, rota: `/evento/${e.id}` };
        }),
    ].sort((x, y) => x.minutos - y.minutos);
    return {
      lugares: ordenarLugaresBusca(
        buscado,
        locais.filter((l) =>
          combina(buscado, l.nome, l.subcategoria, CATEGORIA_REAL_LABEL[l.categoria], l.bairro, l.bairro_exibicao, l.descricao, ...(l.tags || []))
        )
      ),
      eventos: eventosAchados,
      roteiros: roteiros.filter((r) => combina(buscado, r.titulo, r.subtitulo, r.descricao, ...todasTags(r).map(rotuloTag))),
      hoje,
    };
  }, [buscado, locais, eventos, roteiros, agendaHoje]);
  // Prévia na tela inicial da busca: o que acontece hoje na cidade (agenda dos bares + festas), por horário.
  const hojeDaCidade = useMemo<ItemHoje[]>(() => {
    const hojeChave = new Date().toDateString();
    return [
      ...agendaHoje.map((a) => ({ chave: `a-${a.id}`, minutos: minutosDe(a.horario) ?? 9999, hora: horaH(a.horario), titulo: a.titulo, linha: `${a.casa} · agenda do bar`, rota: `/business/${a.local_id}` })),
      ...eventos
        .filter((e) => new Date(e.data_inicio).toDateString() === hojeChave)
        .map((e) => {
          const d = new Date(e.data_inicio);
          return { chave: `e-${e.id}`, minutos: d.getHours() * 60 + d.getMinutes(), hora: `${d.getHours()}h${d.getMinutes() ? String(d.getMinutes()).padStart(2, '0') : ''}`, titulo: e.titulo, linha: `${e.locais?.nome || 'Local a confirmar'} · festa`, rota: `/evento/${e.id}` };
        }),
    ].sort((x, y) => x.minutos - y.minutos);
  }, [agendaHoje, eventos]);
  const total = resultados.lugares.length + resultados.eventos.length + resultados.roteiros.length + resultados.hoje.length;

  const Cabecalho = ({ titulo, tipo, qtd }: { titulo: string; tipo?: Aba; qtd: number }) => (
    <View style={styles.blocoTopo}>
      <Text style={styles.secao}>{titulo.toUpperCase()}</Text>
      {aba === 'todos' && tipo && qtd > 3 ? (
        <TouchableOpacity onPress={() => setAba(tipo)} style={styles.verTodos} accessibilityRole="button" accessibilityLabel={`Ver todos: ${titulo}`}>
          <Text style={styles.link}>Ver todos</Text>
          <Feather name="chevron-right" size={14} color={COR.rosa} />
        </TouchableOpacity>
      ) : (
        <Text style={styles.dim}>{qtd}</Text>
      )}
    </View>
  );

  const limite = (n: number) => (aba === 'todos' ? n : 999);
  const distancia = (l: any): string | null => {
    if (!posicao || l.lat == null || l.lng == null) return null;
    const km = distKm(posicao, { lat: l.lat, lng: l.lng });
    if (km >= 200) return null; // outra cidade: não mostra
    return km < 1 ? `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m` : `${km.toFixed(1).replace('.', ',')} km`;
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Campo com borda rosa + Cancelar */}
      <View style={styles.topo}>
        <View style={styles.busca}>
          <Feather name="search" size={18} color={COR.rosa} />
          <TextInput
            ref={inputRef}
            value={texto}
            onChangeText={(v) => {
              setTexto(v);
              if (!v) setBuscado('');
            }}
            onSubmitEditing={() => buscar(texto)}
            placeholder={t('home.busca')}
            placeholderTextColor={COR.fraco}
            style={styles.buscaInput}
            returnKeyType="search"
            autoCorrect={false}
            keyboardAppearance="dark"
            accessibilityLabel="Buscar"
          />
          {!!texto && (
            <TouchableOpacity onPress={() => { setTexto(''); setBuscado(''); inputRef.current?.focus(); }} style={styles.limpar} accessibilityRole="button" accessibilityLabel="Limpar a busca">
              <Feather name="x" size={18} color={COR.detalhe} />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity onPress={() => router.back()} style={styles.cancelar} accessibilityRole="button">
          <Text style={styles.cancelarTxt}>Cancelar</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.cidadeLinha}>
        <Text style={styles.cidadeTxt}>
          Buscando em <Text style={{ fontWeight: '700', color: COR.texto }}>{cidade}</Text> ·{' '}
        </Text>
        <TouchableOpacity onPress={() => setEscolhendoCidade(true)} style={styles.alterar} accessibilityRole="button" accessibilityLabel={`Alterar a cidade da busca, agora ${cidade}`}>
          <Text style={styles.link}>Alterar</Text>
        </TouchableOpacity>
      </View>

      {!buscado ? (
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: insets.bottom + 30 }} keyboardShouldPersistTaps="handled">
          {recentes.length > 0 && (
            <>
              <View style={styles.blocoTopo}>
                <Text style={styles.secao}>Buscas recentes</Text>
                <TouchableOpacity onPress={() => salvarRecentes([])} style={styles.verTodos} accessibilityRole="button">
                  <Text style={styles.link}>Limpar tudo</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.grupo}>
                {recentes.map((r, i) => (
                  <TouchableOpacity key={r} style={[styles.linha, i < recentes.length - 1 && styles.linhaBorda]} onPress={() => buscar(r)} accessibilityRole="button">
                    <Feather name="clock" size={16} color={COR.detalhe} />
                    <Text style={styles.linhaTxt}>{r}</Text>
                    <TouchableOpacity onPress={() => salvarRecentes(recentes.filter((x) => x !== r))} style={styles.limpar} accessibilityRole="button" accessibilityLabel={`Remover ${r} das recentes`}>
                      <Feather name="x" size={16} color={COR.fraco} />
                    </TouchableOpacity>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          {/* 12/12/2026 — no lugar do atalho "O que fazer hoje" (abria a lista antiga): o que rola hoje já aqui. */}
          {hojeDaCidade.length > 0 && (
            <>
              <View style={[styles.blocoTopo, { marginTop: 18 }]}>
                <Text style={styles.secao}>Hoje em {cidade}</Text>
                <TouchableOpacity onPress={() => router.push('/secao/hoje' as any)} style={styles.verTodos} accessibilityRole="button" accessibilityLabel="Ver tudo de hoje">
                  <Text style={styles.link}>Ver tudo</Text>
                  <Feather name="chevron-right" size={14} color={COR.rosa} />
                </TouchableOpacity>
              </View>
              <View style={styles.grupo}>
                {hojeDaCidade.slice(0, 4).map((h, i, arr) => (
                  <TouchableOpacity key={h.chave} style={[styles.hojeLinha, i < arr.length - 1 && styles.linhaBorda]} onPress={() => router.push(h.rota as any)} accessibilityRole="button" accessibilityLabel={`${h.hora || 'Hoje'}, ${h.titulo}. ${h.linha}`}>
                    <Text style={styles.hojeHora}>{h.hora || 'Hoje'}</Text>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.hojeTitulo} numberOfLines={1}>{h.titulo}</Text>
                      <Text style={styles.hojeCasa} numberOfLines={1}>{h.linha}</Text>
                    </View>
                    <Feather name="chevron-right" size={18} color={COR.fraco} />
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          <Text style={[styles.secao, { marginTop: 18, marginBottom: 8 }]}>Mais para explorar</Text>
          <View style={styles.grupo}>
            {[
              ...(hojeDaCidade.length === 0 ? [{ txt: 'Ver o que fazer hoje', icone: 'calendar', cor: COR.rosa, ir: () => router.push('/secao/hoje' as any) }] : []),
              { txt: 'Lugares perto de você', icone: 'map-pin', cor: COR.verde, ir: () => router.push('/(tabs)/explore') },
              { txt: 'Eventos neste fim de semana', icone: 'music', cor: '#F59E0B', ir: () => router.push('/(tabs)/events') },
              { txt: 'Roteiros LGBT+', icone: 'map', cor: COR.roxo, ir: () => router.push({ pathname: '/roteiros' as any, params: { destino: cidade } }) },
            ].map((s, i, arr) => (
              <TouchableOpacity key={s.txt} style={[styles.linha, i < arr.length - 1 && styles.linhaBorda]} onPress={s.ir} accessibilityRole="button">
                <View style={[styles.linhaIcone, { backgroundColor: s.cor }]}><Feather name={s.icone as any} size={15} color="#FFF" /></View>
                <Text style={styles.linhaTxt}>{s.txt}</Text>
                <Feather name="chevron-right" size={18} color={COR.fraco} />
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.secao, { marginTop: 18 }]}>Buscas populares</Text>
          <View style={styles.chips}>
            {POPULARES.map((p) => (
              <TouchableOpacity key={p.texto} style={styles.chipPop} onPress={() => buscar(p.texto)} accessibilityRole="button">
                <Text style={[styles.chipPopTxt, { color: p.cor }]}>{p.texto}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 30 }} keyboardShouldPersistTaps="handled">
          {/* Abas Todos · Lugares · Eventos · Roteiros */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.abas}>
            {([
              ['todos', 'Todos'],
              ['lugares', 'Lugares'],
              ['eventos', 'Eventos'],
              ['roteiros', 'Roteiros'],
            ] as [Aba, string][]).map(([id, rot]) => {
              const on = aba === id;
              return (
                <TouchableOpacity key={id} style={[styles.aba, on && styles.abaAtiva]} onPress={() => setAba(id)} accessibilityRole="tab" accessibilityState={{ selected: on }}>
                  <Text style={[styles.abaTxt, on && { color: '#1C1530' }]}>{rot}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {carregando ? (
            <ActivityIndicator color={COR.rosa} style={{ marginTop: 30 }} />
          ) : total === 0 ? (
            <View style={styles.vazio}>
              <Feather name="search" size={22} color={COR.detalhe} />
              <Text style={styles.vazioTxt}>Nada encontrado para “{buscado}” em {cidade}. Tente outra palavra ou outra cidade.</Text>
            </View>
          ) : (
            <>
              {/* Hoje com <termo> — só em Todos, primeiro */}
              {aba === 'todos' && resultados.hoje.length > 0 && (
                <View style={styles.bloco}>
                  <Cabecalho titulo={`Hoje com ${buscado}`} qtd={resultados.hoje.length} />
                  <View style={styles.grupo}>
                    {resultados.hoje.slice(0, 6).map((h, i, arr) => (
                      <TouchableOpacity key={h.chave} style={[styles.hojeLinha, i < arr.length - 1 && styles.linhaBorda]} onPress={() => router.push(h.rota as any)} accessibilityRole="button" accessibilityLabel={`${h.hora || 'Hoje'}, ${h.titulo}. ${h.linha}`}>
                        <Text style={styles.hojeHora}>{h.hora || 'Hoje'}</Text>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={styles.hojeTitulo} numberOfLines={1}>{h.titulo}</Text>
                          <Text style={styles.hojeCasa} numberOfLines={1}>{h.linha}</Text>
                        </View>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}

              {/* Lugares: foto grande (Premium/Fundador), média (Intermediário), pequena (demais) — ordem comercial de sempre */}
              {(aba === 'todos' || aba === 'lugares') && resultados.lugares.length > 0 && (
                <View style={styles.bloco}>
                  <Cabecalho titulo="Lugares" tipo="lugares" qtd={resultados.lugares.length} />
                  {resultados.lugares.slice(0, limite(5)).map((l, i, arr) => {
                    const grupo = grupoPlanoBusca(l);
                    const tam = grupo === 0 ? 64 : grupo === 1 ? 52 : 44;
                    const foto = l.foto_capa_url || l.galeria_fotos?.[0];
                    const ex = extras[l.id] || {};
                    const aberto = abertoAgora(l);
                    const tipo = l.subcategoria || CATEGORIA_REAL_LABEL[l.categoria];
                    const info = [tipo, l.bairro_exibicao || l.bairro, distancia(l)].filter(Boolean).join(' · ');
                    const extra = [ex.agenda, grupo <= 1 ? ex.cupom : null].filter(Boolean).join(' · ');
                    return (
                      <TouchableOpacity
                        key={l.id}
                        style={[styles.lugar, i < arr.length - 1 && styles.lugarBorda]}
                        onPress={() => router.push(`/business/${l.id}` as any)}
                        activeOpacity={0.85}
                        accessibilityRole="button"
                        accessibilityLabel={[formatarNome(l.nome), ex.numero ? `Fundador número ${ex.numero}` : null, info, aberto ? 'Aberto agora' : null, extra].filter(Boolean).join('. ')}
                      >
                        {foto ? (
                          <Image source={{ uri: foto }} style={[styles.lugarFoto, { width: tam, height: tam }]} />
                        ) : (
                          <View style={[styles.lugarFoto, styles.semFoto, { width: tam, height: tam }]}><Feather name="map-pin" size={18} color={COR.rosa} /></View>
                        )}
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Text style={styles.lugarNome} numberOfLines={1}>{formatarNome(l.nome)}</Text>
                            {!!ex.numero && <Text style={styles.numero}>Nº {String(ex.numero).padStart(2, '0')}</Text>}
                          </View>
                          <Text style={styles.lugarInfo} numberOfLines={1}>
                            {info}
                            {aberto ? <Text style={{ color: COR.verde }}>{info ? ' · ' : ''}Aberto{fechaAs(l) ? ` até ${fechaAs(l)}` : ''}</Text> : null}
                          </Text>
                          {!!extra && <Text style={styles.lugarExtra} numberOfLines={1}>{extra}</Text>}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              {(aba === 'todos' || aba === 'eventos') && resultados.eventos.length > 0 && (
                <View style={styles.bloco}>
                  <Cabecalho titulo="Eventos" tipo="eventos" qtd={resultados.eventos.length} />
                  {resultados.eventos.slice(0, limite(3)).map((e) => {
                    const d = new Date(e.data_inicio);
                    return (
                      <TouchableOpacity key={e.id} style={styles.evento} onPress={() => router.push(`/evento/${e.id}` as any)} activeOpacity={0.88} accessibilityRole="button">
                        <View style={styles.data}>
                          <Text style={styles.dataDia}>{DIAS[d.getDay()]}</Text>
                          <Text style={styles.dataNum}>{String(d.getDate()).padStart(2, '0')}</Text>
                          <Text style={styles.dataMes}>{MESES[d.getMonth()]}</Text>
                        </View>
                        {e.foto_capa_url ? <Image source={{ uri: e.foto_capa_url }} style={styles.eventoFoto} /> : <View style={[styles.eventoFoto, styles.semFoto]}><Feather name="music" size={18} color={COR.rosa} /></View>}
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={styles.lugarNome} numberOfLines={2}>{e.titulo}</Text>
                          <Text style={styles.lugarInfo} numberOfLines={1}>
                            {d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                            {e.locais?.nome ? ` · ${e.locais.nome}` : ''}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              {/* Roteiros no fim */}
              {(aba === 'todos' || aba === 'roteiros') && resultados.roteiros.length > 0 && (
                <View style={styles.bloco}>
                  <Cabecalho titulo="Roteiros" tipo="roteiros" qtd={resultados.roteiros.length} />
                  <View style={{ gap: 8 }}>
                    {resultados.roteiros.slice(0, limite(3)).map((r) => (
                      <TouchableOpacity key={r.id} style={styles.roteiro} onPress={() => router.push(`/roteiro/${r.slug}` as any)} activeOpacity={0.88} accessibilityRole="button">
                        {r.foto_url ? <Image source={{ uri: r.foto_url }} style={styles.roteiroFoto} /> : <View style={[styles.roteiroFoto, styles.semFoto]}><Feather name="map" size={18} color={COR.rosa} /></View>}
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={styles.lugarNome} numberOfLines={2}>{r.titulo}</Text>
                          <Text style={styles.lugarInfo} numberOfLines={1}>{['Dicas Trip', r.cidade, r.duracao_texto].filter(Boolean).join(' · ')}</Text>
                        </View>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}
            </>
          )}
        </ScrollView>
      )}

      <Modal visible={escolhendoCidade} transparent animationType="fade" onRequestClose={() => setEscolhendoCidade(false)}>
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setEscolhendoCidade(false)} accessibilityLabel="Fechar">
          <TouchableOpacity activeOpacity={1} style={styles.sheet}>
            <Text style={styles.secao}>BUSCAR EM QUAL CIDADE?</Text>
            <ScrollView style={{ maxHeight: 360, marginTop: 8 }}>
              {cidades.map((c) => (
                <TouchableOpacity key={c} style={styles.opcao} onPress={() => { setCidade(c); setEscolhendoCidade(false); }} accessibilityRole="button" accessibilityState={{ selected: c === cidade }}>
                  <Text style={[styles.linhaTxt, c === cidade && { color: COR.rosa, fontWeight: '800' }]}>{c}</Text>
                  {c === cidade && <Feather name="check" size={16} color={COR.rosa} />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COR.fundo },
  topo: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 8 },
  busca: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, borderRadius: 24, borderWidth: 1.5, borderColor: COR.rosa, backgroundColor: COR.cartao, paddingLeft: 14, paddingRight: 4 },
  buscaInput: { flex: 1, color: COR.texto, fontSize: 16, outlineStyle: 'none' } as any,
  limpar: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  cancelar: { minHeight: 44, justifyContent: 'center' },
  cancelarTxt: { color: COR.rosa, fontSize: 15, fontWeight: '600' },
  cidadeLinha: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 22, marginTop: 2 },
  cidadeTxt: { color: COR.detalhe, fontSize: 13 },
  alterar: { minHeight: 36, justifyContent: 'center' },
  secao: { color: COR.detalhe, fontSize: 13, letterSpacing: 0.4, flexShrink: 1 },
  link: { color: COR.rosa, fontSize: 13, fontWeight: '700' },
  verTodos: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 36 },
  dim: { color: COR.detalhe, fontSize: 13 },
  blocoTopo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, marginHorizontal: 2, gap: 8 },
  grupo: { backgroundColor: COR.cartao, borderRadius: 16, overflow: 'hidden' },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 50 },
  linhaBorda: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COR.separador },
  linhaIcone: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  linhaTxt: { flex: 1, color: COR.texto, fontSize: 15 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chipPop: { backgroundColor: COR.cartao, borderRadius: 999, paddingHorizontal: 16, minHeight: 40, justifyContent: 'center' },
  chipPopTxt: { fontSize: 14, fontWeight: '700' },
  abas: { gap: 6, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4 },
  aba: { height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: COR.cartao, justifyContent: 'center' },
  abaAtiva: { backgroundColor: '#FFFFFF' },
  abaTxt: { color: '#DCD5E8', fontSize: 14, fontWeight: '700' },
  bloco: { paddingHorizontal: 16, marginTop: 18 },
  hojeLinha: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 58, paddingVertical: 8 },
  hojeHora: { width: 48, color: '#FF8AC4', fontSize: 14, fontWeight: '800' },
  hojeTitulo: { color: COR.texto, fontSize: 15, fontWeight: '700' },
  hojeCasa: { color: COR.detalhe, fontSize: 12, marginTop: 2 },
  lugar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  lugarBorda: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#241B38' },
  lugarFoto: { borderRadius: 12, backgroundColor: COR.cartao },
  semFoto: { backgroundColor: '#241B38', alignItems: 'center', justifyContent: 'center' },
  lugarNome: { color: COR.texto, fontSize: 16, fontWeight: '700', flexShrink: 1 },
  numero: { color: COR.dourado, fontSize: 11, fontWeight: '700' },
  lugarInfo: { color: COR.detalhe, fontSize: 13, marginTop: 2 },
  lugarExtra: { color: '#FF8AC4', fontSize: 12, fontWeight: '600', marginTop: 2 },
  evento: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: COR.cartao, borderRadius: 16, padding: 10, marginBottom: 8 },
  data: { width: 46, alignItems: 'center', borderRadius: 10, backgroundColor: COR.fundo, paddingVertical: 6 },
  dataDia: { color: COR.rosa, fontSize: 10, fontWeight: '800' },
  dataNum: { color: COR.rosa, fontSize: 18, fontWeight: '900' },
  dataMes: { color: COR.detalhe, fontSize: 10, fontWeight: '700' },
  eventoFoto: { width: 56, height: 56, borderRadius: 10 },
  roteiro: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, backgroundColor: COR.cartao },
  roteiroFoto: { width: 44, height: 44, borderRadius: 12 },
  vazio: { alignItems: 'center', gap: 10, margin: 16, padding: 20, borderRadius: 16, backgroundColor: COR.cartao },
  vazioTxt: { color: COR.detalhe, fontSize: 13, textAlign: 'center', lineHeight: 19 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: COR.cartao, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, paddingBottom: 32 },
  opcao: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COR.separador },
});
