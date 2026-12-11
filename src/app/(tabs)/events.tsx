import { BotaoMenuTela } from '../../components/CabecalhoTela';
import BotaoPrincipal from '../../components/publico/BotaoPrincipal';
import { tituloBonito } from '../../lib/nomeBonito';
import TopoApp from '../../components/TopoApp';
import { useCidadeAtual } from '../../hooks/useCidadeAtual';
import SubcategoriaBanners, { GrupoSub } from '../../components/SubcategoriaBanners';
import VitrineCategoria, { LocalVitrine } from '../../components/VitrineCategoria';
import { CAMPOS_LOCAL } from '../../components/ListaPadrao';
import { normTxt, SUBCATEGORIAS, useSubcategorias } from '../../lib/subcategorias';
import { EstadoSubcategorias, buscarEstadoSubcategorias, buscarSubcategoriasDesligadas, buscarIdsFundadores, buscarVagas } from '../../lib/vitrine';
import MarcaApp from '../../components/MarcaApp';
import { EuVouCompacto } from '../../components/EuVou';
import FaixaMarcas from '../../components/FaixaMarcas';
import { marcaDoItem, useMarcasAtivas } from '../../lib/marcas';
import * as Location from 'expo-location';
import SeloMarca from '../../components/SeloMarca';
import { AlvoEuVou, chaveDoAlvo, contar, Contagem } from '../../lib/euVou';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import FiltrosPilulas, { FiltroDef } from '../../components/FiltrosPilulas';
import { useLocation } from '../../hooks/useLocation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import FundoCidadeHome from '../../components/FundoCidadeHome';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '../../lib/authContext';
import { CATEGORIAS, SUBTITULO_CATEGORIA } from '../../lib/categorias';
import { deveExibirGlow, estaFixadoEm } from '../../lib/destaque';
import { supabase } from '../../lib/supabase';
import { ESTILO_ALIAS, GRUPOS_EVENTO, LEGADO_EVENTO, PUBLICO_FESTA_CADASTRO, TAGS_EVENTO_AUTOMATICAS, rotuloTag, slugTag } from '../../lib/taxonomia';
import { useRastrearTela } from '../../lib/usoTelas';
import { useSlotHora } from '../../hooks/useSlotHora';
import { TITULO_SECAO } from '../../constants/theme';
import { BOTAO } from '../../components/ui/Botao';

const COLORS = {
  background: '#0B0B0E',
  card: '#161520',
  border: '#232230',
  textPrimary: '#FFFFFF',
  textSecondary: '#A0A0B2',
  textMuted: '#626274',
  pink: '#E1306C',
  purple: '#7E57C2',
  gold: '#FFD54F',
  green: '#4CAF7D',
};

// Rodada 63 — filtros com a taxonomia oficial (src/lib/taxonomia.ts).
// Eventos antigos (só com estilos_musicais/publico_tags do enum antigo)
// continuam aparecendo pelos equivalentes em LEGADO_EVENTO.
const GRUPO = (id: string) => GRUPOS_EVENTO.find((g) => g.id === id)!;
const GRUPOS_EXTRAS = ['ingresso', 'quando', 'estrutura', 'ambiente', 'classificacao'];

// Chips de TIPO de evento no topo da aba (pedido do time, nov/2026). Cada chip junta tags do cadastro.
const TIPOS_EVENTO_CHIPS: { id: string; rotulo: string; tags: string[]; musica: boolean }[] = [
  { id: 'festas', rotulo: 'Festas e baladas', tags: ['festa', 'balada', 'pool_party', 'pre_festa', 'after', 'bloco', 'carnaval'], musica: true },
  { id: 'shows', rotulo: 'Shows', tags: ['show', 'festival'], musica: true },
  { id: 'drag', rotulo: 'Drag shows', tags: ['drag_show'], musica: false },
  { id: 'teatro', rotulo: 'Teatro', tags: ['teatro', 'stand_up', 'performance'], musica: false },
  { id: 'danca', rotulo: 'Aulas de dança', tags: ['aula_de_danca', 'workshop'], musica: false },
  { id: 'cultura', rotulo: 'Cultura e encontros', tags: ['exposicao', 'cinema', 'feira', 'parada', 'encontro', 'networking', 'congresso', 'conferencia', 'gastronomia'], musica: false },
];

// 23/11: no carrossel "Em destaque" de Eventos, eventos do plano de casas de outras categorias (bares etc.) ocupam no máximo 4 vagas.
const MAX_OUTRAS_CATEGORIAS = 4;
// 23/11: agenda dos bares fica numa faixa separada, depois das festas, com 6 por vez e "Ver mais".
const AGENDA_POR_VEZ = 6;

// Filtro "Perto" da entrada (mesmos raios das categorias).
// Filtros do topo da aba Eventos (nov/2026)
const QUANDO: Record<string, FiltroData> = { Amanhã: 'amanha', 'Fim de semana': 'fds', 'Próximos 7 dias': 'semana' };
const ENTRADA: Record<string, string> = { Grátis: 'gratis', 'Até R$30': 'ate30', 'Lista VIP': 'vip' };
const RAIOS_KM: Record<string, number> = { 'Até 1 km': 1, 'Até 3 km': 3, 'Até 5 km': 5, 'Até 10 km': 10, 'Até 25 km': 25 };
function distanciaKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function eventoTem(ev: { tags?: string[] | null; estilos_musicais?: string[] | null; publico_tags?: string[] | null; listaVipAtiva?: any }, slug: string): boolean {
  if (ev.tags?.includes(slug)) return true;
  if ((ESTILO_ALIAS[slug] || []).some((a) => ev.tags?.includes(a))) return true;
  if (slug === 'lista_vip' && ev.listaVipAtiva) return true;
  const legado = LEGADO_EVENTO[slug];
  return !!legado && legado.some((l) => ev.estilos_musicais?.includes(l) || ev.publico_tags?.includes(l));
}

// Rodada 39 — bug real encontrado: `calcularDateTag` sempre soube gerar a
// tag 'outro' (qualquer evento além do próximo fim de semana), mas
// NENHUM lugar da UI (nem os botões rápidos, nem esse modal) tinha uma
// opção que setasse `dateFilter` pra 'outro' — um evento aprovado com
// data futura "normal" (ex.: dentro de 3 semanas) ficava
// PERMANENTEMENTE inalcançável na tela, mesmo aparecendo certinho no
// banco. Reportado pela Andrea ("testei datas futuras mas não aparece no
// app, no Supabase aparecem os eventos"). Adicionada a opção que faltava.
const CALENDAR_DATES = [
  { id: 'hoje', label: 'Hoje', sub: 'Eventos acontecendo agora' },
  { id: 'amanha', label: 'Amanhã', sub: 'Agenda de amanhã' },
  { id: 'semana', label: 'Essa semana', sub: 'Eventos e agenda dos bares até domingo' },
  { id: 'fds', label: 'Este Fim de Semana', sub: 'Sábado & Domingo' },
  { id: 'proximo_fds', label: 'Próximo Fim de Semana', sub: 'Destaques futuros' },
  { id: 'outro', label: 'Mais pra Frente', sub: 'Depois do próximo fim de semana' },
];

const STATUS_SOLICITACAO_LABEL: Record<string, string> = {
  solicitada: 'Solicitação enviada — aguardando aprovação',
  aprovada: 'Aprovada! Seu nome está confirmado na lista',
  rejeitada: 'Solicitação não aprovada',
  cancelada: 'Solicitação cancelada',
  check_in: 'Check-in já feito na portaria',
};

const DIAS_SEMANA = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
];

type DateTag = 'hoje' | 'amanha' | 'fds' | 'proximo_fds' | 'outro';
// Rodada 126 — "Essa semana": de hoje até domingo. Junta os eventos da semana com a
// agenda que os bares sobem no portal B2B (public.agenda_semanal, migration 073).
// A agenda NÃO aparece no perfil do local — só aqui.
type FiltroData = DateTag | 'semana';

interface AgendaBar {
  id: string;
  local_id: string;
  dia_semana: number;
  data?: string | null; // YYYY-MM-DD; null = repete toda semana
  tipo?: string | null; // 'dia' | 'semana' (cartaz da semana inteira)
  titulo: string;
  descricao: string | null;
  horario?: string | null;
  foto_url: string | null;
  link: string | null;
  locais: { nome: string; bairro: string | null; cidade: string; lat?: number | null; lng?: number | null; plano_comercial?: string | null; plano_comercial_status?: string | null } | null;
}

const pad2 = (n: number) => String(n).padStart(2, '0');
const chaveDia = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

/** Hoje até o domingo desta semana (se hoje é domingo, só hoje). */
// Nov/2026 — "Essa semana" = próximos 7 dias (hoje + 6), como a agenda dos apps de festa: quem abre no domingo
// já vê a semana seguinte.
function diasDaSemanaAteDomingo(): Date[] {
  const h = new Date();
  const base = new Date(h.getFullYear(), h.getMonth(), h.getDate());
  return Array.from({ length: 7 }, (_, i) => new Date(base.getFullYear(), base.getMonth(), base.getDate() + i));
}

function segundaDestaSemana(): Date {
  const h = new Date();
  const base = new Date(h.getFullYear(), h.getMonth(), h.getDate());
  base.setDate(base.getDate() - ((base.getDay() + 6) % 7));
  return base;
}

// Fundador e Premium (ativos) aparecem primeiro dentro do dia.
// 03/12/2026 (Andrea) — ordem da agenda dos bares: Fundador e Premium juntos na frente, depois Intermediário, depois o resto.
// Dentro do mesmo nível a ordem gira de tempos em tempos (ordenarAgenda), para todo mundo do nível ter a vez na frente.
function rankPlanoAgenda(a: AgendaBar): number {
  if (a.locais?.plano_comercial_status !== 'ativo') return 2;
  if (a.locais?.plano_comercial === 'fundador' || a.locais?.plano_comercial === 'premium') return 0;
  if (a.locais?.plano_comercial === 'intermediario') return 1;
  return 2;
}

function rotuloDiaSemana(d: Date, indice: number): string {
  const dm = `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`;
  if (indice === 0) return `Hoje · ${DIAS_SEMANA[d.getDay()]}, ${dm}`;
  if (indice === 1) return `Amanhã · ${DIAS_SEMANA[d.getDay()]}, ${dm}`;
  return `${DIAS_SEMANA[d.getDay()]}, ${dm}`;
}

const urlSegura = (l: string) => (/^https?:\/\//i.test(l) ? l : `https://${l}`);

interface ListaVip {
  id: string;
  titulo: string;
  vagas_limite: number | null;
  vagas_ocupadas: number;
  ativa: boolean;
}

interface EventoRow {
  id: string;
  titulo: string;
  descricao: string | null;
  data_inicio: string;
  data_fim: string | null;
  estilos_musicais: string[];
  publico_tags: string[];
  tags?: string[] | null;
  foto_capa_url: string | null;
  plano_destaque: 'basico' | 'destaque' | 'vip';
  destaque_secao_fixada: string | null;
  destaque_secoes: string[] | null;
  destaque_ate: string | null;
  destaque_inicio?: string | null; // 157: começo da janela do destaque (termina no dia do evento)
  local_id: string | null;
  entrada_centavos?: number | null;
  ingressos_ativos?: boolean | null;
  link_ingresso?: string | null;
  locais: { nome: string; bairro: string | null; cidade: string; lat?: number | null; lng?: number | null; categoria?: string | null; plano_comercial?: string | null; plano_comercial_status?: string | null } | null;
  listas_vip: ListaVip[] | null;
}

interface EventItem extends EventoRow {
  dateTag: DateTag;
  listaVipAtiva: ListaVip | null;
}

function calcularDateTag(dataInicioISO: string): DateTag {
  const agora = new Date();
  const data = new Date(dataInicioISO);

  const inicioHoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
  const inicioData = new Date(data.getFullYear(), data.getMonth(), data.getDate());
  const diffDias = Math.round((inicioData.getTime() - inicioHoje.getTime()) / 86400000);

  if (diffDias === 0) return 'hoje';
  if (diffDias === 1) return 'amanha';

  const diaSemanaHoje = agora.getDay(); // 0 = domingo, 6 = sábado
  const diasAteSabado = (6 - diaSemanaHoje + 7) % 7;
  const diasAteDomingo = diasAteSabado + 1;

  if (diffDias >= diasAteSabado && diffDias <= diasAteDomingo) return 'fds';
  if (diffDias >= diasAteSabado + 7 && diffDias <= diasAteDomingo + 7) return 'proximo_fds';

  return 'outro';
}

function formatarDataEvento(dataInicioISO: string, tag: DateTag): string {
  const data = new Date(dataInicioISO);
  const hora = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  if (tag === 'hoje') return `Hoje • ${hora}`;
  if (tag === 'amanha') return `Amanhã • ${hora}`;
  return `${DIAS_SEMANA[data.getDay()]} • ${hora}`;
}

// Rodada 142 — agenda compacta: hora grande à esquerda, dia embaixo.
function horaCurta(iso: string): string {
  const d = new Date(iso);
  return d.getMinutes() ? `${d.getHours()}h${pad2(d.getMinutes())}` : `${d.getHours()}h`;
}
function diaCurto(iso: string, tag: DateTag): string {
  if (tag === 'hoje') return 'hoje';
  if (tag === 'amanha') return 'amanhã';
  const d = new Date(iso);
  return `${DIAS_SEMANA[d.getDay()].slice(0, 3).toLowerCase()} ${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`;
}

export default function EventsScreen() {
  useRastrearTela('eventos');
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const cidadeAtual = useCidadeAtual();
  const scrollYTela = useRef(new Animated.Value(0)).current; // 12/12/2026: fundo (foto da cidade/roxo) rola junto
  const { user, session } = useAuth();
  const isUserLogged = !!session;

  const { tipo: tipoInicial, agenda: agendaParam } = useLocalSearchParams<{ tipo?: string; agenda?: string }>();
  void tipoInicial;
  const [dateFilter, setDateFilter] = useState<FiltroData>('hoje');
  // 02/12/2026 — bolinha "Agenda dos bares": mostra só a programação dos bares (sem as festas).
  const [soAgenda, setSoAgenda] = useState(false);
  // Vindo de Bares › "Agenda dos bares": abre só com a programação dos bares.
  useEffect(() => { if (agendaParam === '1') { setSoAgenda(true); setVerTodaAgenda(true); } }, [agendaParam]);
  // 03/12/2026 — Termômetro › "Ver o que tem hoje": abre a aba já em "Hoje" (t muda a cada toque, para valer de novo)
  const { quando: quandoParam, t: toqueParam } = useLocalSearchParams<{ quando?: string; t?: string }>();
  useEffect(() => { if (quandoParam === 'hoje') { setDateFilter('hoje'); setVerTodaAgenda(false); } }, [quandoParam, toqueParam]);
  const [selectedTipo, setSelectedTipo] = useState<string | null>(null);
  const [selectedMusic, setSelectedMusic] = useState<string | null>(null);
  // Entrada: 'gratis' | 'ate30' | 'vip' (filtro do topo)
  const [selectedEntrada, setSelectedEntrada] = useState<string | null>(null);
  const [tipoChip, setTipoChip] = useState<string | null>(null);
  const [selectedPublic, setSelectedPublic] = useState<string | null>(null);
  const [filtrosExtras, setFiltrosExtras] = useState<string[]>([]);
  const [busca, setBusca] = useState('');
  const [selectedBairro, setSelectedBairro] = useState<string | null>(null);
  // Página do tipo (/eventos/[tipo]): abre ao tocar num ícone da aba Eventos, igual à Dicas Trip. Aqui ficam os filtros.
  const { tipo: tipoParam } = useLocalSearchParams<{ tipo?: string }>();
  const modoTipo = !!tipoParam;
  // Modo equipe › Festas › subcategoria: "Usar os banners da categoria" (padrão: sim). Desligado = só o que é da subcategoria.
  const [herdaFestas, setHerdaFestas] = useState(true);
  useEffect(() => { if (tipoParam) void buscarSubcategoriasDesligadas('festas').then((x) => setHerdaFestas(!x.has(`__herdar:${decodeURIComponent(String(tipoParam))}`))); }, [tipoParam]);
  // Filtro "Perto" da entrada (aba principal): raio escolhido; o GPS só é pedido quando a pessoa escolhe um raio.
  const [pertoSel, setPertoSel] = useState<string | undefined>(undefined);
  const maxDistancia = pertoSel ? RAIOS_KM[pertoSel] ?? 999 : 999;
  const { coords, loading: carregandoLocal } = useLocation(maxDistancia !== 999);
  const [selectedSub, setSelectedSub] = useState<string | null>(tipoParam ? decodeURIComponent(String(tipoParam)) : null);
  // Locais de festa/noite: alimentam o banner rotativo Premium da vitrine.
  const [locaisVitrine, setLocaisVitrine] = useState<LocalVitrine[]>([]);
  // 02/12/2026 — Agenda dos bares tem vitrine própria (dos BARES), sem os banners/patrocínio de Festas.
  const [locaisBares, setLocaisBares] = useState<LocalVitrine[]>([]);
  useEffect(() => {
    if (!soAgenda || locaisBares.length > 0) return;
    let vivo = true;
    (supabase.from('locais') as any).select(CAMPOS_LOCAL).eq('status', 'aprovado').eq('categoria', 'lugares').limit(500)
      .then((r: any) => { if (vivo && r?.data) setLocaisBares(r.data as LocalVitrine[]); });
    return () => { vivo = false; };
  }, [soAgenda, locaisBares.length]);
  const [subDesligadas, setSubDesligadas] = useState<Set<string>>(new Set());
  const [estadoSub, setEstadoSub] = useState<EstadoSubcategorias>({ breve: new Set(), ativas: new Set() });
  useEffect(() => {
    let vivo = true;
    (supabase.from('locais') as any)
      .select(CAMPOS_LOCAL)
      .eq('status', 'aprovado')
      .eq('categoria', 'eventos')
      .limit(500)
      .then(async (r: any) => {
        if (!vivo || !r?.data) return;
        const lista = r.data as LocalVitrine[];
        // Local de outra categoria que a equipe FIXOU numa vaga de banner de Festas (portal admin) também entra: fixar é escolha deliberada.
        try {
          const v = await buscarVagas('festas');
          const faltam = Object.values(v.premium).filter((id) => id && !lista.some((l) => l.id === id));
          if (faltam.length) {
            const { data: extras } = await (supabase.from('locais') as any).select(CAMPOS_LOCAL).eq('status', 'aprovado').in('id', faltam);
            if (extras) lista.push(...(extras as LocalVitrine[]));
          }
        } catch { /* segue só com os locais de Festas */ }
        // 02/12/2026 — regra da Andrea: destaque (banners da vitrine) só na categoria PRINCIPAL. Casas que têm Festas
        // como categoria extra não entram mais aqui sozinhas; continuam aparecendo pelas festas que publicam.
        // (Quem a equipe FIXOU numa vaga de Festas continua entrando — bloco acima.)
        if (vivo) setLocaisVitrine(lista);
      });
    buscarSubcategoriasDesligadas('festas').then((x) => { if (vivo) setSubDesligadas(x); });
    buscarEstadoSubcategorias('festas').then((x) => { if (vivo) setEstadoSub(x); });
    return () => { vivo = false; };
  }, []);
  const [showFiltrosModal, setShowFiltrosModal] = useState(false);
  // dez/2026 (B3) — pílula "Prove grátis": só festas com ação de marca no ar.
  const [soProve, setSoProve] = useState(false);
  const acoesMarca = useMarcasAtivas();
  // Distância nas listas: só com a localização que o celular já liberou (não pede permissão ao abrir a aba).
  const [posSilenciosa, setPosSilenciosa] = useState<{ latitude: number; longitude: number } | null>(null);
  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const p = await Location.getForegroundPermissionsAsync();
        if (p.status !== 'granted') return;
        const u = await Location.getLastKnownPositionAsync();
        if (vivo && u) setPosSilenciosa({ latitude: u.coords.latitude, longitude: u.coords.longitude });
      } catch {}
    })();
    return () => { vivo = false; };
  }, []);

  // Agenda dos bares (portal B2B e Modo parceiro): "Essa semana", e também "Hoje"/"Amanhã" (13/11).
  const [agendaBaresTodos, setAgendaBares] = useState<AgendaBar[]>([]);
  // 02/12/2026 — Eventos segue a cidade do usuário (ou a escolhida na Home). Sem cidade conhecida, mostra tudo.
  const alvoCidadeEv = normCidadeEv(cidadeAtual.cidade);
  const daCidade = (c?: string | null) => !alvoCidadeEv || !c || normCidadeEv(c) === alvoCidadeEv;
  const agendaBares = useMemo(() => agendaBaresTodos.filter((a: any) => daCidade(a.locais?.cidade)), [agendaBaresTodos, alvoCidadeEv]);
  // 09/12/2026 — banners e patrocínio da vitrine também seguem a cidade (Andrea, em Palmas, via festa de SP no banner).
  // Sem casa paga na cidade, a vitrine fica sem banner — não puxa casa de outra cidade.
  const locaisVitrineCidade = useMemo(() => locaisVitrine.filter((l: any) => daCidade(l.cidade)), [locaisVitrine, alvoCidadeEv]);
  const locaisBaresCidade = useMemo(() => locaisBares.filter((l: any) => daCidade(l.cidade)), [locaisBares, alvoCidadeEv]);
  const [diasAbertos, setDiasAbertos] = useState<Set<string>>(new Set()); // 03/12/2026: dias da agenda com "Ver todos" aberto
  const [verTodaAgenda, setVerTodaAgenda] = useState(false); // 23/11: "Nos bares" mostra 6 por vez
  const [cartazAberto, setCartazAberto] = useState<AgendaBar | null>(null);
  // Recarrega sempre que a aba Eventos ganha foco: o bar sobe a programação e ela aparece sem fechar o app.
  useFocusEffect(useCallback(() => {
    let vivo = true;
    (async () => {
      const seg = segundaDestaSemana();
      const dom = new Date(seg.getFullYear(), seg.getMonth(), seg.getDate() + 6);
      const BASE = 'id, local_id, dia_semana, titulo, descricao, foto_url, link, locais(nome, bairro, cidade, lat, lng, plano_comercial, plano_comercial_status, publico_tags)';
      const tabela = () => supabase.from('agenda_semanal') as any;
      let { data, error } = await tabela()
        .select(`${BASE}, data, tipo, horario`)
        .eq('ativo', true)
        .or(`data.is.null,and(data.gte.${chaveDia(seg)},data.lte.${chaveDia(dom)})`)
        .limit(400);
      // Sem a migration 073, cai nas colunas antigas (tudo vira "toda semana").
      if (error) ({ data, error } = await tabela().select(BASE).eq('ativo', true).limit(400));
      if (vivo && !error && data) setAgendaBares(data as AgendaBar[]);
    })();
    return () => { vivo = false; };
  }, []));

  const [eventsTodos, setEvents] = useState<EventItem[]>([]);
  const events = useMemo(() => eventsTodos.filter((ev: any) => daCidade(ev.locais?.cidade)), [eventsTodos, alvoCidadeEv]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [minhasSolicitacoes, setMinhasSolicitacoes] = useState<Record<string, string>>({});

  // Modais
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [selectedEventForList, setSelectedEventForList] = useState<EventItem | null>(null);
  const [acompanhantes, setAcompanhantes] = useState('0');
  const [submitting, setSubmitting] = useState(false);

  const carregarEventos = useCallback(async () => {
    setLoadingEvents(true);
    try {
      const inicioHoje = new Date();
      inicioHoje.setHours(0, 0, 0, 0);

      const CAMPOS =
        'id, titulo, descricao, data_inicio, data_fim, estilos_musicais, publico_tags, foto_capa_url, plano_destaque, destaque_secao_fixada, destaque_secoes, destaque_ate, local_id, locais(nome, bairro, cidade, lat, lng, categoria, plano_comercial, plano_comercial_status), listas_vip(id, titulo, vagas_limite, vagas_ocupadas, ativa)';
      const consultar = (campos: string) =>
        supabase
          .from('eventos')
          .select(campos)
          .eq('status', 'aprovado')
          // Começa hoje em diante OU já começou e ainda não terminou (evento de vários dias em andamento).
          .or(`data_inicio.gte.${inicioHoje.toISOString()},data_fim.gte.${new Date().toISOString()}`)
          .order('data_inicio', { ascending: true })
          .limit(80);
      // Coluna `tags` vem da migration 036; sem ela, segue com os campos antigos.
      let { data, error } = await consultar(`${CAMPOS}, tags, entrada_centavos, onde_nome, onde_bairro, ingressos_ativos, link_ingresso, destaque_inicio`); // janela do destaque: 157
      if (error) ({ data, error } = await consultar(`${CAMPOS}, tags, entrada_centavos, onde_nome, onde_bairro, ingressos_ativos, link_ingresso`)); // entrada e onde: migration 151
      if (error) ({ data, error } = await consultar(`${CAMPOS}, tags, ingressos_ativos, link_ingresso`));
      if (error) ({ data, error } = await consultar(`${CAMPOS}, tags`));
      if (error) ({ data, error } = await consultar(CAMPOS));

      if (error) throw error;

      const linhas = (data || []) as unknown as EventoRow[];
      const itens: EventItem[] = linhas.map((ev: any) => ({
        ...ev,
        // Festa em outro lugar (produtora): mostra o lugar da festa no lugar da casa de quem cadastrou.
        locais: ev.onde_nome ? { ...(ev.locais || {}), nome: ev.onde_nome, bairro: ev.onde_bairro || null, cidade: ev.locais?.cidade || '' } : ev.locais,
        // Em andamento (começou antes de hoje e ainda não acabou) conta como hoje.
        dateTag: new Date(ev.data_inicio) < inicioHoje && ev.data_fim && new Date(ev.data_fim) >= new Date() ? 'hoje' : calcularDateTag(ev.data_inicio),
        listaVipAtiva: (ev.listas_vip || []).find((l: ListaVip) => l.ativa) || null,
      }));

      setEvents(itens);

      // Carrega o status das minhas próprias solicitações, se estiver logado
      if (user?.id) {
        const listaIds = itens.map((ev) => ev.listaVipAtiva?.id).filter(Boolean) as string[];
        if (listaIds.length > 0) {
          const { data: minhas, error: errMinhas } = await supabase
            .from('listas_vip_solicitacoes')
            .select('lista_vip_id, status')
            .eq('user_id', user.id)
            .in('lista_vip_id', listaIds);

          if (!errMinhas && minhas) {
            const mapa: Record<string, string> = {};
            minhas.forEach((s: any) => {
              mapa[s.lista_vip_id] = s.status;
            });
            setMinhasSolicitacoes(mapa);
          }
        } else {
          setMinhasSolicitacoes({});
        }
      } else {
        setMinhasSolicitacoes({});
      }
    } catch (err) {
      console.error('Erro ao carregar eventos:', err);
    } finally {
      setLoadingEvents(false);
    }
  }, [user?.id]);

  useEffect(() => {
    carregarEventos();
  }, [carregarEventos]);

  // Rodada 41 — a agenda é cronológica por natureza (não faz sentido um
  // evento da semana que vem furar na frente do de hoje só porque
  // paga), então a única coisa que a fixação manual do /admin
  // ("evento_destaque") faz aqui é furar a fila DENTRO do mesmo filtro
  // de data já selecionado — o resto continua ordenado por data/hora
  // como sempre foi (.filter preserva a ordem, e o sort abaixo é
  // estável: só separa fixados do resto, sem embaralhar o restante).
  // Evento sem nenhuma etiqueta de tipo (cadastro antigo) conta como "Festas e baladas".
  const eventoDoTipoChip = (ev: EventItem, chipId: string): boolean => {
    const chip = TIPOS_EVENTO_CHIPS.find((c) => c.id === chipId);
    if (!chip) return true;
    if (chip.tags.some((t) => eventoTem(ev, t))) return true;
    if (chipId !== 'festas') return false;
    return !TIPOS_EVENTO_CHIPS.some((c) => c.tags.some((t) => eventoTem(ev, t)));
  };
  // Ícones de subcategoria de festa = tipo de evento (mesmos chips do cadastro). Cada evento entra no(s) tipo(s) das suas tags.
  const defsFestas = useSubcategorias('festas') || SUBCATEGORIAS.festas;
  const subsDoEvento = (ev: EventItem): string[] =>
    defsFestas
      .filter((d) => {
        const chip = TIPOS_EVENTO_CHIPS.find((c) => normTxt(c.rotulo) === d.chave);
        if (chip) return eventoDoTipoChip(ev, chip.id);
        // Subcategoria criada pela equipe (ex.: Festas afro): a festa entra quando tem a tag com o nome ou um sinônimo.
        return [d.chave, ...d.palavras].some((p) => !!p && (eventoTem(ev, p) || eventoTem(ev, p.replace(/\s+/g, '_')) || eventoTem(ev, p.replace(/\s+/g, '-'))));
      })
      .map((d) => d.chave);
  // Preço da festa: lote mais barato à venda no app (ingressos); senão, a entrada informada no cadastro (151).
  const [precoMin, setPrecoMin] = useState<Record<string, number>>({});
  const idsEventos = events.map((ev) => ev.id).join(',');
  useEffect(() => {
    const ids = idsEventos ? idsEventos.split(',') : [];
    if (!ids.length) return;
    let vivo = true;
    void (supabase.from('ingresso_lotes') as any).select('evento_id, preco_centavos').in('evento_id', ids).eq('ativo', true).eq('cortesia', false)
      .then(({ data }: any) => {
        if (!vivo || !data) return;
        const m: Record<string, number> = {};
        for (const l of data as { evento_id: string; preco_centavos: number }[]) if (l.preco_centavos > 0 && (m[l.evento_id] === undefined || l.preco_centavos < m[l.evento_id])) m[l.evento_id] = l.preco_centavos;
        setPrecoMin(m);
      }, () => {});
    return () => { vivo = false; };
  }, [idsEventos]);
  const precoDoEvento = (ev: Pick<EventItem, 'id' | 'entrada_centavos'>): number | null => (precoMin[ev.id] !== undefined ? precoMin[ev.id] : ev.entrada_centavos ?? null);
  const textoPreco = (ev: Pick<EventItem, 'id' | 'entrada_centavos'>): string | null => {
    if (precoMin[ev.id] !== undefined) return `a partir de R$${(precoMin[ev.id] / 100).toFixed(0)}`;
    if (ev.entrada_centavos === 0) return 'Grátis';
    if (ev.entrada_centavos) return `R$${(ev.entrada_centavos / 100).toFixed(0)}`;
    return null;
  };
  // Dia em que o evento entra na agenda: em andamento (começou antes e não acabou) = hoje.
  const diaDoEvento = (ev: EventItem) => (ev.dateTag === 'hoje' ? chaveDia(new Date()) : chaveDia(new Date(ev.data_inicio)));
  const diasSemana = diasDaSemanaAteDomingo();
  const chavesSemana = diasSemana.map(chaveDia);
  const filteredEvents = events
    .filter((ev) => {
      if (dateFilter === 'semana') {
        if (!chavesSemana.includes(diaDoEvento(ev))) return false;
      } else if (ev.dateTag !== dateFilter) return false;
      if (tipoChip && !eventoDoTipoChip(ev, tipoChip)) return false;
      if (selectedTipo && !eventoTem(ev, selectedTipo)) return false;
      if (selectedMusic && !eventoTem(ev, selectedMusic)) return false;
      if (selectedEntrada === 'vip' && !ev.listaVipAtiva) return false;
      if (selectedEntrada === 'gratis' && !(ev.entrada_centavos === 0 || eventoTem(ev, 'entrada_gratuita'))) return false;
      if (selectedEntrada === 'ate30') { const v = precoDoEvento(ev); if (v === null || v > 3000) return false; }
      if (selectedEntrada === 'gratisvip' && !(ev.listaVipAtiva || ev.entrada_centavos === 0 || eventoTem(ev, 'entrada_gratuita'))) return false;
      if (soProve && !marcaDoItem(acoesMarca, 'festa', ev.id)) return false;
      if (selectedPublic && !eventoTem(ev, selectedPublic)) return false;
      if (selectedBairro && ev.locais?.bairro !== selectedBairro) return false;
      if (maxDistancia !== 999 && coords) {
        const la = ev.locais?.lat, lo = ev.locais?.lng;
        if (la == null || lo == null || distanciaKm(coords.latitude, coords.longitude, la, lo) > maxDistancia) return false;
      }
      if (selectedSub && !subsDoEvento(ev).includes(selectedSub)) return false;
      const q = busca.trim().toLowerCase();
      if (q && ![ev.titulo, ev.locais?.nome, ev.locais?.bairro, ev.locais?.cidade].some((t) => (t || '').toLowerCase().includes(q))) return false;
      if (filtrosExtras.some((t) => !eventoTem(ev, t))) return false;
      return true;
    })
    .sort((a, b) => {
      const aFixado = estaFixadoEm(a, 'evento_destaque') || estaFixadoEm(a, 'patrocinado');
      const bFixado = estaFixadoEm(b, 'evento_destaque') || estaFixadoEm(b, 'patrocinado');
      return aFixado === bFixado ? 0 : aFixado ? -1 : 1;
    });

  // Rodada 138 — "Festas em destaque" (só o flier, como os quadradinhos de ofertas):
  //  * Festa do plano (Fundador/Premium, até 4 por mês, destaque_secoes 'plano_festa'): todo dia até o fim da festa.
  //  * Festa avulsa paga (R$ 89, 'patrocinado'): do começo do dia anterior até 6h depois do fim. Máx. 24 ao mesmo tempo.
  // Ordem: festas do plano primeiro, depois as avulsas, cada grupo pela data mais próxima.
  // Na tela aparecem 6 por vez (2 linhas de 3); com mais, a janela gira a cada 10 min e há "Ver todas".
  const [verTodasFestas, setVerTodasFestas] = useState(false);
  const slotFestas = useSlotHora(10);
  const [idsFundadorEv, setIdsFundadorEv] = useState<Set<string>>(new Set());
  useEffect(() => { buscarIdsFundadores().then((ids) => setIdsFundadorEv(new Set(ids))).catch(() => {}); }, []);
  // Etapa 3 — destaques da agenda (migração 101) entram na mesma faixa, logo depois das festas do plano:
  // o dia destacado fica no ar até o fim do dia; o cartaz, a semana toda. Ao tocar, abre a página da casa.
  type DestaqueAgenda = { id: string; local_id: string; titulo: string; foto_url: string | null; inicio?: string | null };
  const [destaquesAgenda, setDestaquesAgenda] = useState<DestaqueAgenda[]>([]);
  useEffect(() => {
    let vivo = true;
    (async () => {
      const { data, error } = await (supabase.from('destaques_agenda') as any)
        .select('id, local_id, data_inicio, agenda_semanal!inner(titulo, foto_url, ativo), locais!inner(nome, status)')
        .gte('data_fim', chaveDia(new Date()))
        .eq('agenda_semanal.ativo', true)
        .eq('locais.status', 'aprovado')
        .order('data_inicio', { ascending: true })
        .limit(24);
      if (!vivo || error || !data) return; // sem a 101, a faixa segue só com as festas
      setDestaquesAgenda((data as { id: string; local_id: string; agenda_semanal: { titulo: string; foto_url: string | null }; locais: { nome: string } }[])
        .map((d) => ({
          id: d.id, local_id: d.local_id, foto_url: d.agenda_semanal?.foto_url || null, inicio: (d as any).data_inicio || null,
          titulo: d.agenda_semanal?.titulo && !/^Programação d[ao] (semana|dia)$/.test(d.agenda_semanal.titulo) ? d.agenda_semanal.titulo : d.locais?.nome || 'Agenda',
        })));
    })();
    return () => { vivo = false; };
  }, []);

  const festasPagas = useMemo(() => {
    const agora = Date.now();
    const fimDe = (ev: EventItem) => new Date(ev.data_fim || ev.data_inicio).getTime() + 6 * 3600 * 1000;
    const porData = (a: EventItem, b: EventItem) => new Date(a.data_inicio).getTime() - new Date(b.data_inicio).getTime();
    const marcaComPlano = (ev: EventItem) =>
      (!!ev.local_id && idsFundadorEv.has(ev.local_id)) ||
      ((ev.locais?.plano_comercial === 'fundador' || ev.locais?.plano_comercial === 'premium') && (ev.locais?.plano_comercial_status ?? 'ativo') === 'ativo');
    // 157 (18/11) — cada destaque tem uma janela: de destaque_inicio até o dia do evento (7, 15 ou 21 dias).
    // Sem destaque_inicio (antigos): o do plano fica até o dia; Intermediário e avulso, véspera e dia.
    const vespera = (ev: EventItem) => { const ini = new Date(ev.data_inicio); return new Date(ini.getFullYear(), ini.getMonth(), ini.getDate() - 1).getTime(); };
    const abre = (ev: EventItem, padrao: number) => (ev.destaque_inicio ? new Date(`${ev.destaque_inicio.slice(0, 10)}T00:00:00`).getTime() : padrao);
    const noAr = (ev: EventItem, padrao: number) => agora >= abre(ev, padrao) && agora <= fimDe(ev);
    const rank = (ev: EventItem) => (ev.locais?.plano_comercial === 'fundador' || (!!ev.local_id && idsFundadorEv.has(ev.local_id)) ? 0 : 1);
    const doPlano = events
      .filter((ev) => (ev.destaque_secoes || []).includes('plano_festa') && marcaComPlano(ev) && noAr(ev, 0))
      .sort((x, y) => rank(x) - rank(y) || porData(x, y));
    const doIntermediario = events
      .filter((ev) => (ev.destaque_secoes || []).includes('plano_festa') && !marcaComPlano(ev) && ev.locais?.plano_comercial === 'intermediario' && noAr(ev, vespera(ev)))
      .sort(porData);
    const idsPlano = new Set([...doPlano, ...doIntermediario].map((ev) => ev.id));
    const avulsas = events
      .filter((ev) => !idsPlano.has(ev.id) && (ev.destaque_secoes || []).includes('patrocinado') && noAr(ev, vespera(ev)))
      .sort(porData)
      .slice(0, 24);
    // 23/11: quem paga para aparecer em Festas vem antes. Eventos que vêm de graça no plano de bares e outras
    // categorias entram por último, no máximo 4 por vez, e nunca passam do total de 24.
    const ehDeFestas = (ev: EventItem) => !ev.locais?.categoria || ev.locais.categoria === 'eventos';
    const planoFestas = doPlano.filter(ehDeFestas);
    const planoOutras = doPlano.filter((ev) => !ehDeFestas(ev)).slice(0, MAX_OUTRAS_CATEGORIAS);
    return [...planoFestas, ...doIntermediario, ...avulsas, ...planoOutras].slice(0, 24);
  }, [events, idsFundadorEv]);

  // A faixa de festas pagas acompanha o ícone escolhido (só as desse tipo).
  const festasPaginadas = selectedSub ? festasPagas.filter((ev) => subsDoEvento(ev).includes(selectedSub)) : festasPagas;

  const gruposSub = useMemo<GrupoSub[]>(
    () => defsFestas
      .filter((d) => !subDesligadas.has(d.chave))
      .map((d) => ({ chave: d.chave, rotulo: d.rotulo, qtd: events.filter((ev) => subsDoEvento(ev).includes(d.chave)).length, foto: null })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [events, subDesligadas]
  );


  // Botão único "Filtrar": estilo musical, formato (open bar, sunset...) e bairro. Só aparecem opções que têm evento carregado.
  const [showFiltrar, setShowFiltrar] = useState(false);
  const opcoesFiltrar = useMemo(() => {
    const tem = (t: string) => events.some((ev) => eventoTem(ev, t));
    const todosEstilos = GRUPO('musica').tags.map(slugTag);
    const comEvento = todosEstilos.filter(tem);
    const estilos = [...comEvento, ...todosEstilos.filter((t) => !comEvento.includes(t))];
    const FORMATOS = ['open_bar', 'sunset_parties', 'pool_party', 'pre_festa', 'after', 'karaoke', 'gogo_dancer'];
    const formatos = FORMATOS.filter(tem);
    const bairros = Array.from(new Set(events.map((ev) => ev.locais?.bairro).filter(Boolean) as string[])).sort((x, y) => x.localeCompare(y, 'pt-BR'));
    return { estilos, formatos, bairros };
  }, [events]);
  const totalFiltros = (tipoChip ? 1 : 0) + (selectedPublic ? 1 : 0) + (selectedMusic ? 1 : 0) + (selectedTipo ? 1 : 0) + (selectedBairro ? 1 : 0);

  const handleEventClick = (eventItem: EventItem) => {
    if (!eventItem.listaVipAtiva) {
      Alert.alert('Evento sem Lista', 'Este evento não possui opção de envio de nome na lista VIP.');
      return;
    }

    if (!isUserLogged) {
      Alert.alert(
        'Acesso Restrito',
        'Crie sua conta ou entre no app para colocar seu nome na lista VIP do evento.',
        [
          { text: 'Agora não', style: 'cancel' },
          { text: 'Entrar / Criar Conta', onPress: () => router.push('/(tabs)/profile') },
        ]
      );
      return;
    }

    setAcompanhantes('0');
    setSelectedEventForList(eventItem);
  };

  const statusAtual = selectedEventForList?.listaVipAtiva
    ? minhasSolicitacoes[selectedEventForList.listaVipAtiva.id]
    : undefined;

  const handleSendToList = async () => {
    if (!selectedEventForList?.listaVipAtiva || !user) return;

    const numAcompanhantes = Math.max(0, Math.min(5, parseInt(acompanhantes, 10) || 0));

    setSubmitting(true);
    try {
      const { error } = await supabase.from('listas_vip_solicitacoes').insert({
        lista_vip_id: selectedEventForList.listaVipAtiva.id,
        acompanhantes: numAcompanhantes,
      });

      if (error) {
        if (error.code === '23505') {
          Alert.alert('Você já está na lista', 'Seu nome já foi enviado para esta lista VIP.');
        } else {
          throw error;
        }
      } else {
        Alert.alert(
          'Nome enviado!',
          `Seu nome foi inserido na lista VIP de ${selectedEventForList.titulo}. Apresente um documento na portaria.`
        );
      }

      setSelectedEventForList(null);
      carregarEventos();
    } catch (err: any) {
      console.error('Erro ao enviar solicitação de lista VIP:', err);
      Alert.alert('Erro', err?.message || 'Não foi possível salvar seu nome na lista VIP. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelarSolicitacao = async () => {
    if (!selectedEventForList?.listaVipAtiva || !user) return;

    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('listas_vip_solicitacoes')
        .delete()
        .eq('lista_vip_id', selectedEventForList.listaVipAtiva.id)
        .eq('user_id', user.id);

      if (error) throw error;

      setSelectedEventForList(null);
      carregarEventos();
    } catch (err: any) {
      Alert.alert('Erro', err?.message || 'Não foi possível cancelar a solicitação.');
    } finally {
      setSubmitting(false);
    }
  };

  // Rodada 59 (parte 7) — pedido da Andrea depois de revisar o app final:
  // faltava o próprio usuário confirmar que chegou (check-in self-service,
  // sem depender da portaria digitar nada no portal — decisão consciente
  // dela, diferente do check-in de cupom que continua exigindo o
  // estabelecimento). Ver migration 031 (protect_status_listas_vip_solicitacoes)
  // — só esse UM caminho extra de status foi liberado, o resto continua
  // travado pra usuário comum.
  const handleCheckIn = async () => {
    if (!selectedEventForList?.listaVipAtiva || !user) return;

    const listaId = selectedEventForList.listaVipAtiva.id;
    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('listas_vip_solicitacoes')
        .update({ status: 'check_in' })
        .eq('lista_vip_id', listaId)
        .eq('user_id', user.id);

      if (error) throw error;

      setMinhasSolicitacoes((prev) => ({ ...prev, [listaId]: 'check_in' }));
    } catch (err: any) {
      Alert.alert('Erro', err?.message || 'Não foi possível confirmar seu check-in. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  // Depois do check-in, o check_in é o próprio gatilho pra liberar a
  // avaliação do local (Rodada 59/7) — leva direto pra tela do
  // estabelecimento, que já tem a avaliação corrigida (Rodada 59/6).
  const handleIrAvaliar = () => {
    const localId = selectedEventForList?.local_id;
    setSelectedEventForList(null);
    if (localId) {
      router.push(`/business/${localId}` as any);
    }
  };

  // dez/2026 (B3) — distância nas listas (localização já liberada, ou a do filtro "Perto de mim").
  const posicaoLista = coords || posSilenciosa;
  const distancia = (lat?: number | null, lng?: number | null): string | null => {
    if (!posicaoLista || lat == null || lng == null) return null;
    const km = distanciaKm(posicaoLista.latitude, posicaoLista.longitude, lat, lng);
    if (km >= 200) return null; // outra cidade: não mostra
    return km < 1 ? `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m` : `${km.toFixed(1).replace('.', ',')} km`;
  };
  const horaH = (iso: string) => { const d = new Date(iso); return `${d.getHours()}h${d.getMinutes() ? pad2(d.getMinutes()) : ''}`; };
  // "19:00" → "19h"; texto livre fica como veio.
  const horaAgenda = (h?: string | null) => {
    const m = /^(\d{1,2}):(\d{2})/.exec((h || '').trim());
    return m ? `${Number(m[1])}h${m[2] !== '00' ? m[2] : ''}` : (h || '—');
  };

  // dez/2026 (B3) — "Festas hoje": flyer pequeno, hora em rosa, nome, casa · bairro · distância e etiquetas
  // (Lista VIP, Prove grátis, Ingresso no app). Festa destacada ganha contorno no flyer.
  const estilosDe = (ev: EventItem) => (opcoesFiltrar.estilos as string[]).filter((t) => eventoTem(ev, t)).slice(0, 2);
  void estilosDe;
  const renderEventCard = (item: EventItem) => {
    const destacada = (item.destaque_secoes || []).some((x) => x === 'plano_festa' || x === 'patrocinado');
    const preco = textoPreco(item);
    const noApp = !!item.ingressos_ativos || precoMin[item.id] !== undefined;
    const prove = !!marcaDoItem(acoesMarca, 'festa', item.id);
    const casa = item.locais
      ? [item.locais.nome.trim().toLowerCase() === item.titulo.trim().toLowerCase() ? null : item.locais.nome, item.locais.bairro || item.locais.cidade, distancia(item.locais.lat, item.locais.lng)].filter(Boolean).join(' · ')
      : 'Local a confirmar';
    const perfilPublico = (item as any).publico_tags?.length ? `Público ${rotuloTag((item as any).publico_tags[0])}` : null;
    const perfilMusica = (item as any).estilos_musicais?.length ? (item as any).estilos_musicais.slice(0, 2).map((x: string) => rotuloTag(x)).join(', ') : null;
    const etiquetas: { t: string; bg: string; cor: string }[] = [
      // 02/12/2026: sem etiqueta "Destaque" na lista — quem está em destaque já aparece no topo
      ...(item.listaVipAtiva ? [{ t: 'Lista VIP', bg: 'rgba(52,211,153,0.16)', cor: '#34D399' }] : []),
      ...(prove ? [{ t: 'Prove grátis', bg: 'rgba(255,79,163,0.16)', cor: '#FF8AC4' }] : []),
      ...(noApp ? [{ t: 'Ingresso no app', bg: '#241B38', cor: '#DCD5E8' }] : item.link_ingresso ? [{ t: 'Ingresso', bg: '#241B38', cor: '#DCD5E8' }] : []),
    ];
    return (
      <TouchableOpacity
        key={item.id}
        style={styles.festaLinha}
        onPress={() => router.push(`/evento/${item.id}` as any)}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={[item.titulo, formatarDataEvento(item.data_inicio, item.dateTag), casa, ...etiquetas.map((e) => e.t)].join('. ')}
      >
        <View style={[styles.festaFlyer, destacada && styles.agFlyerDestaque]}>
          {item.foto_capa_url ? <Image source={{ uri: item.foto_capa_url }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <Feather name="music" size={20} color="#B39DDB" />}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.festaHora} numberOfLines={1}>{horaH(item.data_inicio)}<Text style={preco === 'Grátis' ? styles.festaGratis : styles.festaPreco}>{preco ? `  ·  ${preco}` : item.listaVipAtiva ? '  ·  Lista VIP' : ''}</Text></Text>
          <Text style={styles.festaNome} numberOfLines={2}>{tituloBonito(item.titulo)}</Text>
          <Text style={styles.festaCasa} numberOfLines={1}>{casa}</Text>
          {/* 02/12/2026 — o que a pessoa quer saber antes de ir: público predominante e estilo musical. */}
          {(perfilPublico || perfilMusica) && (
            <Text style={styles.festaPerfil} numberOfLines={1}>
              {perfilPublico ? <Text style={styles.festaPublico}>{perfilPublico}</Text> : null}
              {perfilPublico && perfilMusica ? '  ·  ' : ''}
              {perfilMusica || ''}
            </Text>
          )}
          {etiquetas.length > 0 && (
            <View style={styles.festaTags}>
              {etiquetas.map((e) => (
                <View key={e.t} style={[styles.festaTag, { backgroundColor: e.bg }]}><Text style={[styles.festaTagTxt, { color: e.cor }]}>{e.t}</Text></View>
              ))}
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  // ---- "Essa semana" ----
  const filtroSoDeEvento = !!(selectedTipo || selectedMusic || selectedPublic || selectedSub || tipoChip || selectedEntrada || soProve || filtrosExtras.length);
  const passaFiltroAgenda = (a: AgendaBar) => {
    if (selectedBairro && a.locais?.bairro !== selectedBairro) return false;
    const q = busca.trim().toLowerCase();
    if (q && ![a.titulo, a.locais?.nome, a.locais?.bairro].some((t) => (t || '').toLowerCase().includes(q))) return false;
    return true;
  };
  // 23/11: a agenda destacada pelo plano (4 por mês) vem primeiro em "Nos bares", com o selo DESTAQUE.
  const agendaDestacada = (a: AgendaBar, chave: string) => destaquesAgenda.some((x) => x.local_id === a.local_id && (!x.inicio || x.inicio.slice(0, 10) <= chave));
  const agendaDoDia = (d: Date): AgendaBar[] => {
    if (filtroSoDeEvento) return [];
    const chave = chaveDia(d);
    const dow = d.getDay();
    const doDia = agendaBares.filter((a) => a.tipo !== 'semana');
    const datados = doDia.filter((a) => a.data === chave);
    const fixos = doDia.filter((a) => !a.data && a.dia_semana === dow && !datados.some((x) => x.local_id === a.local_id));
    // 23/11: a agenda destacada pelo plano (4 por mês) vem primeiro em "Nos bares" — antes ficava em Bares › Agenda.
    const destacado = (a: AgendaBar) => agendaDestacada(a, chave);
    return ordenarAgenda([...datados, ...fixos].filter(passaFiltroAgenda), (a) => (destacado(a) ? -1 : rankPlanoAgenda(a)), dow);
  };
  // 03/12/2026 — ordena por grupo (destaque pago → Fundador/Premium → Intermediário → demais) e gira a ordem dentro
  // de cada grupo a cada 10 min (mesmo relógio das festas em destaque); o dia entra na conta para variar entre os dias.
  function ordenarAgenda(lista: AgendaBar[], grupo: (a: AgendaBar) => number, extra = 0): AgendaBar[] {
    const grupos = new Map<number, AgendaBar[]>();
    lista.forEach((a) => { const g = grupo(a); grupos.set(g, [...(grupos.get(g) || []), a]); });
    return [...grupos.keys()].sort((x, y) => x - y).flatMap((g) => {
      const l = (grupos.get(g) || []).sort((x, y) => x.local_id.localeCompare(y.local_id));
      if (l.length < 2) return l;
      const ini = (slotFestas + extra) % l.length;
      return [...l.slice(ini), ...l.slice(0, ini)];
    });
  }
  const cartazesSemanaBase: AgendaBar[] = filtroSoDeEvento
    ? []
    : agendaBares
        .filter((a) => a.tipo === 'semana' && a.data === chaveDia(segundaDestaSemana()))
        .filter(passaFiltroAgenda);
  const cartazesSemana: AgendaBar[] = ordenarAgenda(cartazesSemanaBase, rankPlanoAgenda);
  const blocosSemana = diasSemana
    .map((d, i) => ({
      d,
      i,
      evs: (soAgenda ? [] : filteredEvents).filter((ev) => diaDoEvento(ev) === chaveDia(d)),
      ag: agendaDoDia(d),
    }))
    .filter((b) => b.evs.length + b.ag.length > 0);
  const totalSemana = blocosSemana.reduce((n, b) => n + b.evs.length + b.ag.length, 0) + cartazesSemana.length;

  const amanha = new Date(); amanha.setDate(amanha.getDate() + 1);
  const agendaDaLista: AgendaBar[] = dateFilter === 'hoje' ? agendaDoDia(new Date()) : dateFilter === 'amanha' ? agendaDoDia(amanha) : [];
  const diaDaLista = chaveDia(dateFilter === 'amanha' ? amanha : new Date());
  // 02/12/2026 — o cartaz da semana (arte com a programação inteira) também aparece em Hoje e Amanhã, para o bar
  // que não preencheu aquele dia. Antes só aparecia em "Essa semana" e a aba Hoje ficava "0" mesmo com o cartaz no ar.
  const fimDaSemana = chaveDia(new Date(segundaDestaSemana().getFullYear(), segundaDestaSemana().getMonth(), segundaDestaSemana().getDate() + 6));
  const cartazesDoDia: AgendaBar[] = dateFilter === 'hoje' || (dateFilter === 'amanha' && diaDaLista <= fimDaSemana)
    ? cartazesSemana.filter((c) => !agendaDaLista.some((a) => a.local_id === c.local_id))
    : [];

  // Comunidade — "Eu vou" nos cartões da agenda (migração 113): uma contagem só para todos os cartões na tela.
  const [euVou, setEuVou] = useState<Record<string, Contagem>>({});
  const alvosEuVou: AlvoEuVou[] = dateFilter === 'semana'
    ? blocosSemana.flatMap((b) => b.ag.map((a) => ({ agenda: a.id, data: chaveDia(b.d) })))
    : agendaDaLista.map((a) => ({ agenda: a.id, data: diaDaLista }));
  const chavesEuVou = alvosEuVou.map(chaveDoAlvo).join('|');
  useEffect(() => {
    if (!chavesEuVou) return;
    let vivo = true;
    void contar(chavesEuVou.split('|').map((k) => { const [, agenda, data] = k.split(':'); return { agenda, data }; })).then((r) => {
      if (vivo && r) setEuVou((x) => ({ ...x, ...r }));
    });
    return () => { vivo = false; };
  }, [chavesEuVou, user?.id]);

  // dez/2026 (B3) — "Nos bares": lista COMPACTA sem flyer — hora em rosa · atração · casa · bairro · distância.
  // Agenda destacada pelo plano vem primeiro (agendaDoDia) com o selo DESTAQUE. O "Eu vou" (migração 113) continua.
  const renderAgendaBar = (a: AgendaBar, dia: string, ultimo = false) => {
    const destaque = agendaDestacada(a, dia);
    const casa = a.locais ? [a.locais.nome, a.locais.bairro || a.locais.cidade, distancia(a.locais.lat, a.locais.lng)].filter(Boolean).join(' · ') : 'Local a confirmar';
    return (
      <View key={a.id} style={[styles.barLinha, !ultimo && styles.barSeparador]}>
        <TouchableOpacity
          style={styles.barToque}
          onPress={() => router.push(`/business/${a.local_id}` as any)}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={`${horaAgenda(a.horario)}, ${a.titulo}. ${casa}${destaque ? '. Destaque' : ''}`}
        >
          {/* 03/12/2026: sem horário cadastrado, a coluna da hora some (antes aparecia um traço e espremia o texto) */}
          {!!a.horario && <Text style={styles.barHora} numberOfLines={1}>{horaAgenda(a.horario)}</Text>}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.barAtracao} numberOfLines={1}>{a.titulo === 'Programação do dia' ? a.locais?.nome || a.titulo : tituloBonito(a.titulo)}</Text>
            <Text style={styles.barCasa} numberOfLines={1}>{casa}</Text>
            {!!(a.locais as any)?.publico_tags?.length && <Text style={styles.barPublico} numberOfLines={1}>{`Público ${rotuloTag((a.locais as any).publico_tags[0])}`}</Text>}
          </View>
          {destaque && <Text style={styles.barDestaque}>DESTAQUE</Text>}
        </TouchableOpacity>
        <EuVouCompacto
          alvo={{ agenda: a.id, data: dia }}
          contagem={euVou[`a:${a.id}:${dia}`]}
          aoMudar={(c) => setEuVou((x) => ({ ...x, [`a:${a.id}:${dia}`]: c }))}
        />
      </View>
    );
  };
  // 03/12/2026 (Andrea) — dia da agenda com flyer aparece como flyer (mesmo cartão das festas em destaque),
  // com "Eu vou" embaixo; sem flyer continua na lista compacta.
  const quandoAgenda = (a: AgendaBar, dia: string) => {
    const [y, m, d] = dia.split('-').map(Number);
    const data = new Date(y, (m || 1) - 1, d || 1);
    const hoje = new Date();
    const amanha = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1);
    const rotulo = chaveDia(data) === chaveDia(hoje) ? 'HOJE' : chaveDia(data) === chaveDia(amanha) ? 'AMANHÃ' : `${DIAS_CURTOS[data.getDay()]} ${pad2(data.getDate())}/${pad2(data.getMonth() + 1)}`;
    return a.horario ? `${rotulo} · ${horaAgenda(a.horario)}` : rotulo;
  };
  const temFlyerAgenda = (a: AgendaBar) => !!a.foto_url && a.tipo !== 'semana';
  const FLYERS_POR_DIA = 8;
  // 03/12/2026 — festas: na semana, as festas do dia entram na mesma fileira de flyers (antes: linha com foto pequena
  // em cima e flyers dos bares embaixo, dois formatos misturados).
  const blocoBares = (lista: AgendaBar[], dia: string, festas: EventItem[] = []) => {
    const aberto = diasAbertos.has(dia);
    const comFlyerTodos = lista.filter(temFlyerAgenda);
    const comFlyer = aberto ? comFlyerTodos : comFlyerTodos.slice(0, FLYERS_POR_DIA);
    const sobraFlyer = comFlyerTodos.length - comFlyer.length;
    const semFlyerTodos = lista.filter((a) => !temFlyerAgenda(a));
    const semFlyer = aberto ? semFlyerTodos : semFlyerTodos.slice(0, 3);
    const sobraLista = semFlyerTodos.length - semFlyer.length;
    const abrirDia = () => setDiasAbertos((x) => new Set(x).add(dia));
    return (
      <>
        {(comFlyer.length > 0 || festas.length > 0) && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 16 }} style={{ marginTop: 4, marginBottom: 12, marginRight: -16 }}>
            {festas.map((ev) => <CartaoDestaque key={`fe-${ev.id}`} it={itemDaFesta(ev)} />)}
            {comFlyer.map((a) => (
              <View key={`fa-${a.id}-${dia}`} style={{ width: 124 }}>
                <CartaoDestaque it={{
                  chave: `fa-${a.id}-${dia}`, foto: a.foto_url, titulo: a.titulo === 'Programação do dia' ? a.locais?.nome || a.titulo : a.titulo,
                  casa: a.locais?.nome || '', festaId: null, inicio: null, plano: false, vip: false, quandoTxt: quandoAgenda(a, dia), encaixe: 'cover',
                  abrir: () => router.push(`/business/${a.local_id}` as any),
                }} />
                <EuVouCompacto
                  estreito
                  alvo={{ agenda: a.id, data: dia }}
                  contagem={euVou[`a:${a.id}:${dia}`]}
                  aoMudar={(c) => setEuVou((x) => ({ ...x, [`a:${a.id}:${dia}`]: c }))}
                />
              </View>
            ))}
            {sobraFlyer > 0 && (
              <TouchableOpacity style={styles.flyerMais} onPress={abrirDia} accessibilityRole="button" accessibilityLabel={`Ver mais ${sobraFlyer} programações nos bares`}>
                <Text style={styles.flyerMaisNum}>+{sobraFlyer}</Text>
                <Text style={styles.flyerMaisTxt}>Ver todos</Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        )}
        {semFlyer.length > 0 && <View style={styles.barBloco}>{semFlyer.map((a, i) => renderAgendaBar(a, dia, i === semFlyer.length - 1))}</View>}
        {sobraLista > 0 && (
          <TouchableOpacity onPress={abrirDia} style={styles.nosBaresMais} accessibilityRole="button">
            <Text style={styles.nosBaresMaisTxt}>Ver mais {sobraLista} nos bares</Text>
          </TouchableOpacity>
        )}
      </>
    );
  };
  const cabecalhoBares = (titulo: string) => (
    <>
      <View style={styles.baresCab}>
        <Text style={styles.listaTitulo}>{titulo}</Text>
        <Text style={styles.baresEtiqueta}>AGENDA DO BAR</Text>
      </View>
    </>
  );

  const renderCartaz = (c: AgendaBar) => (
    <TouchableOpacity key={c.id} style={styles.cartazCard} onPress={() => setCartazAberto(c)} activeOpacity={0.9}>
      {!!c.foto_url && <Image source={{ uri: c.foto_url }} style={styles.cartazImg} resizeMode="contain" />}
      <View style={{ padding: 12 }}>
        <View style={styles.eventHeaderRow}>
          <Text style={styles.eventDate}>PROGRAMAÇÃO DA SEMANA</Text>
          <View style={styles.agendaBadge}>
            <Text style={styles.agendaBadgeText}>AGENDA DO BAR</Text>
          </View>
        </View>
        <Text style={styles.eventTitle}>{c.locais?.nome || 'Bar'}</Text>
        <Text style={styles.eventLocation}>{c.locais ? c.locais.bairro || c.locais.cidade : ''}</Text>
        {!!c.descricao && !c.foto_url && <Text style={styles.agendaDesc} numberOfLines={4}>{c.descricao}</Text>}
        <Text style={styles.agendaLink}>Toque para ver a programação completa</Text>
      </View>
    </TouchableOpacity>
  );

  // 02/12/2026 — cartaz da semana no tamanho de um flyer de festa (mesmo cartão do "Em destaque"), lado a lado.
  // Tocar abre o cartaz inteiro.
  const renderCartazes = (lista: AgendaBar[]) => lista.length === 0 ? null : (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 16 }} style={{ marginTop: 6, marginBottom: 10, marginRight: -16 }}>
      {lista.map((c) => (
        <CartaoDestaque key={`cz-${c.id}`} it={{
          chave: `cz-${c.id}`, foto: c.foto_url || null, titulo: c.locais?.nome || 'Bar', casa: c.locais ? c.locais.bairro || c.locais.cidade || '' : '',
          festaId: null, inicio: null, plano: false, vip: false, quandoTxt: 'AGENDA DA SEMANA', encaixe: 'contain', abrir: () => setCartazAberto(c),
        }} />
      ))}
    </ScrollView>
  );

  const renderSemana = () => {
    if (totalSemana === 0) {
      return (
        <View style={styles.emptyBox}>
          <Feather name="calendar" size={32} color={COLORS.textMuted} />
          <Text style={styles.emptyText}>
            Ainda não há programação para o restante desta semana. Os bares publicam a agenda aqui
            durante a semana — volte em breve.
          </Text>
        </View>
      );
    }
    return (
      <>
        {renderCartazes(cartazesSemana)}
        {blocosSemana.map((b) => (
          <View key={chaveDia(b.d)} style={{ marginBottom: 6 }}>
            <Text style={styles.diaSemanaTitulo}>{rotuloDiaSemana(b.d, b.i)}</Text>
            {/* 03/12/2026 (Andrea: "confuso") — festas e agenda dos bares do dia numa fileira só de flyers, no mesmo formato */}
            {blocoBares(b.ag, chaveDia(b.d), b.evs)}
          </View>
        ))}
      </>
    );
  };

  const { width: larguraTela } = useWindowDimensions();
  // Nov/2026 — Festas em destaque viraram dois carrosséis laterais (cabem as 24, ninguém fica de fora):
  //   "Em destaque hoje" (festas de hoje + agenda destacada) e "Em destaque na semana" (amanhã até 7 dias).
  // Ordem justa: primeiro as do plano (Fundador/Premium, até 4/mês), depois as avulsas (R$89, máx. 2/mês);
  // dentro de cada grupo a fila anda a cada 10 min — quem abre o carrossel reveza.
  // Cartão menor: 3 por tela e um pedaço do 4º (mostra que dá para arrastar).
  const larguraCard = Math.floor((Math.min(larguraTela, 600) - 32 - 20) / 3.2);
  type ItemFaixa = { quandoTxt?: string; encaixe?: 'cover' | 'contain'; chave: string; foto: string | null; titulo: string; casa: string; festaId: string | null; inicio: string | null; plano: boolean; vip: boolean; hoje?: boolean; entrada?: number | null; publico?: string | null; acao?: { selo: string; ate: string; cor: string | null; logo: string | null }; abrir: () => void };
  const itemDaFesta = (ev: EventItem): ItemFaixa => ({
    chave: ev.id, foto: ev.foto_capa_url, titulo: ev.titulo, casa: ev.locais?.nome || '', festaId: ev.id, inicio: ev.data_inicio,
    plano: (ev.destaque_secoes || []).includes('plano_festa'), vip: !!ev.listaVipAtiva, hoje: ev.dateTag === 'hoje', entrada: ev.entrada_centavos ?? null,
    // 18/11: público predominante numa linha curta, como na agenda dos bares
    publico: ({ predominancia_gay: 'Gays', predominancia_lesbica: 'Lésbicas', gays_e_lesbicas: 'Gays e lésbicas', para_todes: 'Todos' } as Record<string, string>)[PUBLICO_FESTA_CADASTRO.find((p) => eventoTem(ev, p.slug))?.slug || ''] || null,
    abrir: () => router.push(`/evento/${ev.id}` as any),
  });
  const itemDaAgenda = (d: DestaqueAgenda): ItemFaixa => ({ chave: `ag-${d.id}`, foto: d.foto_url, titulo: d.titulo, casa: 'Agenda do bar', festaId: null, inicio: null, plano: true, vip: false, abrir: () => router.push(`/business/${d.local_id}` as any) });
  const ddmm = (iso: string) => { const d = new Date(`${iso.slice(0, 10)}T12:00:00`); return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`; };
  const itensAcao: ItemFaixa[] = selectedSub || subDesligadas.has('__festas') ? [] : acoesMarca.map((a) => ({
    chave: `acao-${a.id}`, foto: a.moldura_url || null, titulo: a.brinde || a.chamada || a.nome, casa: '', festaId: null, inicio: null, plano: true, vip: false,
    acao: { selo: `PROVE GRÁTIS · ${a.marca}`.toUpperCase(), ate: `Até ${ddmm(a.fim)}`, cor: a.cor, logo: a.logo_url },
    abrir: () => router.push(`/marca/${a.id}` as any),
  }));
  const girar = <T,>(lista: T[]) => (lista.length < 2 ? lista : lista.map((_, k) => lista[(((slotFestas * 3) % lista.length) + k) % lista.length]));
  const ehHoje = (ev: EventItem) => ev.dateTag === 'hoje';
  // 0 = do plano (Fundador/Premium) · 1 = Intermediário Festas · 2 = avulsa
  const grupoDe = (ev: EventItem) => (!(ev.destaque_secoes || []).includes('plano_festa') ? 2 : ev.locais?.plano_comercial === 'intermediario' ? 1 : ev.locais?.categoria && ev.locais.categoria !== 'eventos' ? 3 : 0);
  const destaquesHoje: ItemFaixa[] = subDesligadas.has('__festas') ? [] : [
    ...girar(festasPaginadas.filter((ev) => ehHoje(ev) && grupoDe(ev) === 0).map(itemDaFesta)),
    ...girar(festasPaginadas.filter((ev) => ehHoje(ev) && grupoDe(ev) === 1).map(itemDaFesta)),
    ...girar(festasPaginadas.filter((ev) => ehHoje(ev) && grupoDe(ev) === 2).map(itemDaFesta)),
    ...girar(festasPaginadas.filter((ev) => ehHoje(ev) && grupoDe(ev) === 3).map(itemDaFesta)),
  ];
  // Próximas: tudo que é destaque e ainda não é hoje. A do plano fica aqui da ativação até o dia (mesmo se faltar mais de 7 dias);
  // no dia, passa para "Em destaque hoje". A avulsa entra aqui na véspera.
  const daSemana = (ev: EventItem) => !ehHoje(ev);
  const porDia = (x: ItemFaixa, y: ItemFaixa) => (x.inicio || '').slice(0, 10).localeCompare((y.inicio || '').slice(0, 10));
  const destaquesSemana: ItemFaixa[] = subDesligadas.has('__festas') ? [] : [
    ...girar(festasPaginadas.filter((ev) => daSemana(ev) && grupoDe(ev) === 0).map(itemDaFesta)).sort(porDia),
    ...girar(festasPaginadas.filter((ev) => daSemana(ev) && grupoDe(ev) === 1).map(itemDaFesta)).sort(porDia),
    ...girar(festasPaginadas.filter((ev) => daSemana(ev) && grupoDe(ev) === 2).map(itemDaFesta)).sort(porDia),
    ...girar(festasPaginadas.filter((ev) => daSemana(ev) && grupoDe(ev) === 3).map(itemDaFesta)).sort(porDia),
  ];
  const DIAS_CURTOS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
  // dez/2026 (B3) — "Em destaque": cartões grandes com o flyer; embaixo, data, nome, casa e a forma de entrar.
  const CartaoDestaque = ({ it }: { it: ItemFaixa }) => {
    const d = it.inicio ? new Date(it.inicio) : null;
    const preco = it.festaId ? textoPreco({ id: it.festaId, entrada_centavos: it.entrada ?? null }) : null;
    const hoje = !!it.hoje || (!!d && chaveDia(d) === chaveDia(new Date()));
    const quando = it.quandoTxt
      ? it.quandoTxt
      : it.acao
      ? it.acao.ate.toUpperCase()
      : d ? `${hoje ? 'HOJE' : `${DIAS_CURTOS[d.getDay()]} ${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`} · ${d.getHours()}h${d.getMinutes() ? pad2(d.getMinutes()) : ''}` : 'PROGRAMAÇÃO';
    const entrar = it.acao || it.quandoTxt ? null : it.vip ? `Lista VIP${it.entrada === 0 ? ' grátis' : ''}` : preco || (it.festaId ? null : 'Agenda do bar');
    const casa = it.casa && it.casa.trim().toLowerCase() !== it.titulo.trim().toLowerCase() && it.casa !== 'Agenda do bar' ? it.casa : null;
    const linha = [casa, entrar].filter(Boolean).join(' · ');
    return (
      <TouchableOpacity activeOpacity={0.9} style={styles.destCartao} onPress={it.abrir} accessibilityRole="button" accessibilityLabel={[it.titulo, quando, linha, it.acao?.selo].filter(Boolean).join('. ')}>
        {/* 01/12/2026 — flyer 4:5 menor e o texto EMBAIXO (antes ficava por cima do flyer e cobria a arte). */}
        <View style={styles.destGrande}>
          {it.foto ? (
            <Image source={{ uri: it.foto }} style={[StyleSheet.absoluteFill, it.encaixe === 'contain' && { backgroundColor: '#0B0B0E' }]} resizeMode={it.encaixe || 'cover'} />
          ) : it.acao ? (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: it.acao.cor || '#B0153F', alignItems: 'center', justifyContent: 'center', padding: 16 }]}>
              {it.acao.logo ? <Image source={{ uri: it.acao.logo }} style={{ width: '60%', height: 60 }} resizeMode="contain" /> : <Feather name="gift" size={28} color="rgba(255,255,255,0.8)" />}
            </View>
          ) : (
            <View style={[StyleSheet.absoluteFill, styles.destSemFlyer]}><Feather name={it.festaId ? 'music' : 'calendar'} size={28} color="rgba(255,255,255,0.45)" /></View>
          )}
          {it.acao && <View style={styles.destSelo}><Text style={styles.destSeloTxt} numberOfLines={1}>{it.acao.selo}</Text></View>}
        </View>
        <Text style={styles.destQuando} numberOfLines={1}>{quando}</Text>
        <Text style={styles.destNome} numberOfLines={2}>{tituloBonito(it.titulo)}</Text>
        {!!linha && <Text style={styles.destLinha} numberOfLines={1}>{linha}</Text>}
      </TouchableOpacity>
    );
  };
  const Carrossel = ({ titulo, itens }: { titulo: string; itens: ItemFaixa[]; comDia?: boolean }) => (
    itens.length === 0 ? null : (
      <View style={{ marginTop: 18 }}>
        <View style={styles.destCab}>
          <Text style={styles.listaTitulo}>{titulo}</Text>
          <Text style={styles.destQtd}>{itens.length}</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 16 }} style={{ marginTop: 10, marginRight: -16 }}>
          {itens.map((it) => <CartaoDestaque key={it.chave} it={it} />)}
        </ScrollView>
      </View>
    )
  );
  // A agenda abaixo mostra todas as festas do dia (destacadas também), com mais informação.
  // 02/12/2026: a lista não repete as festas que já estão no "Em destaque"
  const idsNoDestaque = new Set(modoTipo || soAgenda ? [] : [...itensAcao, ...destaquesHoje, ...destaquesSemana].map((i) => i.festaId).filter(Boolean) as string[]);
  const eventosDaLista = soAgenda ? [] : filteredEvents.filter((ev) => !idsNoDestaque.has(ev.id));

  const faixaPagas = (
    <>
      {/* Um carrossel só: ações de marca na frente (fora do rodízio), depois hoje, depois os próximos dias.
          Festas e agendas dos bares destacadas pelo plano (Fundador/Premium) e as avulsas. */}
      <Carrossel titulo="Em destaque" itens={[...itensAcao, ...destaquesHoje, ...destaquesSemana]} comDia />
    </>
  );
  return (
    <View style={styles.container}>
      <FundoCidadeHome cidade={cidadeAtual.cidade} scrollY={scrollYTela} />
      {/* 01/12/2026 — aba Eventos com o cabeçalho único das abas (logo igual à Home) + título e cidade.
          A página do tipo (/eventos/[tipo]) é tela interna: voltar + cidade. */}
      {modoTipo ? (
        <TopoApp comCidade />
      ) : (
        /* 02/12/2026 — mesmo topo das categorias: voltar + busca na mesma linha */
        <View style={[styles.topoBusca, { paddingTop: insets.top + 6 }]}>
          <TouchableOpacity
            style={styles.topoVoltar}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)' as any))}
            accessibilityRole="button"
            accessibilityLabel="Voltar"
          >
            <Feather name="chevron-left" size={24} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <View style={styles.topoCampo}>
            <Feather name="search" size={18} color="#B8B0C8" />
            <TextInput
              style={styles.searchInput}
              placeholder={agendaParam === '1' ? 'Buscar na agenda dos bares' : `Buscar eventos em ${cidadeAtual.cidade || 'sua cidade'}`}
              placeholderTextColor="#B8B0C8"
              value={busca}
              onChangeText={setBusca}
              returnKeyType="search"
            />
          </View>
        </View>
      )}

      <Animated.ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollYTela } } }], { useNativeDriver: true })}
      >
        {/* BUSCA — pílula igual à da Home (só na página do tipo; na aba, a busca fica no topo ao lado do voltar) */}
        {modoTipo && (
        <View style={styles.searchContainer}>
          <Feather name="search" size={20} color={COLORS.textPrimary} />
          <TextInput
            style={styles.searchInput}
            placeholder={modoTipo ? `Buscar em ${defsFestas.find((d) => d.chave === selectedSub)?.rotulo || 'Eventos'}...` : `Buscar eventos em ${cidadeAtual.cidade || 'sua cidade'}...`}
            placeholderTextColor={COLORS.textSecondary}
            value={busca}
            onChangeText={setBusca}
          />
          {modoTipo && (
            <BotaoMenuTela
              tituloMenu="Tipo de evento"
              opcoes={defsFestas.map((d) => ({ id: d.chave, label: d.rotulo }))}
              valor={selectedSub || undefined}
              onEscolher={(id) => router.replace({ pathname: '/eventos/[tipo]' as any, params: { tipo: id } })}
            />
          )}
        </View>
        )}

        {/* QUANDO + FILTROS (só dentro do tipo, como na Dicas Trip): Hoje / Essa semana / calendário / Filtros numa linha só */}
        {modoTipo && (
        <View style={styles.dateSelectorRow}>
          <TouchableOpacity
            style={[styles.dateBtn, dateFilter === 'hoje' && styles.dateBtnActive]}
            onPress={() => setDateFilter('hoje')}
            activeOpacity={0.8}
          >
            <Text style={[styles.dateBtnText, dateFilter === 'hoje' && styles.dateBtnTextActive]}>Hoje</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.dateBtn, dateFilter === 'semana' && styles.dateBtnActive]}
            onPress={() => setDateFilter('semana')}
            activeOpacity={0.8}
          >
            <Text style={[styles.dateBtnText, dateFilter === 'semana' && styles.dateBtnTextActive]}>Essa semana</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.calendarIconBtn} onPress={() => setShowCalendarModal(true)} activeOpacity={0.8} accessibilityLabel="Escolher data">
            <Feather name="calendar" size={16} color={COLORS.pink} />
          </TouchableOpacity>

          <TouchableOpacity style={[styles.filtrarBtn, { marginLeft: 'auto' }, totalFiltros > 0 && { backgroundColor: COLORS.pink, borderColor: COLORS.pink }]} onPress={() => setShowFiltrar(true)} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Filtros">
            <Feather name="sliders" size={14} color={totalFiltros > 0 ? '#FFF' : COLORS.pink} />
            <Text style={[styles.filtrarTxt, totalFiltros > 0 && { color: '#FFF' }]}>{totalFiltros > 0 ? `Filtros · ${totalFiltros}` : 'Filtros'}</Text>
          </TouchableOpacity>
        </View>
        )}

        <Modal visible={showFiltrar} transparent animationType="fade" onRequestClose={() => setShowFiltrar(false)}>
          <TouchableOpacity style={styles.filtrarOverlay} activeOpacity={1} onPress={() => setShowFiltrar(false)}>
            <TouchableOpacity activeOpacity={1} style={styles.filtrarSheet}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={styles.filtrarTitulo}>Mais filtros</Text>
                {(totalFiltros > 0 || !!selectedEntrada || !!pertoSel || soProve) && (
                  <TouchableOpacity onPress={() => { setSelectedBairro(null); setSelectedTipo(null); setSelectedMusic(null); setSelectedPublic(null); setSelectedEntrada(null); setPertoSel(undefined); setSoProve(false); }} accessibilityRole="button">
                    <Text style={styles.filtrarLimpar}>Limpar</Text>
                  </TouchableOpacity>
                )}
              </View>
              <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
                <Text style={styles.filtrarSecao}>Entrada</Text>
                <View style={styles.filtrarChips}>
                  {Object.keys(ENTRADA).map((k) => (
                    <TouchableOpacity key={k} style={[styles.chip, selectedEntrada === ENTRADA[k] && styles.chipAtivo]} onPress={() => setSelectedEntrada((a) => (a === ENTRADA[k] ? null : ENTRADA[k]))}>
                      <Text style={[styles.chipTxt, selectedEntrada === ENTRADA[k] && { color: '#FFF' }]}>{k}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                {!modoTipo && (<>
                  <Text style={styles.filtrarSecao}>Distância</Text>
                  <View style={styles.filtrarChips}>
                    {Object.keys(RAIOS_KM).map((k) => (
                      <TouchableOpacity key={k} style={[styles.chip, pertoSel === k && styles.chipAtivo]} onPress={() => setPertoSel((a) => (a === k ? undefined : k))}>
                        <Text style={[styles.chipTxt, pertoSel === k && { color: '#FFF' }]}>{k}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>)}
                <Text style={styles.filtrarSecao}>Para quem</Text>
                <View style={styles.filtrarChips}>
                  {PUBLICO_FESTA_CADASTRO.map((p) => (
                    <TouchableOpacity key={p.slug} style={[styles.chip, selectedPublic === p.slug && styles.chipAtivo]} onPress={() => setSelectedPublic((a) => (a === p.slug ? null : p.slug))}>
                      <Text style={[styles.chipTxt, selectedPublic === p.slug && { color: '#FFF' }]}>{p.rotulo}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {(!selectedSub || selectedSub === 'festas e baladas' || selectedSub === 'shows') && (<>
                  <Text style={styles.filtrarSecao}>Estilo musical</Text>
                  <View style={styles.filtrarChips}>
                    {opcoesFiltrar.estilos.map((t) => (
                      <TouchableOpacity key={t} style={[styles.chip, selectedMusic === t && styles.chipAtivo]} onPress={() => setSelectedMusic((a) => (a === t ? null : t))}>
                        <Text style={[styles.chipTxt, selectedMusic === t && { color: '#FFF' }]}>{rotuloTag(t)}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>)}
                {opcoesFiltrar.formatos.length > 0 && (<>
                  <Text style={styles.filtrarSecao}>Formato</Text>
                  <View style={styles.filtrarChips}>
                    {opcoesFiltrar.formatos.map((t) => (
                      <TouchableOpacity key={t} style={[styles.chip, selectedTipo === t && styles.chipAtivo]} onPress={() => setSelectedTipo((a) => (a === t ? null : t))}>
                        <Text style={[styles.chipTxt, selectedTipo === t && { color: '#FFF' }]}>{rotuloTag(t)}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>)}
                {opcoesFiltrar.bairros.length > 0 && (<>
                  <Text style={styles.filtrarSecao}>Bairro</Text>
                  <View style={styles.filtrarChips}>
                    {opcoesFiltrar.bairros.map((b) => (
                      <TouchableOpacity key={b} style={[styles.chip, selectedBairro === b && styles.chipAtivo]} onPress={() => setSelectedBairro((a) => (a === b ? null : b))}>
                        <Text style={[styles.chipTxt, selectedBairro === b && { color: '#FFF' }]}>{b}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>)}
              </ScrollView>
              <TouchableOpacity style={styles.filtrarOk} onPress={() => setShowFiltrar(false)} activeOpacity={0.9}>
                <Text style={styles.filtrarOkTxt}>Ver eventos</Text>
              </TouchableOpacity>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>

        {/* VITRINE (mesma lógica das categorias): patrocinador master, banner Premium rotativo, subcategorias em ícones e até 6 ofertas. */}
        {/* Filtros em pílulas: Perto de mim · Prove grátis · Grátis/Lista VIP · estilos · Filtros (público, formato, bairro…) */}
        {modoTipo && (
          <View style={{ paddingHorizontal: 16 }}>
            {/* Vitrine da subcategoria (Festas › Drag shows…): patrocinador e banners próprios; sem eles, os de Festas. */}
            {!!selectedSub && !busca.trim() && (
              <VitrineCategoria
                key={`festas-${selectedSub}`}
                slug={`festas--${selectedSub}`}
                titulo={defsFestas.find((d) => d.chave === selectedSub)?.rotulo || 'Eventos'}
                categoriaReal={['eventos']}
                semOfertas
                locais={locaisVitrineCidade.filter((l) => events.some((ev) => ev.local_id === l.id && subsDoEvento(ev).includes(selectedSub)))}
                slugPai={herdaFestas ? 'festas' : undefined}
                locaisPai={herdaFestas ? locaisVitrineCidade : undefined}
                telaBanners={`cat:festas:${selectedSub}`}
                telaPai={herdaFestas ? 'cat:festas' : undefined}
                tituloLista={null}
              />
            )}
            {faixaPagas}
          </View>
        )}
        {/* 02/12/2026 — filtros no MESMO componente das categorias: cada pílula abre a sua lista (sem a folha "Mais filtros",
            sem pílulas repetidas). Ordem (igual às categorias): busca → filtros → banner → destaque → Hoje/Amanhã/Semana → lista. */}
        {!modoTipo && (() => {
          const rotEntrada = Object.keys(ENTRADA).find((k) => ENTRADA[k] === selectedEntrada);
          const publicos = PUBLICO_FESTA_CADASTRO.filter((p) => p.slug !== 'para_todes');
          const defs: FiltroDef[] = [
            ...(agendaParam === '1' ? [] : [{ id: 'tipo', label: 'Tipo de evento', curto: 'Tipo', icone: 'star', opcoes: [...gruposSub.map((g) => (defsFestas || []).find((d) => d.chave === g.chave)?.rotulo || g.rotulo), 'Agenda dos bares'], valor: soAgenda ? 'Agenda dos bares' : selectedSub ? (defsFestas || []).find((d) => d.chave === selectedSub)?.rotulo || undefined : undefined } as FiltroDef]),
            { id: 'perto', label: 'Perto de mim', curto: 'Perto', icone: 'navigation', opcoes: Object.keys(RAIOS_KM), valor: pertoSel },
            { id: 'entrada', label: 'Entrada', icone: 'tag', opcoes: [...Object.keys(ENTRADA), ...(acoesMarca.length > 0 ? ['Prove grátis'] : [])], valor: soProve ? 'Prove grátis' : rotEntrada },
            { id: 'publico', label: 'Para quem', curto: 'Público', icone: 'users', opcoes: publicos.map((p) => p.rotulo), valor: publicos.find((p) => p.slug === selectedPublic)?.rotulo },
            { id: 'estilo', label: 'Estilo musical', curto: 'Estilo', icone: 'music', opcoes: opcoesFiltrar.estilos.map((t) => rotuloTag(t)), valor: selectedMusic ? rotuloTag(selectedMusic) : undefined },
            { id: 'bairro', label: 'Bairro', icone: 'home', opcoes: opcoesFiltrar.bairros, valor: selectedBairro || undefined },
          ];
          const escolher = (id: string, v?: string) => {
            if (id === 'tipo' && v === 'Agenda dos bares') { setSelectedSub(null); setSoAgenda(true); setVerTodaAgenda(true); return; }
            if (id === 'tipo') setSoAgenda(false);
            if (id === 'tipo') setSelectedSub(v ? (gruposSub.find((g) => ((defsFestas || []).find((d) => d.chave === g.chave)?.rotulo || g.rotulo) === v)?.chave ?? null) : null);
            if (id === 'perto') setPertoSel(v);
            if (id === 'entrada') { setSoProve(v === 'Prove grátis'); setSelectedEntrada(v && v !== 'Prove grátis' ? ENTRADA[v] : null); }
            if (id === 'publico') setSelectedPublic(publicos.find((p) => p.rotulo === v)?.slug || null);
            if (id === 'estilo') setSelectedMusic(opcoesFiltrar.estilos.find((t) => rotuloTag(t) === v) || null);
            if (id === 'bairro') setSelectedBairro(v || null);
          };
          return (
            <View style={{ marginTop: 4, marginBottom: 14 }}>
              <FiltrosPilulas
                filtros={defs}
                onSelecionar={escolher}
                onLimpar={() => { setSoAgenda(agendaParam === '1'); setSelectedSub(null); setPertoSel(undefined); setSoProve(false); setSelectedEntrada(null); setSelectedPublic(null); setSelectedMusic(null); setSelectedBairro(null); }}
                compacto
              />
              {carregandoLocal && maxDistancia !== 999 && <ActivityIndicator size="small" color={COLORS.pink} style={{ marginTop: 6 }} />}
            </View>
          );
        })()}
        {!modoTipo && !busca.trim() && soAgenda && (
          <View style={{ paddingHorizontal: 16 }}>
            {/* Agenda dos bares: patrocínio e banners de Bares & Vida Noturna (página "agenda-bares", que herda de "bares"
                até ganhar configuração própria no /admin). Nada de Festas aqui. */}
            <VitrineCategoria
              key="agenda-bares"
              slug="agenda-bares"
              slugPai="bares"
              titulo="Agenda dos bares"
              categoriaReal={['lugares']}
              semOfertas
              locais={locaisBaresCidade}
              locaisPai={locaisBaresCidade}
              telaBanners="cat:agenda-bares"
              telaPai="cat:bares"
              tituloLista={null}
            />
          </View>
        )}
        {!modoTipo && !busca.trim() && !soAgenda && (
          <View style={{ paddingHorizontal: 16 }}>
            <VitrineCategoria
              slug="festas"
              titulo="Eventos"
              categoriaReal={['eventos']}
              semOfertas
              locais={locaisVitrineCidade}
              tituloLista={null}
              aposPatrocinio={
                <View>
                  {/* Rodada 142 — ícones de subcategoria mantidos (mesmo layout das outras categorias, pedido da Andrea). */}
                  {/* 02/12/2026 — sem bolinhas em Eventos: a tela é Festas e, abaixo, Agenda dos bares. O tipo (Festas, Drag shows…) virou filtro. */}
                </View>
              }
            />
          </View>
        )}
        {!modoTipo && !soAgenda && <View style={{ paddingHorizontal: 16 }}>{faixaPagas}</View>}
        {/* 03/12/2026 (Andrea: "melhorar esse hoje, amanhã") — 3 cartões com o dia e quantas programações tem em cada um
            (festas + agenda dos bares), selecionado em rosa. Antes: controle cinza sem data nem número. */}
        {!modoTipo && (() => {
          const hojeD = new Date();
          const amanhaD = new Date(hojeD.getFullYear(), hojeD.getMonth(), hojeD.getDate() + 1);
          const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
          const doDia = (d: Date) => (soAgenda ? 0 : filteredEvents.filter((ev) => diaDoEvento(ev) === chaveDia(d)).length) + agendaDoDia(d).length;
          const opcoes: [FiltroData, string, string, number][] = [
            ['hoje', 'Hoje', `${SEM[hojeD.getDay()]} ${pad2(hojeD.getDate())}`, doDia(hojeD) + cartazesSemana.length],
            ['amanha', 'Amanhã', `${SEM[amanhaD.getDay()]} ${pad2(amanhaD.getDate())}`, doDia(amanhaD)],
            ['semana', 'Semana', 'até domingo', totalSemana],
          ];
          return (
            <View style={styles.dias} accessibilityRole="tablist">
              {opcoes.map(([k, rotulo, sub, n]) => {
                const on = dateFilter === k;
                return (
                  <TouchableOpacity
                    key={k}
                    style={[styles.diaBtn, on && styles.diaBtnOn]}
                    onPress={() => { setDateFilter(k); setVerTodaAgenda(false); }}
                    activeOpacity={0.85}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={`${rotulo}, ${sub}, ${n} ${n === 1 ? 'programação' : 'programações'}`}
                  >
                    <View style={styles.diaTopo}>
                      <Text style={[styles.diaTxt, on && styles.diaTxtOn]}>{rotulo}</Text>
                      {n > 0 && <View style={[styles.diaNum, on && styles.diaNumOn]}><Text style={[styles.diaNumTxt, on && { color: '#FFF' }]}>{n}</Text></View>}
                    </View>
                    <Text style={[styles.diaSub, on && { color: '#FFD3E8' }]}>{sub}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          );
        })()}


        {/* LISTA DE EVENTOS */}
        <View style={styles.listArea}>
          {(modoTipo || soAgenda || dateFilter === 'semana' || eventosDaLista.length > 0) && (
          <View style={styles.listHeaderRow}>
            {!modoTipo && (
              <Text style={styles.sectionTitle}>
                {soAgenda ? (dateFilter === 'amanha' ? 'Nos bares amanhã' : dateFilter === 'semana' ? 'Nos bares na semana' : 'Nos bares hoje') : dateFilter === 'hoje' ? 'Festas hoje' : dateFilter === 'amanha' ? 'Festas amanhã' : dateFilter === 'semana' ? 'Essa semana' : (CALENDAR_DATES.find((d) => d.id === dateFilter)?.label) || 'Agenda'}
              </Text>
            )}
            <Text style={styles.eventCount}>
              {dateFilter === 'semana'
                ? `${totalSemana} ${totalSemana === 1 ? 'programação' : 'programações'}`
                : modoTipo
                  ? `${eventosDaLista.length + agendaDaLista.length} ${eventosDaLista.length + agendaDaLista.length === 1 ? 'programação' : 'programações'}`
                  : soAgenda
                    ? String(agendaDaLista.length + cartazesDoDia.length)
                    : String(eventosDaLista.length)}
            </Text>
          </View>
          )}

          {loadingEvents ? (
            <View style={styles.emptyBox}>
              <ActivityIndicator color={COLORS.pink} />
            </View>
          ) : dateFilter === 'semana' ? (
            renderSemana()
          ) : eventosDaLista.length === 0 && agendaDaLista.length === 0 && cartazesDoDia.length === 0 && filteredEvents.length > 0 && !soAgenda ? (
            // 02/12/2026: todas as festas do dia já estão no destaque — só uma linha discreta, sem cartão vazio
            <Text style={[styles.semFestas, { marginTop: 4 }]}>As festas desse dia estão em destaque logo acima.</Text>
          ) : eventosDaLista.length === 0 && agendaDaLista.length === 0 && cartazesDoDia.length === 0 ? (
            <View style={styles.emptyBox}>
              <Feather name="calendar" size={32} color={COLORS.textMuted} />
              <Text style={styles.emptyText}>
                {soAgenda
                  ? `Nenhum bar subiu programação para ${dateFilter === 'amanha' ? 'amanhã' : 'hoje'} ainda. Veja "Essa semana".`
                  : filteredEvents.length > 0
                  ? 'As festas desse dia estão em destaque logo acima.'
                  : 'Nenhum evento aprovado encontrado para esse filtro ainda. Novos eventos aparecem aqui assim que forem aprovados.'}
              </Text>
            </View>
          ) : (
            <>
              {eventosDaLista.map(renderEventCard)}
              {eventosDaLista.length === 0 && !soAgenda && filteredEvents.length === 0 && <Text style={styles.semFestas}>Nenhuma festa com esses filtros. Veja o que rola nos bares.</Text>}
              {/* 23/11: agenda dos bares numa faixa própria, depois das festas, para não competir com quem paga. */}
              {agendaDaLista.length > 0 && (
                <>
                  {!soAgenda && cabecalhoBares(dateFilter === 'amanha' ? 'Nos bares amanhã' : 'Nos bares hoje')}
                  {blocoBares(verTodaAgenda ? agendaDaLista : agendaDaLista.slice(0, AGENDA_POR_VEZ), diaDaLista)}
                  {agendaDaLista.length > AGENDA_POR_VEZ && (
                    <TouchableOpacity onPress={() => setVerTodaAgenda((v) => !v)} style={styles.nosBaresMais} accessibilityRole="button">
                      <Text style={styles.nosBaresMaisTxt}>{verTodaAgenda ? 'Mostrar menos' : `Ver toda a programação dos bares (${agendaDaLista.length})`}</Text>
                    </TouchableOpacity>
                  )}
                </>
              )}
              {/* Cartaz da semana dos bares que não preencheram este dia */}
              {cartazesDoDia.length > 0 && (
                <>
                  {agendaDaLista.length === 0 && !soAgenda && cabecalhoBares(dateFilter === 'amanha' ? 'Nos bares amanhã' : 'Nos bares hoje')}
                  {renderCartazes(cartazesDoDia)}
                </>
              )}
            </>
          )}
        </View>

      </Animated.ScrollView>

      {/* MODAL: CARTAZ DA SEMANA (agenda do bar) */}
      <Modal visible={!!cartazAberto} transparent animationType="fade" onRequestClose={() => setCartazAberto(null)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setCartazAberto(null)}>
          <TouchableOpacity activeOpacity={1} style={styles.cartazModal}>
            <ScrollView showsVerticalScrollIndicator={false}>
              {!!cartazAberto?.foto_url && (
                <Image source={{ uri: cartazAberto.foto_url }} style={styles.cartazModalImg} resizeMode="contain" />
              )}
              <Text style={styles.eventTitle}>{cartazAberto?.locais?.nome}</Text>
              {!!cartazAberto?.descricao && <Text style={[styles.agendaDesc, { marginTop: 8 }]}>{cartazAberto.descricao}</Text>}
              {/* 03/12/2026 — mesmo modelo do botão "Fazer check-in"; "Ver mais" e "Fechar" como texto embaixo */}
              <BotaoPrincipal
                style={{ marginTop: 14 }}
                icone="map-pin"
                titulo="Ver o local"
                subtitulo="Endereço, cupons e a agenda da casa"
                onPress={() => {
                  const id = cartazAberto?.local_id;
                  setCartazAberto(null);
                  if (id) router.push(`/business/${id}` as any);
                }}
              />
              <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 24, marginTop: 6 }}>
                {!!cartazAberto?.link && (
                  <TouchableOpacity style={{ minHeight: 44, justifyContent: 'center' }} onPress={() => Linking.openURL(urlSegura(cartazAberto.link!))} accessibilityRole="link">
                    <Text style={{ color: '#FF4FA3', fontSize: 15, fontWeight: '700' }}>Ver mais</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={{ minHeight: 44, justifyContent: 'center' }} onPress={() => setCartazAberto(null)} accessibilityRole="button">
                  <Text style={{ color: COLORS.textSecondary, fontSize: 15, fontWeight: '600' }}>Fechar</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* MODAL: CALENDÁRIO */}
      <Modal
        visible={showCalendarModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCalendarModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowCalendarModal(false)}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Feather name="calendar" size={18} color={COLORS.pink} />
                <Text style={styles.modalTitle}>Filtrar por Data</Text>
              </View>
              <TouchableOpacity onPress={() => setShowCalendarModal(false)}>
                <Feather name="x" size={20} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalOptionsList}>
              {CALENDAR_DATES.map((opt) => (
                <TouchableOpacity
                  key={opt.id}
                  style={[
                    styles.modalOptionCard,
                    dateFilter === opt.id && styles.modalOptionActive,
                  ]}
                  onPress={() => {
                    setDateFilter(opt.id as FiltroData);
                    setShowCalendarModal(false);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.modalOptionTitle}>{opt.label}</Text>
                  <Text style={styles.modalOptionSub}>{opt.sub}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* MODAL 2: NOME NA LISTA VIP (listas_vip_solicitacoes de verdade) */}
      <Modal
        visible={selectedEventForList !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedEventForList(null)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setSelectedEventForList(null)}
        >
          <TouchableOpacity activeOpacity={1} style={styles.listModalContent}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Feather name="user-check" size={20} color={COLORS.pink} />
                <Text style={styles.modalTitle}>Lista VIP do Evento</Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedEventForList(null)}>
                <Feather name="x" size={20} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            {selectedEventForList && (
              <View style={{ marginBottom: 16 }}>
                <Text style={styles.listEventName}>{tituloBonito(selectedEventForList.titulo)}</Text>
                <Text style={styles.listEventSub}>
                  {selectedEventForList.locais?.nome} •{' '}
                  {formatarDataEvento(selectedEventForList.data_inicio, selectedEventForList.dateTag)}
                </Text>
                {selectedEventForList.listaVipAtiva?.vagas_limite != null && (
                  <Text style={styles.listEventSub}>
                    {Math.max(
                      0,
                      selectedEventForList.listaVipAtiva.vagas_limite -
                        selectedEventForList.listaVipAtiva.vagas_ocupadas
                    )}{' '}
                    vagas disponíveis
                  </Text>
                )}
              </View>
            )}

            {statusAtual ? (
              <View style={{ gap: 14 }}>
                <Text style={styles.statusText}>
                  {STATUS_SOLICITACAO_LABEL[statusAtual] || statusAtual}
                </Text>
                {statusAtual === 'aprovada' && (
                  <TouchableOpacity
                    style={[styles.submitListBtn, submitting && { opacity: 0.6 }]}
                    onPress={handleCheckIn}
                    activeOpacity={0.88}
                    disabled={submitting}
                  >
                    <Text style={styles.submitListBtnText}>
                      {submitting ? 'Confirmando...' : 'Cheguei — Confirmar Check-in'}
                    </Text>
                  </TouchableOpacity>
                )}
                {statusAtual === 'check_in' && (
                  <TouchableOpacity
                    style={[styles.submitListBtn, submitting && { opacity: 0.6 }]}
                    onPress={handleIrAvaliar}
                    activeOpacity={0.88}
                    disabled={submitting}
                  >
                    <Text style={styles.submitListBtnText}>
                      Avaliar {selectedEventForList?.locais?.nome || 'o local'}
                    </Text>
                  </TouchableOpacity>
                )}
                {(statusAtual === 'solicitada' || statusAtual === 'aprovada') && (
                  <TouchableOpacity
                    style={[styles.submitListBtn, { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border }, submitting && { opacity: 0.6 }]}
                    onPress={handleCancelarSolicitacao}
                    disabled={submitting}
                  >
                    <Text style={[styles.submitListBtnText, { color: COLORS.textSecondary }]}>
                      {submitting ? 'Cancelando...' : 'Cancelar Solicitação'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              <>
                <View style={styles.formGroup}>
                  <Text style={styles.inputLabel}>Quantos acompanhantes? (0 a 5)</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="0"
                    placeholderTextColor={COLORS.textMuted}
                    value={acompanhantes}
                    onChangeText={(v) => setAcompanhantes(v.replace(/[^0-9]/g, ''))}
                    keyboardType="numeric"
                  />
                </View>

                <Text style={styles.listEventSub}>
                  Seu nome (do perfil) e sua conta serão usados para confirmar entrada na portaria.
                </Text>

                <TouchableOpacity
                  style={[styles.submitListBtn, submitting && { opacity: 0.6 }]}
                  onPress={handleSendToList}
                  activeOpacity={0.88}
                  disabled={submitting}
                >
                  <Text style={styles.submitListBtnText}>
                    {submitting ? 'Enviando...' : 'Enviar Nome para a Lista'}
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  // dez/2026 (B3) — topo, abas, pílulas, festas, bares e destaques no padrão do app do público
  eventosTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 4 },
  eventosTitulo: { color: '#FFFFFF', fontSize: 32, lineHeight: 38, fontWeight: '800' },
  eventosLogo: { height: 34, width: Math.round((34 * 1400) / 611) },
  // 02/12/2026 — abas de texto com sublinhado rosa (mais leve que o bloco rosa).
  // 02/12/2026: controle segmentado no estilo iOS — trilho discreto, opção escolhida em superfície clara (sem rosa chapado)
  dias: { flexDirection: 'row', gap: 8, marginHorizontal: 16, marginTop: 20, marginBottom: 6 },
  diaBtn: { flex: 1, minHeight: 58, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: '#1C1530', borderWidth: 1, borderColor: 'transparent', justifyContent: 'center' },
  diaBtnOn: { backgroundColor: '#E1306C2E', borderColor: '#E1306C99' },
  diaTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  diaTxt: { color: '#D9D3E6', fontSize: 15, fontWeight: '700' },
  diaTxtOn: { color: '#FFFFFF', fontWeight: '800' },
  diaNum: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  diaNumOn: { backgroundColor: '#E1306C' },
  diaNumTxt: { color: '#B8B0C8', fontSize: 11, fontWeight: '800' },
  diaSub: { color: '#8E87A3', fontSize: 12, marginTop: 2 },
  segmentado: { flexDirection: 'row', marginHorizontal: 16, marginTop: 20, marginBottom: 6, padding: 3, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.08)' },
  segBtn: { flex: 1, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  segBtnOn: { backgroundColor: '#3A2F55', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
  segTxt: { color: '#9A92AE', fontSize: 13, fontWeight: '600' },
  segTxtOn: { color: '#FFFFFF', fontWeight: '700' },
  pilulasLinha: { gap: 8, paddingHorizontal: 16 },
  pilula: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: '#232230', backgroundColor: '#161520' },
  pilulaOn: { backgroundColor: '#E1306C', borderColor: '#E1306C' },
  pilulaTxt: { color: '#F5F5F7', fontSize: 12.5, fontWeight: '700' },
  pilulaTxtOn: { color: '#FFFFFF' },
  // 01/12/2026 — mesmo estilo dos outros títulos da tela (FESTAS HOJE, NOS BARES…).
  listaTitulo: { ...TITULO_SECAO },
  // 02/12/2026: cada festa num cartão com fundo, igual aos lugares das categorias (sem linha separadora)
  festaLinha: { flexDirection: 'row', gap: 12, padding: 12, marginBottom: 10, backgroundColor: '#1C1530', borderRadius: 18 },
  festaFlyer: { width: 64, height: 80, borderRadius: 12, backgroundColor: '#2E2545', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  festaHora: { color: '#FF4FA3', fontSize: 12, fontWeight: '800' },
  festaPreco: { color: '#FFFFFF', fontWeight: '700' },
  festaGratis: { color: '#34D399', fontWeight: '800' },
  festaPerfil: { color: '#B8B0C8', fontSize: 12.5, marginTop: 3 },
  festaPublico: { color: '#F5C451', fontWeight: '600' },
  festaNome: { color: '#FFFFFF', fontSize: 16, lineHeight: 20, fontWeight: '700', marginTop: 2 },
  festaCasa: { color: '#B8B0C8', fontSize: 13, marginTop: 2 },
  festaTags: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 6 },
  festaTag: { height: 22, paddingHorizontal: 8, borderRadius: 11, justifyContent: 'center' },
  festaTagTxt: { fontSize: 11, fontWeight: '700' },
  semFestas: { color: '#B8B0C8', fontSize: 13, marginVertical: 8 },
  baresCab: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 26, marginBottom: 4 },
  baresEtiqueta: { color: '#B8B0C8', fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  baresFrase: { color: '#B8B0C8', fontSize: 13, lineHeight: 18, marginBottom: 10 },
  barBloco: {},
  barLinha: { flexDirection: 'row', alignItems: 'center', paddingRight: 10, marginBottom: 10, backgroundColor: '#1C1530', borderRadius: 18 },
  barSeparador: {},
  barToque: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14, paddingRight: 6, minHeight: 58, paddingVertical: 8 },
  barHora: { width: 48, color: '#FF8AC4', fontSize: 14, fontWeight: '800' },
  barAtracao: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  barCasa: { color: '#B8B0C8', fontSize: 12, marginTop: 2 },
  barPublico: { color: '#F5C451', fontSize: 12, fontWeight: '600', marginTop: 2 },
  barDestaque: { color: '#F5C451', fontSize: 11, fontWeight: '800', letterSpacing: 0.4 },
  destCartao: { width: 124 },
  flyerMais: { width: 90, height: 155, borderRadius: 14, backgroundColor: '#1C1530', borderWidth: 1, borderColor: '#2E2545', alignItems: 'center', justifyContent: 'center' },
  flyerMaisNum: { color: '#FF4FA3', fontSize: 22, fontWeight: '900' },
  flyerMaisTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700', marginTop: 4 },
  destGrande: { width: 124, height: 155, borderRadius: 14, overflow: 'hidden', backgroundColor: '#3B1C6B' },
  destSemFlyer: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#3B1C6B' },
  destSelo: { position: 'absolute', top: 6, left: 6, maxWidth: 120, backgroundColor: '#FF4FA3', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  destSeloTxt: { color: '#1A0B14', fontSize: 11, fontWeight: '800' },
  destRodape: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14, backgroundColor: 'rgba(15,10,26,0.72)' },
  destQuando: { color: '#FF4FA3', fontSize: 11, fontWeight: '800', marginTop: 6 },
  destNome: { color: '#FFFFFF', fontSize: 13.5, lineHeight: 17, fontWeight: '700', marginTop: 2 },
  destLinha: { color: '#B8B0C8', fontSize: 12, marginTop: 2 },
  container: { flex: 1, backgroundColor: '#0F0A1A' },
  scrollContent: { paddingBottom: 40 },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  headerEsquerda: { justifyContent: 'center' },
  logoLinear: { width: 140, height: 34 },
  appSubtitulo: { fontSize: 11, fontWeight: '500', color: COLORS.textSecondary, marginTop: 2 },
  profileBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
  },

  titleArea: { paddingHorizontal: 16, marginTop: 0, marginBottom: 12 },
  searchContainer: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, marginBottom: 10, paddingHorizontal: 18, height: 46, borderRadius: 23, backgroundColor: '#232230' },
  searchInput: { flex: 1, color: COLORS.textPrimary, fontSize: 14, fontWeight: '600', letterSpacing: 0 },
  topoBusca: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, marginBottom: 10 },
  topoVoltar: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#1C1B26', alignItems: 'center', justifyContent: 'center' },
  topoCampo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, height: 44, borderRadius: 22, paddingHorizontal: 16, backgroundColor: '#1C1B26' },
  mainTitle: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5, lineHeight: 32, color: COLORS.textPrimary },

  dateSelectorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, marginBottom: 10 },
  dateBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border },
  dateBtnActive: { backgroundColor: COLORS.pink, borderColor: COLORS.pink },
  dateBtnText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  dateBtnTextActive: { color: '#FFF', fontWeight: '700' },
  diaSemanaTitulo: { fontSize: 13, fontWeight: '800', color: COLORS.pink, textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 10, marginBottom: 8 },
  // Rodada 147 — sem caixa: lista leve, separada só por uma linha fina.
  agCard: { marginBottom: 4 },
  agFlyer: { width: 88, height: 110, borderRadius: 12, backgroundColor: 'rgba(126,87,194,0.16)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  // 01/12/2026 — sem contorno rosa grosso: a festa destacada ganha a etiqueta "Destaque" na linha.
  agFlyerDestaque: {},
  agHoraPreco: { marginTop: 3, fontSize: 13, fontWeight: '800', color: COLORS.pink },
  agCta: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 8, borderWidth: 1, borderColor: COLORS.pink, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  agCtaForte: { backgroundColor: COLORS.pink },
  agCtaTxt: { fontSize: 12, fontWeight: '800', color: COLORS.pink },
  agChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 6 },
  agChip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderColor: COLORS.border, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  agChipTxt: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },
  agTopo: { flexDirection: 'row', gap: 12, paddingVertical: 8, alignItems: 'flex-start' },
  agThumb: { width: 64, height: 64, borderRadius: 12, backgroundColor: 'rgba(126,87,194,0.16)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  agThumbImg: { width: 64, height: 64 },
  agLinhaHora: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  agHora: { flexShrink: 1, fontSize: 12, fontWeight: '800', color: COLORS.pink },
  // Etiqueta "Agenda do bar": pílula lilás discreta, em maiúsculas pequenas.
  agSelo: { marginLeft: 'auto', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 999, backgroundColor: 'rgba(155,60,255,0.14)', borderWidth: 0.5, borderColor: 'rgba(155,60,255,0.40)' },
  agSeloTxt: { fontSize: 8, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase', color: '#D9C9FF' },
  agTitulo: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary, marginTop: 0, lineHeight: 19 },
  agLocalLinha: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  agLocal: { flexShrink: 1, fontSize: 12, color: COLORS.textSecondary },
  agDesc: { fontSize: 12, color: COLORS.textMuted, marginTop: 4, lineHeight: 16 },
  agRodape: { marginTop: 10 },
  // Mesma pílula da etiqueta "Agenda do bar" da lista (agSelo).
  agendaBadge: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 999, backgroundColor: 'rgba(155,60,255,0.14)', borderWidth: 0.5, borderColor: 'rgba(155,60,255,0.40)' },
  agendaBadgeText: { fontSize: 8, fontWeight: '700', color: '#D9C9FF', letterSpacing: 0.5 },
  agendaDesc: { fontSize: 12, color: COLORS.textSecondary, marginTop: 4 },
  agendaLink: { fontSize: 12, fontWeight: '700', color: COLORS.pink, marginTop: 6 },
  cartazCard: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, borderRadius: 16, overflow: 'hidden', marginBottom: 12 },
  cartazImg: { width: '100%', aspectRatio: 4 / 5, backgroundColor: '#0B0B0E' }, // 02/12/2026 — formato do post do Instagram (1080×1350): a arte aparece inteira
  cartazModal: { width: '92%', maxHeight: '86%', backgroundColor: COLORS.card, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: COLORS.border },
  cartazModalImg: { width: '100%', height: 420, backgroundColor: '#0B0B0E', borderRadius: 12, marginBottom: 10 },
  cartazBtn: { flex: 1, backgroundColor: COLORS.pink, borderRadius: 12, paddingVertical: 10, alignItems: 'center' },
  cartazBtnTxt: { color: '#FFF', fontWeight: '700', fontSize: 12 },
  calendarIconBtn: { width: 32, height: 32, borderRadius: 10, backgroundColor: COLORS.card, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: COLORS.border },

  filterSection: { marginBottom: 12 },
  filterLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, paddingHorizontal: 16, marginBottom: 6 },
  chipsRow: { paddingHorizontal: 16, gap: 8 },
  maisFiltrosBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginBottom: 12, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.card },
  maisFiltrosTxt: { fontSize: 12, fontWeight: '800', color: COLORS.textPrimary },
  maisFiltrosSub: { fontSize: 11, color: COLORS.textSecondary, flexShrink: 1 },

  musicChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 18, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border },
  musicChipActive: { backgroundColor: COLORS.pink, borderColor: COLORS.pink },

  publicChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 18, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border },
  publicChipActive: { backgroundColor: COLORS.purple, borderColor: COLORS.purple },

  chipText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  chipTextActive: { color: '#FFF', fontWeight: '700' },

  listArea: { paddingHorizontal: 16, marginTop: 24 },
  listHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  // Rodada 143 — títulos de seção discretos, iguais ao "Membros Fundadores" da Home.
  sectionTitle: { ...TITULO_SECAO },
  eventCount: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '600' },

  eventCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, gap: 12, marginBottom: 8 },
  eventCardDestaque: { borderWidth: 1, borderColor: 'rgba(246,196,83,0.35)' },
  eventHora: { width: 52, alignItems: 'center' },
  eventHoraTxt: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  eventDiaTxt: { fontSize: 10, fontWeight: '600', color: COLORS.textSecondary, marginTop: 1 },
  tiposLinha: { gap: 8, paddingVertical: 10 },
  tipoChip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.card },
  tipoChipAtivo: { backgroundColor: COLORS.pink, borderColor: COLORS.pink },
  tipoChipTxt: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary },
  tipoChipQtd: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  eventCardDisabled: { opacity: 0.6 },
  eventThumb: { width: 48, height: 48, borderRadius: 14, backgroundColor: 'rgba(225, 48, 108, 0.12)', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  eventThumbImg: { width: 48, height: 48 },
  eventHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
  eventDate: { fontSize: 11, fontWeight: '700', color: COLORS.pink },
  guestListBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(76, 175, 125, 0.15)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  guestListBadgeText: { fontSize: 10, fontWeight: '700', color: COLORS.green },
  eventTitle: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
  eventLocation: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  eventLocationLink: { textDecorationLine: 'underline', color: COLORS.pink },
  eventPrice: { fontSize: 11, fontWeight: '700', color: COLORS.gold, marginTop: 4 },
  festasPagasTitulo: { ...TITULO_SECAO, marginBottom: 10 },
  nosBaresTitulo: { ...TITULO_SECAO, fontSize: 13, marginTop: 18, marginBottom: 8 },
  nosBaresTituloDia: { color: 'rgba(255,255,255,0.55)', fontSize: 11, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase', marginTop: 6, marginBottom: 6 },
  nosBaresMais: { alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 2, marginBottom: 6 },
  nosBaresMaisTxt: { color: '#E1306C', fontSize: 13, fontWeight: '800' },
  festasGrade: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  festasVerTodas: { fontSize: 12, fontWeight: '800', color: '#E1306C' },
  // Rodada 142 — flier em pé (4:5), como as festas fazem: nada cortado.
  festaPagaCard: { borderRadius: 12, overflow: 'hidden', backgroundColor: '#2A1B3D' },
  destCab: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  destQtd: { fontSize: 12, fontWeight: '700', color: 'rgba(255,255,255,0.5)' },
  destHora: { marginTop: 6, fontSize: 11, fontWeight: '800', color: '#E1306C' },
  destTitulo: { marginTop: 2, fontSize: 12.5, fontWeight: '800', color: '#FFFFFF', lineHeight: 16 },
  destCasa: { marginTop: 1, fontSize: 11, color: 'rgba(255,255,255,0.6)' },
  diaSelo: { position: 'absolute', top: 6, left: 6, maxWidth: '88%', backgroundColor: 'rgba(0,0,0,0.7)', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 },
  diaSeloTxt: { color: '#FFF', fontSize: 9, fontWeight: '900', letterSpacing: 0.4 },
  vipSelo: { position: 'absolute', bottom: 8, left: 8, backgroundColor: '#7E57C2', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  vipSeloTxt: { color: '#FFF', fontSize: 9.5, fontWeight: '900', letterSpacing: 0.6 },
  festaSemFlier: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 6 },
  festaSemFlierTxt: { fontSize: 10.5, fontWeight: '800', color: '#FFFFFF', textAlign: 'center' },
  festaPagaFoto: { flex: 1, backgroundColor: '#2A1B3D', alignItems: 'center', justifyContent: 'center' },
  festaPagaTexto: { height: 38, paddingHorizontal: 6, paddingVertical: 4, justifyContent: 'center' },
  festaPagaData: { fontSize: 9, fontWeight: '800', color: '#F6C453' },
  festaPagaNome: { fontSize: 10.5, lineHeight: 13, fontWeight: '800', color: '#FFFFFF' },
  filtrarLinha: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 12 },
  filtrarBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.card, borderRadius: 12, paddingHorizontal: 12, height: 32 },
  filtrarTxt: { color: COLORS.textPrimary, fontSize: 12, fontWeight: '700' },
  filtrarLimpar: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '700' },
  filtrarOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  filtrarSheet: { backgroundColor: COLORS.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, paddingBottom: 32 },
  filtrarTitulo: { color: COLORS.textPrimary, fontSize: 16, fontWeight: '800', marginBottom: 4 },
  filtrarSecao: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase', marginTop: 14, marginBottom: 8 },
  filtrarChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filtrarVazio: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 19, marginTop: 10 },
  chip: { borderWidth: 1, borderColor: COLORS.border, backgroundColor: '#0B0B0E', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  chipAtivo: { backgroundColor: COLORS.pink, borderColor: COLORS.pink },
  chipTxt: { color: COLORS.textPrimary, fontSize: 12, fontWeight: '700' },
  filtrarOk: { marginTop: 16, backgroundColor: COLORS.pink, borderRadius: 14, height: 46, alignItems: 'center', justifyContent: 'center' },
  filtrarOkTxt: { color: '#FFF', fontSize: 14, fontWeight: '800' },
  patrocinadoBadge: { fontSize: 10, fontWeight: '700', color: COLORS.purple, marginTop: 2 },

  emptyBox: { padding: 30, alignItems: 'center', gap: 10, backgroundColor: COLORS.card, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, marginTop: 10 },
  emptyText: { fontSize: 12, color: COLORS.textSecondary, textAlign: 'center' },

  // Modais
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.75)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 },
  modalContent: { width: '100%', backgroundColor: COLORS.card, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: COLORS.border },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary },
  modalOptionsList: { gap: 10 },
  modalOptionCard: { padding: 14, borderRadius: 14, backgroundColor: '#0B0B0E', borderWidth: 1, borderColor: COLORS.border },
  modalOptionActive: { borderColor: COLORS.pink, backgroundColor: 'rgba(225, 48, 108, 0.12)' },
  modalOptionTitle: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  modalOptionSub: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },

  // Modal Nome na Lista VIP
  listModalContent: { width: '100%', backgroundColor: COLORS.card, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: COLORS.border },
  listEventName: { fontSize: 15, fontWeight: '800', color: COLORS.pink },
  listEventSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  statusText: { fontSize: 12, fontWeight: '600', color: COLORS.textPrimary, lineHeight: 18 },
  formGroup: { marginBottom: 12 },
  inputLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 6 },
  textInput: { height: 44, borderRadius: 12, backgroundColor: '#0B0B0E', borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 14, color: COLORS.textPrimary, fontSize: 12 },
  submitListBtn: { height: 48, backgroundColor: BOTAO.fundo, borderWidth: 1, borderColor: BOTAO.borda, borderRadius: BOTAO.raio, justifyContent: 'center', alignItems: 'center', marginTop: 8 },
  submitListBtnText: { fontSize: 15, fontWeight: '600', color: '#FFF' },
});

function normCidadeEv(c?: string | null): string {
  return (c || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
}
