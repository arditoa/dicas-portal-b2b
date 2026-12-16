// 16/12/2026 — "Próximos rolês" da Home (nasceu como "Eventos Recomendados"): no tamanho do Globoplay (pedido da Andrea): 3 cartazes
// inteiros e um pedaço do 4º. O flyer 4:5 aparece sem corte e a data/hora fica na faixa do rodapé do cartaz. Embaixo: nome,
// local · bairro, público · estilo e entrada (só o que a casa informou). Com 1 ou 2 eventos,
// o último espaço vira o atalho "Ver agenda completa", para não sobrar vazio.
// Regra de quem entra e em que ordem: lib/eventosRecomendados.ts. Aparece com 1 evento ou mais.
import { Feather } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { TITULO_SECAO } from '../../constants/theme';
import { entradaCurta, estiloCurto, EventoBase, montarRecomendados, publicoCurto, quandoCurto } from '../../lib/eventosRecomendados';
import { tituloBonito } from '../../lib/nomeBonito';
import { supabase } from '../../lib/supabase';
import { formatarNome } from '../../lib/texto';
import { buscarIdsFundadores, registrarVitrine } from '../../lib/vitrine';
import { COR } from './tema';

export const FAIXA = 28; // rodapé do cartaz com a data/hora
const GAP = 10;
const SECAO = 'home:recomendados';

type Evento = EventoBase & {
  titulo: string;
  onde_nome?: string | null;
  onde_bairro?: string | null;
  entrada_centavos?: number | null;
  tags?: string[] | null;
  estilos_musicais?: string[] | null;
  publico_tags?: string[] | null;
  listas_vip?: { ativa: boolean }[] | null;
  locais: (NonNullable<EventoBase['locais']> & { nome: string; cidade: string | null; bairro: string | null; bairro_exibicao: string | null }) | null;
};

const norm = (c?: string | null) => (c || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

async function lerEventos(): Promise<Evento[]> {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const { data, error } = await supabase
    .from('eventos')
    .select('id, titulo, data_inicio, data_fim, foto_capa_url, plano_destaque, destaque_secao_fixada, destaque_secoes, destaque_ate, destaque_inicio, local_id, onde_nome, onde_bairro, entrada_centavos, tags, estilos_musicais, publico_tags, listas_vip(ativa), locais(nome, cidade, bairro, bairro_exibicao, categoria, plano_comercial, plano_comercial_status)')
    .eq('status', 'aprovado')
    // Mesmo recorte da aba Eventos: de hoje em diante, ou já começou e ainda não terminou.
    .or(`data_inicio.gte.${hoje.toISOString()},data_fim.gte.${new Date().toISOString()}`)
    .order('data_inicio', { ascending: true })
    .limit(200);
  if (error) throw error;
  return (data || []) as unknown as Evento[];
}

// Local · bairro. Sem repetir o nome do evento; a cidade só entra quando não há nem local nem bairro para mostrar.
function ondeFica(ev: Evento): string {
  const nome = ev.onde_nome || ev.locais?.nome || '';
  const bairro = ev.onde_nome ? ev.onde_bairro : ev.locais?.bairro_exibicao || ev.locais?.bairro;
  return [norm(nome) === norm(ev.titulo) ? '' : formatarNome(nome), bairro].filter(Boolean).join(' · ') || ev.locais?.cidade || '';
}

// 16/12 — um tamanho só para os cartazes da Home (Eventos recomendados e Em alta): 3 inteiros e um pedaço do 4º.
// 393 de tela → 112 (igual ao Globoplay). Em tela larga (tablet/web) não passa de 132.
export const larguraCartaz = (tela: number) => Math.min(132, Math.round((tela - 16 - 3 * GAP) / 3.1));

export default function FileiraEventos({ cidade, jaEmHoje, onAbrir, onVerTudo }: {
  cidade?: string | null; jaEmHoje: string[]; onAbrir: (id: string) => void; onVerTudo: () => void;
}) {
  const { width } = useWindowDimensions();
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [fundadores, setFundadores] = useState<Set<string>>(new Set());
  const vistos = useRef<Set<string>>(new Set());
  useEffect(() => {
    let vivo = true;
    Promise.all([lerEventos(), buscarIdsFundadores()])
      .then(([evs, ids]) => { if (vivo) { setFundadores(new Set(ids)); setEventos(evs); } })
      .catch(() => {}); // sem internet, a fileira só não aparece
    return () => { vivo = false; };
  }, []);

  const lista = useMemo(() => {
    const alvo = norm(cidade);
    const daCidade = eventos.filter((ev) => !alvo || !ev.locais?.cidade || norm(ev.locais.cidade) === alvo);
    return montarRecomendados(daCidade, fundadores, new Set(jaEmHoje));
  }, [eventos, fundadores, cidade, jaEmHoje]);

  // Preço: lote mais barato à venda no app; sem lote, vale a entrada informada pela casa (mesma regra da aba Eventos).
  const [lotes, setLotes] = useState<Record<string, number>>({});
  const idsLista = lista.map((ev) => ev.id).join(',');
  useEffect(() => {
    if (!idsLista) return;
    let vivo = true;
    void (supabase.from('ingresso_lotes') as any).select('evento_id, preco_centavos').in('evento_id', idsLista.split(',')).eq('ativo', true).eq('cortesia', false)
      .then(({ data }: { data: { evento_id: string; preco_centavos: number }[] | null }) => {
        if (!vivo || !data) return;
        const m: Record<string, number> = {};
        for (const l of data) if (l.preco_centavos > 0 && (m[l.evento_id] === undefined || l.preco_centavos < m[l.evento_id])) m[l.evento_id] = l.preco_centavos;
        setLotes(m);
      }, () => {});
    return () => { vivo = false; };
  }, [idsLista]);

  const larg = larguraCartaz(width);
  const altFlyer = Math.round(larg * 1.25);
  const medir = (ate: number) => {
    for (const ev of lista.slice(0, ate)) {
      if (vistos.current.has(ev.id)) continue;
      vistos.current.add(ev.id);
      if (ev.local_id) registrarVitrine(ev.local_id, SECAO, 'exibicao');
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { medir(2); }, [lista]);

  if (!lista.length) return null;
  return (
    <View style={s.bloco}>
      <View style={s.cab}>
        <Text style={s.titulo} numberOfLines={1} accessibilityRole="header">Próximos rolês</Text>
        <Pressable onPress={onVerTudo} hitSlop={10} accessibilityRole="button" accessibilityLabel="Ver tudo: Próximos rolês">
          <Text style={s.verTudo}>Ver tudo</Text>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: GAP }}
        scrollEventThrottle={64} onScroll={(e) => medir(Math.floor((e.nativeEvent.contentOffset.x + width - 16) / (larg + GAP)))}>
        {lista.map((ev) => {
          const titulo = tituloBonito(ev.titulo);
          const quando = quandoCurto(ev);
          const onde = ondeFica(ev);
          const perfil = publicoCurto(ev);
          const estilo = estiloCurto(ev);
          const entrada = entradaCurta(ev, lotes[ev.id], !!ev.listas_vip?.some((l) => l.ativa));
          return (
            <Pressable key={ev.id} style={({ pressed }) => [{ width: larg }, pressed && { opacity: 0.85 }]} accessibilityRole="button"
              accessibilityLabel={[titulo, quando, onde, perfil, estilo, entrada].filter(Boolean).join(', ')}
              onPress={() => { if (ev.local_id) registrarVitrine(ev.local_id, SECAO, 'clique'); onAbrir(ev.id); }}>
              <View style={[s.cartaz, { width: larg, height: altFlyer + FAIXA }]}>
                <View style={[s.flyer, { width: larg, height: altFlyer }]}>
                  {ev.foto_capa_url
                    ? <Image source={{ uri: ev.foto_capa_url }} style={{ width: larg, height: altFlyer }} resizeMode="cover" />
                    : <Feather name="music" size={28} color="rgba(255,255,255,0.55)" />}
                </View>
                <View style={s.faixa}>
                  <Text style={s.quando} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1}>{quando}</Text>
                </View>
              </View>
              <Text style={s.nome} numberOfLines={1}>{titulo}</Text>
              {!!onde && <Text style={s.onde} numberOfLines={1}>{onde}</Text>}
              {!!perfil && <Text style={s.perfil} numberOfLines={1}>{perfil}</Text>}
              {!!estilo && <Text style={s.onde} numberOfLines={1}>{estilo}</Text>}
              {!!entrada && <Text style={s.entrada} numberOfLines={1}>{entrada}</Text>}
            </Pressable>
          );
        })}
        {lista.length < 3 && (
          <Pressable onPress={onVerTudo} accessibilityRole="button" accessibilityLabel="Ver agenda completa"
            style={({ pressed }) => [s.agenda, { width: larg, height: altFlyer + FAIXA }, pressed && { opacity: 0.85 }]}>
            <Feather name="calendar" size={22} color="#FF4FA3" />
            <Text style={s.agendaTxt}>Ver agenda completa</Text>
          </Pressable>
        )}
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
  faixa: { height: FAIXA, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  quando: { color: '#FF8AC4', fontSize: 11, fontWeight: '800' },
  nome: { color: '#FFFFFF', fontSize: 13, fontWeight: '700', marginTop: 7 },
  onde: { color: '#A0A0B2', fontSize: 11.5, marginTop: 2 },
  perfil: { color: '#C9B6F2', fontSize: 11.5, lineHeight: 15, fontWeight: '600', marginTop: 2 },
  entrada: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700', marginTop: 2 },
  agenda: { borderRadius: 12, borderWidth: 1, borderColor: '#2E2B3D', backgroundColor: '#161520', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 10 },
  agendaTxt: { color: '#FFFFFF', fontSize: 12.5, lineHeight: 16, fontWeight: '600', textAlign: 'center' },
});
