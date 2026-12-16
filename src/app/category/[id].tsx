import { Feather, Ionicons } from '@expo/vector-icons';
import FotoRedonda from '../../components/publico/FotoRedonda';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Linking,
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CATEGORIAS, CATEGORIA_REAL_LABEL, CategoriaSlugUI, SUBTITULO_CATEGORIA } from '../../lib/categorias';
import { useAuth } from '../../lib/authContext';
import { nomeBonito } from '../../lib/nomeBonito';
import { compararDestaque, deveExibirGlow, deveIncluirEm, emAltaDaHora } from '../../lib/destaque';
import { CONFIG_RODIZIO_PADRAO, ConfigRodizio, lerConfigRodizio } from '../../lib/rodizioConfig';
import { useSlotHora } from '../../hooks/useSlotHora';
import { textoLocalizacao } from '../../lib/localizacao';
import { formatarNome } from '../../lib/texto';
import { abertoAgora } from '../../lib/horario';
import { rotuloTag } from '../../lib/taxonomia';
import { useLocation } from '../../hooks/useLocation';
import { useCidadeAtual } from '../../hooks/useCidadeAtual';
import * as Location from 'expo-location';
import { supabase } from '../../lib/supabase';
import { useRastrearTela } from '../../lib/usoTelas';
import FiltrosPilulas, { FiltroDef } from '../../components/FiltrosPilulas';
import { ACOLHIMENTO } from '../../lib/acolhimento';
import CabecalhoTela from '../../components/CabecalhoTela';
import VitrineCategoria from '../../components/VitrineCategoria';
import AgendaBares from '../../components/AgendaBares';
import SeloFundador, { ComSeloFundador } from '../../components/SeloFundador';
import SubcategoriaBanners, { agruparSubcategorias, chaveDoLocal, localNaSubcategoria } from '../../components/SubcategoriaBanners';
import { useSubcategorias } from '../../lib/subcategorias';
import { EstadoSubcategorias, buscarEstadoSubcategorias, buscarPaginasSub, buscarSubcategoriasDesligadas } from '../../lib/vitrine';
import { Anuncio } from '../../components/CarrosselAnuncios';
import { buscarIdsFundadores } from '../../lib/vitrine';
import { TITULO_SECAO } from '../../constants/theme';
import { abrirWhatsApp } from '../../utils/abrirWhatsApp';
import { WHATSAPP_DICAS } from '../../constants/links';

// Rodada 41 — mapeia o categoria_tipo real (enum do banco) pra o mesmo
// slug de seção usado em destaque_secao_fixada (ver /admin), pra fixação
// manual de destaque funcionar também nas páginas de categoria. Sem
// entrada aqui (ex.: a página "Todos") = essa página nunca casa com uma
// fixação — só segue prioridade de plano + rotação semanal.
const SECAO_POR_CATEGORIA_REAL: Record<string, string> = {
  lugares: 'bares',
  gastronomia: 'gastronomia',
  cultura: 'cultura',
  turismo: 'turismo',
};

// Alguns cadastros vêm com CNPJ na frente da razão social ("34.076.279 Emerson Moreira…"): tira o número da lista.
function nomeNaLista(nome?: string | null): string {
  const limpo = (nome || '').replace(/^\s*[\d.\/-]{6,}\s+/, '');
  return formatarNome(limpo || nome);
}

// Prioridade de plano na lista (menor = aparece antes). Só conta plano com status ativo.
function ordemPlano(l: { plano_comercial?: string | null; plano_comercial_status?: string | null }): number {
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

// Filtros mostrados nas páginas de categoria (Trip mantém os seus). Lista provisória — a Andrea ainda vai definir.
// dez/2026 (B4): + "Com cupom" (casas com cupom que vale hoje).
const FILTROS_CATEGORIA = ['perto', 'aberto', 'publico', 'acolhimento', 'bairro', 'cupom'];
// 18/11 — Agências e viagens (Turismo): o que importa é se atende online e onde fica (pode nem ter porta).
const FILTROS_TURISMO = ['atende', 'cidade'];
const ATENDE: Record<string, string[]> = { Online: ['online', 'ambos'], Presencial: ['presencial', 'ambos'] };

// Predominância de público (locais.publico_tags, definido pelo parceiro no portal). Rótulo mostrado -> tag.
const PUBLICOS: { slug: string; rotulo: string }[] = [
  { slug: 'gay', rotulo: 'Gay' },
  { slug: 'lesbica', rotulo: 'Lésbico' },
  { slug: 'bi', rotulo: 'Bissexual' },
  { slug: 'trans', rotulo: 'Trans e travestis' },
  { slug: 'nao_binario', rotulo: 'Não binário' },
  { slug: 'queer', rotulo: 'Queer' },
  { slug: 'ursos', rotulo: 'Ursos' },
  { slug: 'daddy', rotulo: 'Daddy' },
  { slug: 'leather', rotulo: 'Leather' },
  { slug: 'drag', rotulo: 'Drag' },
  { slug: 'misto_lgbt', rotulo: 'Misto LGBT+' },
  { slug: 'aliados', rotulo: 'Aliados (friendly)' },
];

const COLORS = {
  background: '#0B0B0E',
  card: '#161520',
  border: '#232230',
  textPrimary: '#FFFFFF',
  textSecondary: '#A0A0B2',
  textMuted: '#626274',
  pink: '#E1306C',
  purple: '#7E57C2',
  safeSpace: '#4CAF7D',
  gold: '#FFD54F',
};

// Filtro "Perto de mim": rótulo mostrado -> raio em km.
const RAIOS_KM: Record<string, number> = {
  'Até 1 km': 1,
  'Até 3 km': 3,
  'Até 5 km': 5,
  'Até 10 km': 10,
  'Até 25 km': 25,
};

function distanciaKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

interface LocalItem {
  id: string;
  nome: string;
  categoria: string;
  subcategoria: string | null;
  subcategorias?: string[] | null; // 02/12/2026 — várias subcategorias (migration 171)
  soLista?: boolean; // 02/12/2026 — está aqui como categoria EXTRA: só na lista, sem destaque
  bairro: string | null;
  bairro_exibicao?: string | null;
  cidade: string;
  foto_capa_url: string | null;
  safe_space: boolean;
  plano_destaque: 'basico' | 'destaque' | 'vip';
  destaque_secao_fixada: string | null;
  destaque_secoes: string[] | null;
  destaque_ate: string | null;
  plano_comercial?: string | null;
  plano_comercial_status?: string | null;
  experiencias: string[] | null;
  rating_media: number;
  rating_total: number;
  lat: number | null;
  lng: number | null;
  logo_url?: string | null;
  galeria_fotos?: string[] | null;
  atributos?: { comodidades?: string[]; convenio?: string } | null;
  tipo_hospedagem?: string | null;
  horario_funcionamento?: any;
  publico_tags?: string[] | null;
  atendimento_tipo?: string | null;
  contato_telefone?: string | null;
  especialidade?: string | null;
  acolhimento?: string[] | null; // 142
}

export default function CategoryListScreen() {
  useRastrearTela('categoria', { detalheParam: 'id' });
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, session } = useAuth();

  const { id, title, search, experiencia, tipo, sub } = useLocalSearchParams<{
    id: string;
    sub?: string; // página própria de uma subcategoria (Bares › Botecos)
    title?: string;
    search?: string;
    experiencia?: string;
    // Nova versão (Dicas Trip): atalhos "Hospedagem", "Agências" etc.
    // mandam palavras-chave separadas por "|" pra filtrar pela
    // subcategoria (texto livre) — ex.: "hotel|pousada|hostel".
    tipo?: string;
  }>();
  const palavrasTipo = (tipo ? decodeURIComponent(tipo.toString()) : '')
    .toLowerCase()
    .split('|')
    .map((x) => x.trim())
    .filter(Boolean);
  const slug = (id || '').toString().toLowerCase();
  const isTodos = slug === 'todos';
  // Rodada 44 — chips "Escolha pela experiência" da Home agora mandam o
  // slug real (locais.experiencias, migration 025) pra filtrar de
  // verdade aqui, em vez de só um título decorativo (era o bug que a
  // Andrea pediu pra corrigir).
  const experienciaSlug = experiencia ? decodeURIComponent(experiencia) : null;

  const categoriaConfig = CATEGORIAS[slug as CategoriaSlugUI];
  // Rodada 138 — "Destaques" (Membros Fundadores) não tem categoria real (categoriaReal: null). O `?? slug` virava
  // .eq('categoria', 'destaques'), que não existe no banco: dava erro 22P02 e a lista de Fundadores vinha vazia.
  const categoriaReal = isTodos || slug === 'destaques' ? null : categoriaConfig?.categoriaReal ?? slug;
  const tituloCat = title
    ? decodeURIComponent(title)
    : categoriaConfig?.label || (categoriaReal ? CATEGORIA_REAL_LABEL[categoriaReal] : 'Todos os Locais');

  // Rodada 137 — todo Membro Fundador (plano OU selo) ganha a borda de arco-íris na lista.
  const [idsSeloFundador, setIdsSeloFundador] = useState<Set<string>>(new Set());
  useEffect(() => { buscarIdsFundadores().then((ids) => setIdsSeloFundador(new Set(ids))).catch(() => {}); }, []);
  const [loading, setLoading] = useState(true);
  const [locais, setLocais] = useState<LocalItem[]>([]);
  const [favoritos, setFavoritos] = useState<string[]>([]);

  // null = ainda não escolheu: abre em "Em Alta" só se houver quem entre ali (e não veio de busca, tag ou atalho).
  const subFixa = sub ? decodeURIComponent(String(sub)) : null;
  const [selectedSubcat, setSelectedSubcat] = useState<string | null>(subFixa);
  // Ligado no Modo equipe (quando a categoria passa de 12 casas pagas): subcategoria abre em página própria.
  const [paginasSub, setPaginasSub] = useState<Set<string>>(new Set());
  const [paginasOk, setPaginasOk] = useState(false);
  useEffect(() => { if (categoriaReal) void buscarPaginasSub(categoriaReal).then((p) => { setPaginasSub(p); setPaginasOk(true); }); }, [categoriaReal]);
  // Filtros em pílulas (todas as categorias): id do filtro -> opção escolhida.
  const [filtros, setFiltros] = useState<Record<string, string | undefined>>({});
  const maxDistance = filtros.perto ? RAIOS_KM[filtros.perto] ?? 999 : 999;
  const [searchQuery, setSearchQuery] = useState(search ? decodeURIComponent(search) : '');

  const { coords, loading: loadingLocation, errorMsg: locationError } = useLocation(maxDistance !== 999);
  // ---------- dez/2026 (B4): cupom do dia, agenda de hoje, Nº do fundador e distância por casa ----------
  type ExtraCasa = { cupom?: string; agenda?: string; numero?: number };
  const [extras, setExtras] = useState<Record<string, ExtraCasa>>({});
  // (locais é declarado acima)
  const idsLista = locais.map((l) => l.id).join(',');
  useEffect(() => {
    const ids = idsLista ? idsLista.split(',') : [];
    if (!ids.length) { setExtras({}); return; }
    let vivo = true;
    (async () => {
      const agora = new Date();
      const dow = agora.getDay();
      const pad = (n: number) => String(n).padStart(2, '0');
      const hoje = `${agora.getFullYear()}-${pad(agora.getMonth() + 1)}-${pad(agora.getDate())}`;
      const minAgora = agora.getHours() * 60 + agora.getMinutes();
      const min = (h?: string | null) => { const m = /^(\d{1,2}):?(\d{2})?/.exec((h || '').trim()); return m ? Number(m[1]) * 60 + Number(m[2] || 0) : null; };
      const horaH = (h?: string | null) => { const m = min(h); return m === null ? '' : `${Math.floor(m / 60) % 24}h${m % 60 ? pad(m % 60) : ''}`; };
      // .in() com muitos ids estoura o tamanho do endereço: busca em lotes de 150.
      const lotes: string[][] = [];
      for (let k = 0; k < ids.length; k += 150) lotes.push(ids.slice(k, k + 150));
      const out: Record<string, ExtraCasa> = {};
      await Promise.all(lotes.map(async (lote) => {
        const [cup, ag, num] = await Promise.all([
          (supabase.from('cupons') as any).select('local_id, titulo, valido_de, valido_ate, dias_semana, hora_inicio, hora_fim').eq('ativo', true).in('local_id', lote),
          (supabase.from('agenda_semanal') as any).select('local_id, dia_semana, data, tipo, horario, titulo').eq('ativo', true).in('local_id', lote),
          (supabase.from('locais') as any).select('id, fundador_numero').in('id', lote), // sem a migração 166: falha e segue sem Nº
        ]);
        // Cupom que vale hoje (dia da semana e horário de fim ainda não passou; validade de/até).
        for (const c of ((cup.error ? [] : cup.data) as any[]) || []) {
          if (out[c.local_id]?.cupom) continue;
          if (c.valido_de && new Date(c.valido_de).getTime() > agora.getTime()) continue;
          if (c.valido_ate && new Date(c.valido_ate).getTime() < agora.getTime()) continue;
          const dias = c.dias_semana as number[] | null;
          if (dias && dias.length > 0 && dias.length < 7 && !dias.includes(dow)) continue;
          const ini = min(c.hora_inicio); const fim = min(c.hora_fim);
          if (fim !== null && !(ini !== null && fim < ini) && minAgora >= fim) continue;
          const pct = /(\d{1,3})\s*%/.exec(c.titulo || '');
          (out[c.local_id] ||= {}).cupom = pct ? `-${pct[1]}% hoje` : `Cupom: ${c.titulo}`;
        }
        // Agenda de hoje: a programação com data de hoje vale sobre a fixa do dia da semana (como na aba Eventos).
        const ags = ((ag.error ? [] : ag.data) as any[]) || [];
        const porCasa = new Map<string, any[]>();
        for (const a of ags) {
          if (a.tipo === 'semana') continue;
          if (a.data ? a.data !== hoje : a.dia_semana !== dow) continue;
          (porCasa.get(a.local_id) || porCasa.set(a.local_id, []).get(a.local_id)!).push(a);
        }
        porCasa.forEach((lista, localId) => {
          const datados = lista.filter((a) => !!a.data);
          const a = (datados.length ? datados : lista).sort((x, y) => (min(x.horario) ?? 9999) - (min(y.horario) ?? 9999))[0];
          (out[localId] ||= {}).agenda = `Hoje${a.horario ? ` ${horaH(a.horario)}` : ''} · ${a.titulo || 'Programação'}`;
        });
        for (const n of ((num.error ? [] : num.data) as any[]) || []) if (n.fundador_numero) (out[n.id] ||= {}).numero = n.fundador_numero;
      }));
      if (vivo) setExtras(out);
    })().catch(() => {});
    return () => { vivo = false; };
  }, [idsLista]);
  // Distância sem pedir permissão: usa a localização que o celular já liberou (ou a do filtro "Perto de mim").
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
  const posicao = coords || posSilenciosa;


  const carregar = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('locais')
        .select(
          'id, nome, categoria, subcategoria, subcategorias, bairro, bairro_exibicao, cidade, foto_capa_url, safe_space, plano_destaque, destaque_secao_fixada, destaque_secoes, destaque_ate, plano_comercial, plano_comercial_status, experiencias, rating_media, rating_total, lat, lng, logo_url, galeria_fotos, atributos, tipo_hospedagem, horario_funcionamento, publico_tags, atendimento_tipo, contato_telefone, especialidade'
        )
        .eq('status', 'aprovado')
        .limit(1000);

      if (categoriaReal) query = query.eq('categoria', categoriaReal);
      // "Destaques" = Membros Fundadores (selo real em local_badges).
      if (slug === 'destaques') {
        const idsFund = await buscarIdsFundadores();
        query = query.in('id', idsFund.length > 0 ? idsFund : ['00000000-0000-0000-0000-000000000000']);
      }
      if (experienciaSlug) query = query.contains('experiencias', [experienciaSlug]);

      const { data, error } = await query;
      if (error) throw error;

      const itens = ((data as any) || []) as LocalItem[];
      // Locais cuja categoria PRINCIPAL é outra mas que também aparecem aqui (migration 072). Entram com a subcategoria desta categoria.
      if (categoriaReal && !experienciaSlug && slug !== 'destaques') {
        try {
          const { data: extras } = await supabase.from('local_categorias_extra').select('local_id, subcategoria, subcategorias').eq('categoria', categoriaReal);
          const jaTem = new Set(itens.map((i) => i.id));
          const novos = ((extras as any[]) || []).filter((x) => !jaTem.has(x.local_id));
          if (novos.length > 0) {
            const { data: ls } = await supabase
              .from('locais')
              .select('id, nome, categoria, subcategoria, subcategorias, bairro, bairro_exibicao, cidade, foto_capa_url, safe_space, plano_destaque, destaque_secao_fixada, destaque_secoes, destaque_ate, plano_comercial, plano_comercial_status, experiencias, rating_media, rating_total, lat, lng, logo_url, galeria_fotos, atributos, tipo_hospedagem, horario_funcionamento, publico_tags, atendimento_tipo, contato_telefone, especialidade')
              .eq('status', 'aprovado')
              .in('id', novos.map((x) => x.local_id));
            const subDe = new Map(novos.map((x) => [x.local_id as string, { sub: x.subcategoria as string | null, subs: (x.subcategorias as string[] | null) ?? null }]));
            // 02/12/2026 — regra da Andrea: destaque só na categoria PRINCIPAL. Aqui (categoria extra) o local entra
            // só na lista, como card simples: sem plano/fixação (não vira banner, cupom nem Em Alta) e depois dos locais da casa.
            for (const l of ((ls as any[]) || [])) {
              const sx = subDe.get(l.id);
              itens.push({
                ...l,
                subcategoria: sx?.sub ?? null,
                subcategorias: sx?.subs ?? null,
                soLista: true,
                plano_comercial: 'freemium',
                plano_comercial_status: 'ativo',
                plano_destaque: 'basico',
                destaque_secao_fixada: null,
                destaque_secoes: [],
                destaque_ate: null,
              } as LocalItem);
            }
          }
        } catch { /* migration 072 ainda não rodou: segue só com a categoria principal */ }
      }
      const secaoDestaque = categoriaReal ? SECAO_POR_CATEGORIA_REAL[categoriaReal] || 'nenhuma' : 'nenhuma';
      // Quem paga (selo DESTAQUE) ou foi fixado vem primeiro; depois a ordem de sempre.
      const cmp = compararDestaque<LocalItem>(secaoDestaque);
      // Ordem da lista: Premium/Fundador primeiro, depois Intermediário, depois os demais (Starter, Freemium).
      // Dentro de cada grupo vale a ordem de sempre (fixados no /admin, rotação, nome).
      itens.sort((a, b) => ordemPlano(a) - ordemPlano(b) || Number(!!a.soLista) - Number(!!b.soLista) || Number(deveExibirGlow(b)) - Number(deveExibirGlow(a)) || cmp(a, b));
      setLocais(itens);
      // 142 — acolhimento e acessibilidade (consulta separada: não quebra a lista se a migração ainda não rodou)
      if (itens.length > 0) {
        supabase.from('locais').select('id, acolhimento').in('id', itens.map((i) => i.id)).then(({ data: ac, error: eAc }) => {
          if (eAc || !ac) return;
          const mapa = new Map((ac as { id: string; acolhimento: string[] | null }[]).map((x) => [x.id, x.acolhimento || []]));
          setLocais((atual) => atual.map((l) => ({ ...l, acolhimento: mapa.get(l.id) || [] })));
        }, () => {});
      }

      if (user?.id && itens.length > 0) {
        const { data: favs } = await supabase
          .from('favoritos_locais')
          .select('local_id')
          .eq('user_id', user.id)
          .in('local_id', itens.map((i) => i.id));
        setFavoritos((favs || []).map((f: any) => f.local_id));
      } else {
        setFavoritos([]);
      }
    } catch (err) {
      console.error('Erro ao carregar categoria:', err);
      setLocais([]);
    } finally {
      setLoading(false);
    }
  }, [categoriaReal, experienciaSlug, user?.id, slug]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  useEffect(() => {
    if (locationError) {
      Alert.alert('Localização', 'Não conseguimos acessar sua localização. Mostrando todas as distâncias.');
      setFiltros((f) => ({ ...f, perto: undefined }));
    }
  }, [locationError]);

  // Páginas de experiência (Dates, Dançar, Drag Show, Karaokê…) usam a MESMA regra de Em Alta
  // da Home (emAltaDaHora): pagantes/fixados primeiro e, com "completar" ligado no /admin, as
  // vagas que sobram em rodízio com locais que têm foto. Assim toda experiência tem Em Alta.
  // Categorias seguem a regra antiga: plano pago ativo ou fixado no /admin.
  const [cfgRodizio, setCfgRodizio] = useState<ConfigRodizio>(CONFIG_RODIZIO_PADRAO);
  useEffect(() => {
    if (!experienciaSlug) return;
    let vivo = true;
    lerConfigRodizio().then((c) => { if (vivo) setCfgRodizio(c); }).catch(() => {});
    return () => { vivo = false; };
  }, [experienciaSlug]);
  const slotRodizio = useSlotHora(cfgRodizio.intervaloMin);
  const idsEmAlta = useMemo(() => {
    if (experienciaSlug) {
      return new Set(emAltaDaHora(locais, slotRodizio, cfgRodizio.tamanho, cfgRodizio.completarEmAlta).map((l) => l.id));
    }
    return new Set(locais.filter((l) => deveIncluirEm(l, 'em_alta')).map((l) => l.id));
  }, [locais, experienciaSlug, slotRodizio, cfgRodizio]);
  const qtdEmAlta = idsEmAlta.size;
  const temEmAlta = qtdEmAlta > 0;
  // Páginas de experiência (Dates, Dançar, Drag Show, Música ao vivo, Karaokê) seguem o
  // modelo de Em Alta: abrem em "Em Alta" quando há ao menos 3; senão, em "Todas".
  const abrirEmAlta = experienciaSlug ? qtdEmAlta >= 3 : temEmAlta;
  // Páginas de experiência mantêm Em Alta/Todas. Categorias usam banners de subcategoria: selectedSubcat guarda a chave
  // da subcategoria aberta ('' = Outros) e null = ainda na tela de banners.
  const subcatAtiva = experienciaSlug ? (selectedSubcat ?? (abrirEmAlta && !search && !tipo ? 'Em Alta' : 'Todas')) : (selectedSubcat ?? 'Todas');

  // Atalhos da Trip (Hospedagem, Passeios, Agências...): filtros em pílulas, no mesmo padrão
  // dos Roteiros. As opções saem só dos locais DESSE atalho (antes saíam de tudo e apareciam
  // pílulas sem resultado, como "Agência on-line" em Hospedagem).
  const modoTrip = palavrasTipo.length > 0;
  // Dez/2026 — a lista mostra só a cidade do usuário (antes, em Palmas apareciam
  // bares de SP a 1.497 km). Fica de fora: Trip/turismo (o destino é outro),
  // atendimento on-line e quando o usuário escolheu outra cidade no filtro.
  const cidadeUsuario = useCidadeAtual().cidade;
  const alvoCidade = normCidade(cidadeUsuario);
  // 03/12 — Membros Fundadores é vitrine nacional: mostra todos, os da cidade do usuário primeiro.
  const filtraPorCidade = !!alvoCidade && !modoTrip && slug !== 'turismo' && slug !== 'destaques';
  const locaisDoTipo = useMemo(
    () => (modoTrip ? locais.filter((l) => palavrasTipo.some((p) => (l.subcategoria || '').toLowerCase().includes(p))) : locais),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locais, tipo]
  );
  // Pílulas de filtro de TODAS as categorias. Cada categoria mostra só o que faz sentido
  // para ela, e cada pílula só aparece se existir ao menos uma opção com resultado.
  const filtrosDef = useMemo<FiltroDef[]>(() => {
    const unicos = (xs: (string | null | undefined)[]) =>
      Array.from(new Set(xs.filter((x): x is string => !!x && x.trim().length > 0))).sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const base = modoTrip ? locaisDoTipo : locais;
    const cidades = unicos(base.map((l) => nomeBonito(l.cidade)));
    const bairros = unicos(base.map((l) => nomeBonito(l.bairro_exibicao || l.bairro))); // 18/11: um só "República" (sem REPUBLICA/Republica)
    const comNota = base.some((l) => (l.rating_total || 0) > 0 && (l.rating_media || 0) >= 4);
    const lista: FiltroDef[] = [];
    // "Perto de mim": útil em tudo — em casa (bares, comida) e em viagem (hotel, passeio).
    lista.push({ id: 'perto', label: 'Perto de mim', curto: 'Perto', icone: 'navigation', opcoes: base.some((l) => l.lat != null && l.lng != null) ? Object.keys(RAIOS_KM) : [], valor: filtros.perto });
    if (modoTrip) {
      lista.push({ id: 'cidade', label: 'Destino', icone: 'map-pin', opcoes: cidades, valor: filtros.cidade });
      lista.push({ id: 'tipo', label: 'Tipo', icone: 'sliders', opcoes: unicos(base.map((l) => l.subcategoria)), valor: filtros.tipo });
      lista.push({ id: 'comodidade', label: 'Comodidades', icone: 'check-circle', opcoes: unicos(base.flatMap((l) => l.atributos?.comodidades || [])), valor: filtros.comodidade });
    } else {
      lista.push({ id: 'aberto', label: 'Aberto agora', curto: 'Aberto', icone: 'clock', opcoes: base.some((l) => abertoAgora(l)) ? ['Aberto agora'] : [], valor: filtros.aberto });
      const publicosPresentes = PUBLICOS.filter((p) => base.some((l) => (l.publico_tags || []).includes(p.slug))).map((p) => p.rotulo);
      lista.push({ id: 'publico', label: 'Público', titulo: 'Predominância de público', icone: 'users', opcoes: publicosPresentes, valor: filtros.publico });
      lista.push({ id: 'experiencia', label: 'Experiência', icone: 'star', opcoes: unicos(base.flatMap((l) => (l.experiencias || []).map(rotuloTag))), valor: filtros.experiencia });
      // 142 — acolhimento e acessibilidade (banheiro sem gênero, acessível, nome social…), informado pela casa
      lista.push({ id: 'acolhimento', label: 'Acolhimento', icone: 'heart', opcoes: ACOLHIMENTO.filter((a) => base.some((l) => (l.acolhimento || []).includes(a.slug))).map((a) => a.rotulo), valor: filtros.acolhimento });
      lista.push({ id: 'cidade', label: 'Cidade', icone: 'map-pin', opcoes: cidades.length > 1 ? cidades : [], valor: filtros.cidade });
      lista.push({ id: 'atende', label: 'Atende', icone: 'globe', opcoes: Object.keys(ATENDE).filter((k) => base.some((l) => ATENDE[k].includes(l.atendimento_tipo || 'presencial'))), valor: filtros.atende });
      lista.push({ id: 'bairro', label: 'Bairro', icone: 'home', opcoes: bairros.length > 1 && bairros.length <= 40 ? bairros : [], valor: filtros.bairro });
    }
    lista.push({ id: 'nota', label: 'Avaliação', icone: 'thumbs-up', opcoes: comNota ? ['4+ estrelas', '4,5+ estrelas'] : [], valor: filtros.nota });
    lista.push({ id: 'selo', label: 'Selo', icone: 'shield', opcoes: base.some((l) => l.safe_space) ? ['Safe Space'] : [], valor: filtros.selo });
    lista.push({ id: 'cupom', label: 'Com cupom', curto: 'Cupom', icone: 'tag', opcoes: base.some((l) => !!extras[l.id]?.cupom) ? ['Com cupom hoje'] : [], valor: filtros.cupom });
    // Categorias: poucos filtros (a lista exata ainda será definida). Para mudar, ajuste FILTROS_CATEGORIA.
    if (modoTrip) return lista;
    // 02/12/2026 — Artistas: só o que faz sentido para contratar/assistir (estilo e quem tem agenda).
    if (categoriaReal === 'artistas') {
      return [
        { id: 'estilo', label: 'Estilo', icone: 'music', opcoes: unicos(base.map((l) => nomeBonito(l.especialidade))), valor: filtros.estilo },
        { id: 'agenda', label: 'Com agenda', curto: 'Agenda', icone: 'calendar', opcoes: base.some((l) => !!extras[l.id]?.agenda) ? ['Com show marcado'] : [], valor: filtros.agenda },
      ];
    }
    if (categoriaReal === 'turismo') return lista.filter((f) => FILTROS_TURISMO.includes(f.id)).map((f) => (f.id === 'cidade' ? { ...f, label: 'Onde fica', opcoes: cidades } : f));
    return lista.filter((f) => FILTROS_CATEGORIA.includes(f.id));
  }, [locais, locaisDoTipo, modoTrip, filtros, categoriaReal, extras]);

  const subcategoriasList = useMemo(() => {
    const reais = Array.from(
      new Set(locais.map((l) => l.subcategoria).filter((s): s is string => !!s && s.trim().length > 0))
    );
    return [...(temEmAlta ? ['Em Alta'] : []), 'Todas', ...reais];
  }, [locais, temEmAlta]);

  const handleToggleFavorito = async (localId: string) => {
    if (!session || !user) {
      Alert.alert(
        'Salvar nos Favoritos',
        'Crie sua conta ou entre em poucos segundos para guardar seus locais preferidos.',
        [
          { text: 'Agora não', style: 'cancel' },
          { text: 'Entrar / Criar Conta', onPress: () => router.push('/(tabs)/profile') },
        ]
      );
      return;
    }

    const jaFavoritado = favoritos.includes(localId);
    try {
      if (jaFavoritado) {
        await supabase.from('favoritos_locais').delete().eq('local_id', localId).eq('user_id', user.id);
        setFavoritos(favoritos.filter((id) => id !== localId));
      } else {
        await supabase.from('favoritos_locais').insert({ local_id: localId, user_id: user.id });
        setFavoritos([...favoritos, localId]);
      }
    } catch (err: any) {
      Alert.alert('Erro', err?.message || 'Não foi possível atualizar seus favoritos.');
    }
  };

  // Em "Destaques" o espaço fixo de patrocínio mostra o Dicas Trip enquanto não houver patrocinador.
  const bannerTrip: Anuncio = {
    id: 'trip',
    chave: 'trip',
    tag: 'DICAS TRIP',
    titulo: 'Viaje pelo Brasil com quem entende a comunidade',
    cta: 'Explorar a Trip',
    icone: 'compass',
    cor: '#10B981',
    degrade: ['#10B981', '#0E7490'],
    onPress: () => router.push('/(tabs)/tourism' as any),
  };

  // Subcategorias fixas da categoria (ex.: Bares & Vida Noturna), se definidas em lib/subcategorias.ts.
  // Destaques (Fundadores) e Dicas Trip têm layout próprio: não recebem os ícones de subcategoria.
  // Lista editável pelo Modo equipe (nome, ícone, ordem, novas) — migration 148.
  const temSubs = !modoTrip && !experienciaSlug && !!categoriaReal && slug !== 'destaques' && slug !== 'turismo';
  const defsCat = useSubcategorias(temSubs ? categoriaReal : null);
  const defsSub = temSubs ? defsCat : undefined;
  const decodedTitle = subFixa ? `${tituloCat} › ${defsSub?.find((d) => d.chave === subFixa)?.rotulo || subFixa}` : tituloCat;

  // Design nov/2026 — página Destaques: categorias dos fundadores (Bares, Restaurantes, Festas & Eventos…) para filtrar a lista.
  const ROTULO_CAT_DESTAQUES: Record<string, string> = { lugares: 'Bares', gastronomia: 'Restaurantes', eventos: 'Festas & Eventos' };
  const [catDestaques, setCatDestaques] = useState<string | null>(null);
  const catsDestaques = useMemo(() => {
    if (slug !== 'destaques') return [] as string[];
    return Array.from(new Set(locais.map((l) => l.categoria).filter(Boolean))) as string[];
  }, [locais, slug]);

  const filteredPlaces = locais
    .map((item) => {
      const distanceKm =
        posicao && item.lat != null && item.lng != null
          ? distanciaKm(posicao.latitude, posicao.longitude, item.lat, item.lng)
          : null;
      return { ...item, distanceKm };
    })
    .filter((item) => {
      const matchesFiltros =
        (filtros.cidade
          ? nomeBonito(item.cidade) === filtros.cidade
          : !filtraPorCidade || item.atendimento_tipo === 'online' || item.atendimento_tipo === 'ambos' || (categoriaReal === 'artistas' && !item.cidade) || normCidade(item.cidade) === alvoCidade) &&
        (!filtros.atende || (ATENDE[filtros.atende] || []).includes(item.atendimento_tipo || 'presencial')) &&
        (!filtros.tipo || item.subcategoria === filtros.tipo || (item.subcategorias || []).includes(filtros.tipo)) &&
        (!filtros.comodidade || (item.atributos?.comodidades || []).includes(filtros.comodidade)) &&
        (!filtros.bairro || nomeBonito(item.bairro_exibicao || item.bairro) === filtros.bairro) &&
        (!filtros.aberto || abertoAgora(item)) &&
        (!filtros.publico || (item.publico_tags || []).includes(PUBLICOS.find((p) => p.rotulo === filtros.publico)?.slug || '')) &&
        (!filtros.experiencia || (item.experiencias || []).some((e) => rotuloTag(e) === filtros.experiencia)) &&
        (!filtros.acolhimento || (item.acolhimento || []).includes(ACOLHIMENTO.find((a) => a.rotulo === filtros.acolhimento)?.slug || '')) &&
        (!filtros.nota || ((item.rating_total || 0) > 0 && (item.rating_media || 0) >= (filtros.nota.startsWith('4,5') ? 4.5 : 4))) &&
        (!filtros.selo || item.safe_space) &&
        (!filtros.cupom || !!extras[item.id]?.cupom) &&
        (!filtros.estilo || nomeBonito(item.especialidade) === filtros.estilo) &&
        (!filtros.agenda || !!extras[item.id]?.agenda);

      const matchesSubcat = modoTrip
        ? true
        : experienciaSlug
        ? subcatAtiva === 'Em Alta'
          ? idsEmAlta.has(item.id)
          : subcatAtiva === 'Todas' || item.subcategoria === subcatAtiva
        : selectedSubcat === null || localNaSubcategoria(item, selectedSubcat, defsSub);

      const matchesTipo =
        palavrasTipo.length === 0 ||
        palavrasTipo.some((p) => (item.subcategoria || '').toLowerCase().includes(p));

      const matchesDistance = maxDistance === 999 || (item.distanceKm != null && item.distanceKm <= maxDistance) || (item.distanceKm == null && !coords);

      const matchesSearch =
        !searchQuery.trim() ||
        item.nome.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.bairro || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.cidade.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesCatDestaques = !catDestaques || item.categoria === catDestaques;

      return matchesFiltros && matchesSubcat && matchesTipo && matchesDistance && matchesSearch && matchesCatDestaques;
    })
    // 03/12 — Fundadores: os da cidade do usuário primeiro; os de fora depois, do mais perto ao mais longe.
    .sort((a, b) => {
      if (slug !== 'destaques' || !alvoCidade) return 0;
      const ca = Number(normCidade(a.cidade) === alvoCidade), cb = Number(normCidade(b.cidade) === alvoCidade);
      if (ca !== cb) return cb - ca;
      if (ca) return 0;
      return (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999);
    });
  const fundadoresNaCidade = slug === 'destaques' && !!alvoCidade ? locais.filter((l) => normCidade(l.cidade) === alvoCidade).length : 0;

  // Subcategorias em ícones redondos: logo abaixo das ofertas. Tocar filtra a lista; tocar de novo limpa.
  const [subDesligadas, setSubDesligadas] = useState<Set<string>>(new Set());
  const [estadoSub, setEstadoSub] = useState<EstadoSubcategorias>({ breve: new Set(), ativas: new Set() });
  useEffect(() => {
    let vivo = true;
    if (categoriaReal) buscarEstadoSubcategorias(categoriaReal).then((x) => { if (vivo) setEstadoSub(x); });
    if (categoriaReal) buscarSubcategoriasDesligadas(categoriaReal).then((x) => { if (vivo) setSubDesligadas(x); });
    return () => { vivo = false; };
  }, [categoriaReal]);
  // Dez/2026 — locais da cidade do usuário (mesma regra da lista). Subcategoria sem lugar na
  // cidade não aparece; sem nenhum lugar na cidade, filtros e título também somem.
  const locaisNaCidade = useMemo(
    // 14/12/2026 (Andrea): serviço on-line vale para todos — "só on-line" e "presencial e on-line" aparecem em qualquer cidade.
    () => (filtraPorCidade ? locais.filter((l) => l.atendimento_tipo === 'online' || l.atendimento_tipo === 'ambos' || (categoriaReal === 'artistas' && !l.cidade) || normCidade(l.cidade) === alvoCidade) : locais),
    [locais, filtraPorCidade, alvoCidade]
  );
  const semNadaNaCidade = filtraPorCidade && locais.length > 0 && locaisNaCidade.length === 0;
  const gruposSub = useMemo(
    () => (defsSub ? agruparSubcategorias(locaisNaCidade, defsSub).filter((g) => !subDesligadas.has(g.chave) && (filtraPorCidade ? g.qtd > 0 : true) && (g.chave !== '' || (g.qtd > 0 && categoriaReal !== 'lugares'))) : []),
    [locaisNaCidade, defsSub, subDesligadas, filtraPorCidade]
  );
  const subVitrine = !!defsSub && selectedSubcat !== null && selectedSubcat !== '';
  // "Usar os banners da categoria" na subcategoria (Modo equipe): desligado = só o que é da subcategoria.
  const herdaSub = !subDesligadas.has(`__herdar:${selectedSubcat}`);
  // Nov/2026 — subcategoria só ganha vitrine (banners + cupons) quando tem "Página própria" ligada no Modo equipe.
  // Sem página própria: a categoria segue com o banner dela no topo e, abaixo das subcategorias, só os locais (sem cupons).
  const vitrineSub = subVitrine && paginasSub.has(selectedSubcat as string);
  const soLocais = subVitrine && !vitrineSub;
  // Nov/2026 — Bares: "Agenda" é a primeira subcategoria e abre por padrão (programação dos bares + destaques da agenda).
  // Tocar numa subcategoria mostra os bares (lista de locais).
  // 23/11: a Agenda saiu da categoria Bares (fica na aba Eventos, em "Hoje na cidade" e no perfil do bar).
  // A categoria abre com TODOS os lugares; as subcategorias filtram a lista na própria tela.
  const comAgenda = false;
  const modoAgenda = comAgenda && selectedSubcat === null && !searchQuery.trim();
  const TODOS_DEF = { chave: '__todos', rotulo: 'Todos', curto: 'Todos', icone: 'grid', palavras: [] as string[] };
  const AGENDA_DEF = { chave: '__agenda', rotulo: 'Agenda', curto: 'Agenda', icone: 'calendar', palavras: [] as string[] };
  // Turismo: a navegação é pela aba Trip (Roteiros / Agências); a página de Agências lista todas as casas, sem ícones.
  // 02/12/2026: a fileira já tem margem própria de 16; o -16 alinha com o título e os cartões (antes ficava 32 da borda).
  const subNode = gruposSub.length > 0 && !subFixa && categoriaReal !== 'turismo' ? (
    <View style={{ marginHorizontal: -16 }}>
    <SubcategoriaBanners
      // 02/12/2026 — "Todos" como primeira bolinha (volta para a lista completa); marcada quando nenhuma subcategoria está aberta.
      // 02/12/2026 — em Bares, a última bolinha "Agenda dos bares" abre a aba Eventos só com a programação dos bares
      grupos={[...(gruposSub.length > 1 ? [{ chave: '__todos', rotulo: 'Todos', qtd: locaisNaCidade.length, foto: null } as any] : []), ...gruposSub, ...(slug === 'bares' ? [{ chave: '__agendabares', rotulo: 'Agenda dos bares', qtd: 1, foto: null } as any] : [])]}
      defs={[TODOS_DEF as any, ...(defsSub || []), { chave: '__agendabares', rotulo: 'Agenda dos bares', curto: 'Agenda dos bares', icone: 'calendar', palavras: [] } as any]}
      selecionada={selectedSubcat === null ? (gruposSub.length > 1 ? '__todos' : null) : selectedSubcat}
      cor={categoriaConfig?.color}
      categoriaAviso={slug}
      estado={estadoSub}
      onAbrir={(chave) => (chave === '__agendabares' ? router.push({ pathname: '/agenda-bares' as any, params: { agenda: '1' } }) : chave === '__agenda' || chave === '__todos' ? setSelectedSubcat(null) : paginasSub.has(chave)
        ? router.push({ pathname: '/category/[id]' as any, params: { id: slug, sub: chave } })
        // sem página própria: filtra aqui mesmo; tocar de novo volta para todos
        : setSelectedSubcat((atual) => (atual === chave ? null : chave)))}
    />
    </View>
  ) : undefined;

  // Filtros pequenos, logo abaixo da busca.
  const filtrosNode = (
    <View style={[styles.filterSection, { marginTop: 16, marginHorizontal: -16 }]}>
      <FiltrosPilulas
        filtros={filtrosDef}
        onSelecionar={(id, v) => setFiltros((f) => ({ ...f, [id]: v }))}
        onLimpar={() => setFiltros({})}
        compacto
      />
      {loadingLocation && maxDistance !== 999 && <ActivityIndicator size="small" color={COLORS.pink} style={{ marginTop: 6 }} />}
    </View>
  );

  return (
    <View style={styles.container}>
      <SafeAreaView style={[styles.safeArea, { paddingTop: insets.top }]}>
        {/* 02/12/2026 (modelo iFood) — voltar e busca na mesma linha. As pílulas de categoria saíram (decisão: as subcategorias redondas ficam logo abaixo). */}
        <View style={styles.topoBusca}>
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
              placeholder={`Buscar em ${decodedTitle}`}
              placeholderTextColor="#B8B0C8"
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
            />
          </View>
        </View>
        {/* dez/2026 (B4): os filtros ficam depois da vitrine (Patrocínio Master → subcategorias → Conheça → cupons) */}
        {!modoTrip && !!experienciaSlug && subcategoriasList.length > 1 && (
          <View style={styles.filterSection}>
            <FlatList
              horizontal
              data={subcategoriasList}
              keyExtractor={(item) => item}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsContainer}
              renderItem={({ item }) => {
                const isSelected = subcatAtiva === item;
                const isEmAlta = item === 'Em Alta';
                return (
                  <TouchableOpacity
                    style={[styles.chip, isSelected && styles.chipActive, isEmAlta && !isSelected && styles.chipEmAltaInactive]}
                    onPress={() => setSelectedSubcat(item)}
                    activeOpacity={0.8}
                  >
                    {isEmAlta && (
                      <Feather name="trending-up" size={12} color={isSelected ? '#FFF' : COLORS.gold} style={{ marginRight: 4 }} />
                    )}
                    <Text style={[styles.chipText, isSelected && styles.chipTextActive, isEmAlta && !isSelected && { color: COLORS.gold }]}>
                      {item}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        )}

        {loading ? (
          <View style={styles.emptyContainer}>
            <ActivityIndicator color={COLORS.pink} />
          </View>
        ) : (
          <FlatList
            data={modoAgenda ? [] : filteredPlaces}
            keyExtractor={(item) => item.id}
            ListHeaderComponent={
              <>
                {/* 02/12/2026 — ordem: subcategorias → filtros → banners (patrocínio, rotativo, cupons) → lista */}
                {subNode}
                {/* 02/12/2026 — Destaques no mesmo modelo das categorias: bolinhas (Todos + categorias dos fundadores). */}
                {catsDestaques.length > 1 && (
                  <View style={{ marginHorizontal: -16 }}>
                    <SubcategoriaBanners
                      grupos={[{ chave: '__todos', rotulo: 'Todos', qtd: locais.length, foto: null } as any, ...catsDestaques.map((c) => ({ chave: c, rotulo: ROTULO_CAT_DESTAQUES[c] || CATEGORIA_REAL_LABEL[c] || c, qtd: locais.filter((l) => l.categoria === c).length, foto: null } as any))]}
                      defs={[TODOS_DEF as any, ...catsDestaques.map((c) => {
                        const cfg = Object.values(CATEGORIAS).find((k) => k.categoriaReal === c);
                        const rotulo = ROTULO_CAT_DESTAQUES[c] || CATEGORIA_REAL_LABEL[c] || c;
                        return { chave: c, rotulo, curto: rotulo, icone: cfg?.icon || 'star', cor: cfg?.color, palavras: [] } as any;
                      })]}
                      selecionada={catDestaques ?? '__todos'}
                      cor={categoriaConfig?.color}
                      categoriaAviso={slug}
                      onAbrir={(chave) => setCatDestaques(chave === '__todos' ? null : (atual: any) => (atual === chave ? null : chave))}
                    />
                  </View>
                )}
                {locaisNaCidade.length > 0 && filtrosNode}
                <View style={{ marginTop: 12 }} />
                {!searchQuery.trim() && !(subFixa && (!paginasOk || !vitrineSub)) && (
                  <VitrineCategoria
                    // Subcategoria aberta (Bares › Botecos…): vitrine própria — patrocinador e banners da subcategoria.
                    key={vitrineSub ? `sub-${selectedSubcat}` : 'cat'}
                    slug={vitrineSub ? `${slug}--${selectedSubcat}` : slug}
                    titulo={decodedTitle}
                    categoriaReal={categoriaReal}
                    // Página própria da subcategoria: cupons só das casas dela.
                    idsLocaisOfertas={subFixa ? locais.filter((l) => !l.soLista && localNaSubcategoria(l, subFixa, defsSub)).map((l) => l.id) : undefined}
                    locais={(vitrineSub ? locais.filter((l) => localNaSubcategoria(l, selectedSubcat as string, defsSub)) : locais).filter((l) => !l.soLista)}
                    slugPai={vitrineSub && herdaSub ? slug : undefined}
                    locaisPai={vitrineSub && herdaSub ? locais : undefined}
                    telaBanners={vitrineSub ? `cat:${slug}:${selectedSubcat}` : undefined}
                    telaPai={vitrineSub && herdaSub ? `cat:${slug}` : undefined}
                    semOfertas={soLocais}
                    fundadores={slug === 'destaques'}
                    tituloLista={null}
                    tituloBanner={undefined} // 02/12: sem título acima do banner (mesmo padrão de Eventos)
                  />
                )}
                {/* Com busca, a vitrine some: as subcategorias continuam acima dos filtros. */}
                {modoAgenda && <AgendaBares categoria="lugares" cor={categoriaConfig?.color} publico={PUBLICOS.find((p) => p.rotulo === filtros.publico)?.slug || null} />}
                {slug === 'destaques' && !!alvoCidade && locais.length > 0 && fundadoresNaCidade === 0 && !searchQuery.trim() && (
                  <TouchableOpacity style={styles.avisoFund} activeOpacity={0.85} accessibilityRole="button"
                    onPress={() => void abrirWhatsParceiros(`Olá! Tenho um negócio em ${cidadeUsuario} e quero ser Membro Fundador do app Dicas LGBT+.`)}>
                    <View style={styles.vazioIcone}><Feather name="map-pin" size={18} color="#1A0B2E" /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.vazioTitulo}>{`${cidadeUsuario} ainda não tem Membro Fundador`}</Text>
                      <Text style={styles.vazioSub}>Abaixo, os fundadores de outras cidades. Tem um negócio aqui? Seja o primeiro.</Text>
                    </View>
                    <Feather name="chevron-right" size={18} color="#8A829C" />
                  </TouchableOpacity>
                )}
                {!modoAgenda && filteredPlaces.length > 0 && <View style={styles.contagemRow}>
                  <Text style={styles.contagemTxt}>{slug === 'destaques' ? (fundadoresNaCidade > 0 && fundadoresNaCidade < filteredPlaces.length ? `Em ${cidadeUsuario} e outras cidades` : fundadoresNaCidade === 0 && alvoCidade ? 'Em outras cidades' : 'Membros Fundadores') : filtraPorCidade ? (() => {
                    // 14/12: on-line de outra cidade não é "Em Palmas" — o título diz isso.
                    const deFora = filteredPlaces.filter((l) => normCidade(l.cidade) !== alvoCidade).length;
                    return deFora === 0 ? `Em ${cidadeUsuario}` : deFora === filteredPlaces.length ? 'On-line · atende todo o Brasil' : `Em ${cidadeUsuario} e on-line`;
                  })() : 'Todos os lugares'}</Text>
                  <Text style={styles.contagemQtd}>{filteredPlaces.length} {filteredPlaces.length === 1 ? 'lugar' : 'lugares'}</Text>
                </View>}
              </>
            }
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              modoAgenda ? undefined : semNadaNaCidade && !searchQuery.trim() ? (
              <View style={styles.vazioCidade}>
                <View style={styles.vazioCab}>
                  <View style={styles.vazioIcone}><Feather name="map-pin" size={20} color="#1A0B2E" /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.vazioTitulo}>{`Ainda não temos lugares em ${cidadeUsuario}`}</Text>
                    <Text style={styles.vazioSub}>{`${decodedTitle} chega aqui com a sua ajuda.`}</Text>
                  </View>
                </View>
                <TouchableOpacity style={styles.vazioLinha} onPress={() => void abrirWhatsParceiros(`Olá! Quero indicar um lugar de ${decodedTitle} em ${cidadeUsuario} para o app Dicas LGBT+.`)} activeOpacity={0.8} accessibilityRole="button">
                  <View style={[styles.vazioLinhaIcone, { backgroundColor: 'rgba(225,48,108,0.16)' }]}><Feather name="heart" size={16} color="#FF4FA3" /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.vazioLinhaTitulo}>Indicar um lugar</Text>
                    <Text style={styles.vazioLinhaSub}>Conhece um lugar acolhedor? A gente convida</Text>
                  </View>
                  <Feather name="chevron-right" size={18} color="#8A829C" />
                </TouchableOpacity>
                <TouchableOpacity style={[styles.vazioLinha, { borderBottomWidth: 0 }]} onPress={() => void abrirWhatsParceiros(`Olá! Tenho um negócio de ${decodedTitle} em ${cidadeUsuario} e quero cadastrar no app Dicas LGBT+.`)} activeOpacity={0.8} accessibilityRole="button">
                  <View style={[styles.vazioLinhaIcone, { backgroundColor: 'rgba(52,211,153,0.16)' }]}><Feather name="briefcase" size={16} color="#34D399" /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.vazioLinhaTitulo}>Tenho um negócio aqui</Text>
                    <Text style={styles.vazioLinhaSub}>Cadastro grátis em poucos minutos</Text>
                  </View>
                  <Feather name="chevron-right" size={18} color="#8A829C" />
                </TouchableOpacity>
              </View>
              ) : (
              <View style={styles.emptyContainer}>
                <Feather name="compass" size={32} color={COLORS.textMuted} />
                <Text style={styles.emptyTitle}>
                  {filtraPorCidade && locais.length > 0 && !searchQuery.trim() && !Object.values(filtros).some(Boolean)
                    ? `Ainda não temos lugares em ${cidadeUsuario}`
                    : locais.length > 0
                    ? 'Nada encontrado com esses filtros'
                    : experienciaSlug
                    ? 'Ainda não temos locais com essa experiência'
                    : 'Nenhum local por aqui ainda'}
                </Text>
                <Text style={styles.emptySub}>
                  {locais.length > 0
                    ? 'Tente outra busca, outra distância ou a opção "Todas".'
                    : experienciaSlug
                    ? 'Estamos cadastrando novos lugares. Volte em breve ou explore as outras experiências.'
                    : 'Novos locais aparecem aqui assim que forem aprovados pelo time.'}
                </Text>
              </View>
              )
            }
            renderItem={({ item, index }) => {
              // dez/2026 (B4) — 3 níveis pela ordemPlano: Premium/Fundador (cartão grande), Intermediário (médio),
              // demais (linha simples, agrupadas num bloco). Em todos: agenda de hoje do bar em rosa, se houver.
              const isFavorited = favoritos.includes(item.id);
              const nivel = ordemPlano(item);
              const avaliado = item.rating_total > 0;
              const fundador = !item.soLista && ((item.plano_comercial === 'fundador' && (item.plano_comercial_status ?? 'ativo') === 'ativo') || idsSeloFundador.has(item.id)); // extra = só lista: sem selo/borda
              const ex = extras[item.id] || {};
              // 02/12/2026 — artista: tipo (Solo, Drag, DJ…) e cidade no lugar do bairro (endereço não faz sentido)
              const tipoArtista = categoriaReal === 'artistas' ? ((defsSub || []).find((d) => d.chave === chaveDoLocal(item, defsSub))?.curto || item.subcategoria || '').replace(/\n/g, ' ') : '';
              const foraDaCidade = slug === 'destaques' && !!alvoCidade && normCidade(item.cidade) !== alvoCidade;
              const bairro = categoriaReal === 'artistas' ? [tipoArtista, nomeBonito(item.cidade)].filter(Boolean).join(' · ') : foraDaCidade ? nomeBonito(item.cidade) : nomeBonito(item.bairro_exibicao || item.bairro) || item.cidade;
              const dist = item.distanceKm != null && item.distanceKm < 200 ? (item.distanceKm < 1 ? `${Math.max(50, Math.round((item.distanceKm * 1000) / 50) * 50)} m` : `${item.distanceKm.toFixed(1).replace('.', ',')} km`) : null;
              const aberto = abertoAgora(item);
              const linhaLugar = (
                <Text style={styles.nvLugar} numberOfLines={1}>
                  {[bairro, dist].filter(Boolean).join(' · ')}
                  {aberto && nivel <= 1 ? <Text style={{ color: '#34D399' }}>{[bairro, dist].filter(Boolean).length ? ' · Aberto' : 'Aberto'}</Text> : null}
                  {avaliado && nivel <= 1 ? <Text>{`  ★ ${item.rating_media.toFixed(1).replace('.', ',')}`}</Text> : null}
                </Text>
              );
              const agendaHoje = ex.agenda ? <Text style={styles.nvAgenda} numberOfLines={1}>{ex.agenda}</Text> : null;
              const coracao = (
                <TouchableOpacity
                  style={styles.favBtn}
                  onPress={() => handleToggleFavorito(item.id)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  accessibilityRole="button"
                  accessibilityLabel={isFavorited ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
                >
                  <Feather name="heart" size={18} color={isFavorited ? '#FF4FA3' : COLORS.textMuted} />
                </TouchableOpacity>
              );
              const rotulo = [nomeNaLista(item.nome), fundador && ex.numero ? `Fundador número ${ex.numero}` : null, bairro, dist, aberto ? 'Aberto agora' : null, ex.agenda, ex.cupom].filter(Boolean).join('. ');
              const abrir = () => router.push(`/business/${item.id}` as any);

              // 02/12/2026 — linha única no modelo iFood (mesmo tamanho para todos): logo redondo, nome, nota + público
              // predominante, bairro · distância · aberto e, só nos planos pagos, as etiquetas de cupom e agenda de hoje.
              // A ordem continua pela regra comercial (ordemPlano); o Patrocínio Master segue como cartão grande no topo.
              const pago = nivel <= 1;
              const publico = PUBLICOS.filter((p) => (item.publico_tags || []).includes(p.slug)).slice(0, 2).map((p) => p.rotulo);
              const logo = item.logo_url || item.foto_capa_url;
              // 02/12/2026 — especialidade (ex.: Endocrinologista) e convênio na linha de baixo; sem o campo,
              // usa o que vem depois do " - " no nome ("Marcelo Brandão Jacob - endocrinologista").
              const partesNome = item.nome.split(/\s+[-–]\s+/);
              const espDoNome = partesNome.length > 1 ? partesNome.slice(1).join(' ') : '';
              const especialidade = (item.especialidade || espDoNome || '').trim();
              const nomeExibir = espDoNome && !item.especialidade ? partesNome[0] : item.nome;
              const conv = String(item.atributos?.convenio || '').toLowerCase();
              const atend = item.atendimento_tipo === 'online' ? (categoriaReal === 'saude' ? 'Teleconsulta' : 'On-line') : item.atendimento_tipo === 'ambos' ? (categoriaReal === 'saude' ? 'Presencial e teleconsulta' : 'Presencial e on-line') : '';
              const convTxt = conv === 'aceita' || conv === 'sim' ? 'Aceita convênio' : conv === 'particular' || conv === 'nao' ? 'Só particular' : conv === 'ambos' ? 'Convênio e particular' : '';
              const whats = numeroWhats(item.contato_telefone);
              const iniciais = nomeNaLista(nomeExibir).split(/\s+/).filter((w) => w.length > 2).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
              return (
                <TouchableOpacity style={styles.ifLinha} onPress={abrir} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={rotulo}>
                  <View style={styles.ifLogoCaixa}>
                    <View style={styles.ifLogo}>
                      {logo ? <FotoRedonda logo={item.logo_url} foto={item.foto_capa_url} raio={24} /> : <Text style={styles.ifIniciais}>{iniciais || '•'}</Text>}
                    </View>
                    {fundador && <SeloFundador tamanho={17} style={styles.ifSelo} />}
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={styles.ifNomeLinha}>
                      <Text style={styles.ifNome} numberOfLines={1}>{nomeNaLista(nomeExibir)}</Text>
                      {fundador && !!ex.numero && <Text style={styles.ifNumero}>Nº {String(ex.numero).padStart(2, '0')}</Text>}
                      {nivel === 0 && !fundador && <View style={styles.ifDestaque}><Text style={styles.ifDestaqueTxt}>Destaque</Text></View>}
                    </View>
                    {(!!especialidade || !!convTxt || !!atend) && (
                      <Text style={styles.ifEsp} numberOfLines={1}>
                        {[especialidade ? especialidade.charAt(0).toUpperCase() + especialidade.slice(1) : '', atend].filter(Boolean).join(' · ')}
                        {(especialidade || atend) && convTxt ? ' · ' : ''}
                        {convTxt ? <Text style={{ color: conv === 'particular' || conv === 'nao' ? '#B8B0C8' : '#34D399' }}>{convTxt}</Text> : null}
                      </Text>
                    )}
                    {(avaliado || publico.length > 0) && (
                      <Text style={styles.ifInfo} numberOfLines={1}>
                        {avaliado ? <Text style={styles.ifNota}>{`★ ${item.rating_media.toFixed(1).replace('.', ',')}`}<Text style={styles.ifQtd}>{` (${item.rating_total})`}</Text></Text> : null}
                        {avaliado && publico.length > 0 ? '  ' : ''}
                        {publico.length > 0 ? <Text style={styles.ifPublico}>{`Público ${publico.join(' · ')}`}</Text> : null}
                      </Text>
                    )}
                    <Text style={styles.ifLugar} numberOfLines={1}>
                      {[bairro, dist].filter(Boolean).join(' · ')}
                      {aberto ? <Text style={{ color: '#34D399' }}>{[bairro, dist].filter(Boolean).length ? ' · Aberto' : 'Aberto'}</Text> : null}
                    </Text>
                    {pago && (!!ex.cupom || !!ex.agenda) && (
                      <View style={styles.ifChips}>
                        {!!ex.cupom && <View style={[styles.ifChip, styles.ifChipCupom]}><Feather name="tag" size={12} color="#FF8AC4" /><Text style={[styles.ifChipTxt, { color: '#FF8AC4' }]} numberOfLines={2}>{ex.cupom.replace(/^Cupom:\s*/i, '').replace(/\.\s*$/, '')}</Text></View>}
                        {!!ex.agenda && <View style={[styles.ifChip, styles.ifChipAgenda]}><Feather name="music" size={12} color="#C4B5FD" /><Text style={[styles.ifChipTxt, { color: '#C4B5FD' }]} numberOfLines={2}>{ex.agenda}</Text></View>}
                      </View>
                    )}
                  </View>
                  <View style={styles.ifAcoes}>
                    {!!whats && (
                      <TouchableOpacity
                        style={styles.ifWhats}
                        onPress={() => void abrirWhatsLocal(whats, nomeNaLista(nomeExibir))}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        accessibilityRole="button"
                        accessibilityLabel={`Falar com ${nomeNaLista(nomeExibir)} no WhatsApp`}
                      >
                        <Ionicons name="logo-whatsapp" size={17} color="#25D366" />
                      </TouchableOpacity>
                    )}
                    {coracao}
                  </View>
                </TouchableOpacity>
              );
            }}

          />
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F0A1A' }, // 02/12/2026: mesmo fundo da Home
  // 02/12/2026 — linha no modelo iFood
  ifLinha: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12, marginBottom: 10, backgroundColor: '#1C1530', borderRadius: 18 },
  ifSeparador: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#2E2545' },
  ifLogoCaixa: { width: 48, height: 48, flexShrink: 0 }, // 03/12/2026: bolinha menor (era 58)
  ifLogo: { width: 48, height: 48, borderRadius: 24, overflow: 'hidden', backgroundColor: '#2E2545', borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)', alignItems: 'center', justifyContent: 'center' },
  ifIniciais: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  ifSelo: { position: 'absolute', right: -4, bottom: -4 },
  ifNomeLinha: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ifNome: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '700', flexShrink: 1 },
  ifNumero: { color: '#F5C451', fontSize: 11, fontWeight: '800' },
  ifDestaque: { borderWidth: 1, borderColor: '#4A3F66', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 },
  ifDestaqueTxt: { color: '#B8B0C8', fontSize: 10.5, fontWeight: '600' },
  ifInfo: { marginTop: 3, fontSize: 13 },
  ifNota: { color: '#FFFFFF', fontWeight: '700' },
  ifQtd: { color: '#8E86A0', fontWeight: '400' },
  ifPublico: { color: 'rgba(245,196,81,0.82)', fontWeight: '500' },
  ifEsp: { color: '#D9D3E6', fontSize: 13, marginTop: 3 },
  ifAcoes: { alignItems: 'center', gap: 10 },
  ifWhats: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(37,211,102,0.14)', alignItems: 'center', justifyContent: 'center' },
  ifLugar: { color: '#B8B0C8', fontSize: 13, marginTop: 3 },
  ifChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  ifChip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 28, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, alignSelf: 'flex-start', maxWidth: '100%' }, // 03/12: texto do cupom inteiro (até 2 linhas)
  ifChipCupom: { backgroundColor: 'rgba(255,79,163,0.14)' },
  ifChipAgenda: { backgroundColor: 'rgba(168,85,247,0.14)' },
  ifChipTxt: { fontSize: 12, fontWeight: '700', flexShrink: 1 },
  // dez/2026 (B4) — lista em 3 níveis
  nvGrande: { backgroundColor: '#1C1530', borderRadius: 18, overflow: 'hidden', marginBottom: 10, borderWidth: 1, borderColor: '#3B2F58' },
  nvGrandeFoto: { height: 130, backgroundColor: '#3B1C6B', alignItems: 'center', justifyContent: 'center' },
  nvSelo: { position: 'absolute', right: 10, bottom: 10 },
  nvGrandeCorpo: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 12 },
  nvMedio: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#1C1530', borderRadius: 18, padding: 12, marginBottom: 10 },
  nvMedioFoto: { width: 72, height: 72, borderRadius: 14, backgroundColor: '#2E2545', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  nvNome: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  nvNumero: { color: '#F5C451', fontSize: 11, fontWeight: '800' },
  nvLugar: { color: '#B8B0C8', fontSize: 13, marginTop: 2 },
  nvAgenda: { color: '#FF8AC4', fontSize: 13, fontWeight: '600', marginTop: 4 },
  nvCupom: { height: 26, paddingHorizontal: 10, borderRadius: 13, backgroundColor: 'rgba(245,158,11,0.18)', justifyContent: 'center', maxWidth: 150 },
  nvCupomTxt: { color: '#F7B955', fontSize: 12, fontWeight: '700' },
  nvLinha: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#1C1530', paddingHorizontal: 14, paddingVertical: 10, minHeight: 56 },
  nvLinhaPrimeira: { borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  nvLinhaUltima: { borderBottomLeftRadius: 18, borderBottomRightRadius: 18, marginBottom: 10 },
  nvLinhaSeparador: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#2E2545' },
  nvLinhaNome: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  nvLinhaLugar: { color: '#B8B0C8', fontSize: 12, marginTop: 2 },
  safeArea: { flex: 1 },

  headerBlock: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  backBtn: { width: 36, height: 36, borderRadius: 12, backgroundColor: COLORS.card, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: COLORS.border },
  headerLogo: { width: 140, height: 34 },
  categoryTitleText: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary },

  // Mesma pílula da busca da Home: 46 de altura, borda totalmente arredondada, fundo #232230.
  topoBusca: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 6, marginBottom: 10 },
  topoVoltar: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#1C1B26', alignItems: 'center', justifyContent: 'center' },
  topoCampo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, height: 44, borderRadius: 22, paddingHorizontal: 16, backgroundColor: '#1C1B26' },
  catPilulasFaixa: { flexGrow: 0, marginBottom: 6 },
  catPilulas: { paddingHorizontal: 16, gap: 8 },
  catPilula: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 14, borderRadius: 19, backgroundColor: '#1C1B26' },
  catPilulaAtiva: { backgroundColor: '#E1306C' },
  catPilulaTxt: { fontSize: 14, fontWeight: '600', color: COLORS.textPrimary },
  searchContainer: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, marginBottom: 10, paddingHorizontal: 18, height: 46, borderRadius: 23, backgroundColor: '#232230' },
  searchInput: { flex: 1, color: COLORS.textPrimary, fontSize: 14, fontWeight: '600', letterSpacing: 0 },

  filterSection: { marginBottom: 10 },
  chipsContainer: { paddingHorizontal: 16, gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 18, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border },
  chipActive: { backgroundColor: COLORS.pink, borderColor: COLORS.pink },
  chipEmAltaInactive: { borderColor: 'rgba(255, 213, 79, 0.4)', backgroundColor: 'rgba(255, 213, 79, 0.08)' },
  chipText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  chipTextActive: { color: '#FFF', fontWeight: '700' },

  distanceSection: { paddingHorizontal: 16, marginBottom: 12 },
  distanceLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 6 },
  distanceSectionTitle: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  distanceRow: { flexDirection: 'row', gap: 8 },
  distChip: { flex: 1, paddingVertical: 6, borderRadius: 10, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center' },
  distChipActive: { backgroundColor: COLORS.purple, borderColor: COLORS.purple },
  distChipText: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },
  distChipTextActive: { color: '#FFF', fontWeight: '700' },

  listContent: { paddingHorizontal: 16, paddingBottom: 32, gap: 10 },
  avisoFund: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, backgroundColor: '#1C1530', borderRadius: 18, padding: 14 },
  vazioCidade: { marginTop: 8, backgroundColor: '#1C1530', borderRadius: 18, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4 },
  vazioCab: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.10)' },
  vazioIcone: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#F5C451', alignItems: 'center', justifyContent: 'center' },
  vazioTitulo: { fontSize: 15, lineHeight: 19, fontWeight: '800', color: COLORS.textPrimary },
  vazioSub: { fontSize: 12.5, lineHeight: 17, color: COLORS.textSecondary, marginTop: 2 },
  vazioLinha: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.08)' },
  vazioLinhaIcone: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  vazioLinhaTitulo: { fontSize: 14.5, fontWeight: '700', color: COLORS.textPrimary },
  vazioLinhaSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 1 },
  emptyContainer: { alignItems: 'center', gap: 8, paddingTop: 60, paddingHorizontal: 30 },
  emptyTitle: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary, marginTop: 6 },
  emptySub: { fontSize: 12, color: COLORS.textSecondary, textAlign: 'center' },

  placeCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, gap: 12 },
  placeCardPremium: { borderColor: 'rgba(255, 213, 79, 0.45)' },
  // Fundador: a borda de arco-íris (BordaArcoIris) envolve o cartão; aqui some a borda comum e o raio acompanha.
  placeCardFundador: { borderWidth: 0, borderRadius: 16 },
  contagemRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 12, marginBottom: 12 }, // 14/12: menos vazio abaixo dos filtros
  contagemTxt: { ...TITULO_SECAO },
  contagemQtd: { fontSize: 12, color: COLORS.textMuted, fontWeight: '600' },
  placeThumb: { width: 56, height: 56, borderRadius: 14, backgroundColor: '#1A1926', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  placeThumbImg: { width: 56, height: 56 },
  placeHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  placeName: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  vipBadge: { backgroundColor: 'rgba(225, 48, 108, 0.15)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  vipBadgeText: { fontSize: 8, fontWeight: '800', color: COLORS.pink },
  favBtn: { padding: 2 },
  placeSubcat: { fontSize: 12, color: COLORS.textSecondary },
  placeAddress: { fontSize: 12, color: COLORS.textMuted },
  placeFooterRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 1 },
  placeDistance: { fontSize: 11, fontWeight: '700', color: COLORS.safeSpace },
  ratingBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingText: { fontSize: 11, fontWeight: '700', color: COLORS.textPrimary },
});

function normCidade(c?: string | null): string {
  return (c || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
}

// 12/12/2026 — WhatsApp pelo helper único (wa.me)
async function abrirWhatsParceiros(texto: string) {
  await abrirWhatsApp(WHATSAPP_DICAS, texto);
}

// 02/12/2026 — WhatsApp direto da lista (telefone do cadastro). Número sem DDI ganha o 55.
function numeroWhats(tel?: string | null): string {
  let d = (tel || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  return d.length >= 12 ? d : '';
}
async function abrirWhatsLocal(numero: string, nome: string) {
  await abrirWhatsApp(numero, `Olá, ${nome}! Encontrei vocês no app Dicas LGBT+ e gostaria de mais informações.`);
}
