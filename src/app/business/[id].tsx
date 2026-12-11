// dez/2026 (B1) — página da casa reorganizada (desenho "Página da casa" do app do público), mesmas funções:
//   capa + logo + selos · "vale ir agora?" · Seus benefícios aqui (cupom, brinde da marca, fidelidade, Lista VIP)
//   · Esta semana aqui · cardápio e contato · fotos · sobre · hospedagem · Quem foi diz · avaliações · horários
//   · botão fixo "Estou aqui" (termômetro + check-in + brinde de uma vez) com Como chegar e WhatsApp/Reserva.
// Enquete da casa e avaliação do selo saíram daqui: seguem na Home (EnquetePendente / AvaliacaoSegurancaPendente)
// até o cartão "Depois da visita" (B8). Versão anterior: _to_delete/antes-dez-2026/src__app__business__[id].tsx
import BotaoPrincipal from '../../components/publico/BotaoPrincipal';
import { useDenunciar } from '../../components/FolhaDenuncia';
import FotoRedonda from '../../components/publico/FotoRedonda';
import { Feather, Ionicons } from '@expo/vector-icons';
import SeloMarca from '../../components/SeloMarca';
import FotoDaGalera from '../../components/FotoDaGalera';
import AcolhimentoDaCasa from '../../components/AcolhimentoDaCasa';
import EscolhaBrinde from '../../components/EscolhaBrinde';
import { AcaoVitrine, buscarMarcasAtivas, corDaMarca, marcaDoItem, textoRestam, useMarcasAtivas } from '../../lib/marcas';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { registrarUltimaCasa } from '../../lib/ultimasCasas';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '../../lib/authContext';
import { registrarCliqueInstagram, registrarCliqueRota, registrarCliqueWhatsapp, registrarFavoritou, registrarVisualizacaoPerfil } from '../../lib/analytics';
import { supabase } from '../../lib/supabase';
import { CLASSIFICACOES_LGBT } from '../../lib/classificacaoLgbt';
import HospedagemDetalhes from '../../components/HospedagemDetalhes';
import { ComSeloFundador } from '../../components/SeloFundador';
import { useRastrearTela } from '../../lib/usoTelas';
import { dentroDaJanela, textoJanela } from '../../lib/janelaCupom';
import OQueRolaAqui from '../../components/OQueRolaAqui';
import { nomeBonito, enderecoBonito } from '../../lib/nomeBonito';
import BotaoCardapio from '../../components/BotaoCardapio';
import { PUBLICOS } from '../../lib/filtrosLocais';
import { ROTULO, Selo, seloDaCasa, termometro, textoPessoas } from '../../lib/seguranca';
import { BotaoFixoRodape, BotaoQuadrado, ALTURA_BOTAO_FIXO } from '../../components/publico/BotaoFixoRodape';
import { GrupoLista } from '../../components/publico/GrupoLista';
import { LinhaLista } from '../../components/publico/LinhaLista';
import { TituloSecao } from '../../components/publico/TituloSecao';
import { SUBCATEGORIAS, subcategoriaFixa } from '../../lib/subcategorias';
import { COR, MARGEM, RAIO } from '../../components/publico/tema';
import EnqueteDaCasa from '../../components/EnqueteDaCasa';
import { BOTAO } from '../../components/ui/Botao';

// Precisam bater com o enum public.categoria_tipo real (só 6 valores —
// a taxonomia de 10 categorias desenhada nas Rodadas 1-8 nunca chegou a
// ser migrada pro banco real, ver `investigacao-tecnica-app.md`/Rodada 12).
const CATEGORIA_LABEL: Record<string, string> = {
  lugares: 'Bares',
  gastronomia: 'Gastronomia',
  cultura: 'Cultura & Lazer',
  eventos: 'Festas & Eventos',
  turismo: 'Turismo',
  servicos: 'Serviços Inclusivos',
};

// Rodada 123 — "aberto agora" a partir do horário_funcionamento do local.
// Aceita virada de noite (ex.: abre 22:00, fecha 04:00) e olha também o
// expediente de ontem que ainda esteja em andamento depois da meia-noite.
const CHAVES_POR_DIA_JS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];

function minutosDe(hhmm?: string | null): number | null {
  if (!hhmm) return null;
  const m = /^(\d{1,2}):?(\d{2})?/.exec(hhmm.trim());
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2] || 0);
}

function statusAgora(horario: any): { aberto: boolean; texto: string } | null {
  if (!horario) return null;
  const agora = new Date();
  const hoje = CHAVES_POR_DIA_JS[agora.getDay()];
  const ontem = CHAVES_POR_DIA_JS[(agora.getDay() + 6) % 7];
  const min = agora.getHours() * 60 + agora.getMinutes();
  const h = horario[hoje];
  const o = horario[ontem];

  // expediente de ontem que atravessa a meia-noite e ainda não acabou
  if (o?.aberto) {
    const ab = minutosDe(o.abre);
    const fe = minutosDe(o.fecha);
    if (ab !== null && fe !== null && fe < ab && min < fe) {
      return { aberto: true, texto: `Aberto agora • fecha às ${o.fecha}` };
    }
  }
  if (h?.aberto) {
    const ab = minutosDe(h.abre);
    const fe = minutosDe(h.fecha);
    if (ab === null || fe === null) return { aberto: true, texto: 'Aberto hoje' };
    const noite = fe < ab;
    const dentro = noite ? min >= ab : min >= ab && min < fe;
    if (dentro) return { aberto: true, texto: `Aberto agora • fecha às ${h.fecha}` };
    if (min < ab) return { aberto: false, texto: `Fechado agora • abre às ${h.abre}` };
  }
  return { aberto: false, texto: 'Fechado agora' };
}

// dez/2026 — "2h", "23h30" a partir de "02:00" / "23:30".
function horaCurta(hhmm?: string | null): string {
  const m = minutosDe(hhmm);
  if (m === null) return hhmm || '';
  const h = Math.floor(m / 60) % 24;
  const mi = m % 60;
  return `${h}h${mi ? String(mi).padStart(2, '0') : ''}`;
}
const NOME_DIA: Record<string, string> = { domingo: 'domingo', segunda: 'segunda', terca: 'terça', quarta: 'quarta', quinta: 'quinta', sexta: 'sexta', sabado: 'sábado' };

// dez/2026 — linha "vale ir agora?": "Aberto agora · até 2h" ou "Fechado · abre amanhã às 18h".
function linhaAgora(horario: any): { aberto: boolean; texto: string } | null {
  if (!horario) return null;
  const agora = new Date();
  const d = agora.getDay();
  const min = agora.getHours() * 60 + agora.getMinutes();
  const h = horario[CHAVES_POR_DIA_JS[d]];
  const o = horario[CHAVES_POR_DIA_JS[(d + 6) % 7]];
  if (o?.aberto) {
    const ab = minutosDe(o.abre);
    const fe = minutosDe(o.fecha);
    if (ab !== null && fe !== null && fe < ab && min < fe) return { aberto: true, texto: `Aberto agora · até ${horaCurta(o.fecha)}` };
  }
  if (h?.aberto) {
    const ab = minutosDe(h.abre);
    const fe = minutosDe(h.fecha);
    if (ab === null || fe === null) return { aberto: true, texto: 'Aberto hoje' };
    const dentro = fe < ab ? min >= ab : min >= ab && min < fe;
    if (dentro) return { aberto: true, texto: `Aberto agora · até ${horaCurta(h.fecha)}` };
    if (min < ab) return { aberto: false, texto: `Fechado · abre às ${horaCurta(h.abre)}` };
  }
  for (let i = 1; i <= 7; i++) {
    const k = CHAVES_POR_DIA_JS[(d + i) % 7];
    const x = horario[k];
    if (x?.aberto && x.abre) return { aberto: false, texto: `Fechado · abre ${i === 1 ? 'amanhã' : NOME_DIA[k]} às ${horaCurta(x.abre)}` };
  }
  return { aberto: false, texto: 'Fechado agora' };
}

// Distância em linha reta (só com a localização que o celular já tem; nunca pede permissão ao abrir a página).
function distanciaKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = (x: number) => (x * Math.PI) / 180;
  const dLat = r(b.lat - a.lat);
  const dLng = r(b.lng - a.lng);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}
const textoDistancia = (km: number) => (km < 1 ? `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m` : `${km.toFixed(1).replace('.', ',')} km`);
const textoMetros = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${m} m`);
// "-20%", "GRÁTIS" ou nada (usa o ícone) a partir do título do cupom.
function siglaDoCupom(titulo: string): string | undefined {
  const pct = /(\d{1,3})\s*%/.exec(titulo);
  if (pct) return `-${pct[1]}%`;
  if (/gr[áa]tis|cortesia/i.test(titulo)) return 'GRÁTIS';
  return undefined;
}
type Sinal = 'lotacao' | 'fila' | 'clima';
const GRUPOS_SINAIS: { k: Sinal; tit: string }[] = [{ k: 'lotacao', tit: 'Movimento' }, { k: 'fila', tit: 'Fila na porta' }, { k: 'clima', tit: 'Clima' }];

// Mesmas chaves/ordem do portal (src/lib/horarios.ts) — nunca renomear
// sem migrar os dados já salvos em locais.horario_funcionamento.
const DIAS_SEMANA: { chave: string; label: string }[] = [
  { chave: 'segunda', label: 'Segunda' },
  { chave: 'terca', label: 'Terça' },
  { chave: 'quarta', label: 'Quarta' },
  { chave: 'quinta', label: 'Quinta' },
  { chave: 'sexta', label: 'Sexta' },
  { chave: 'sabado', label: 'Sábado' },
  { chave: 'domingo', label: 'Domingo' },
];

// Rodada 38 — a Andrea decidiu inverter a lógica antiga: agora QUALQUER
// plano pode preencher tags de experiência, galeria e vídeo no portal
// (dashboard/perfil), pra chegar com o cadastro completo desde o início.
// O que continua exclusivo de quem paga é aparecer AQUI pro usuário
// final — só locais Premium/Fundador com plano_comercial_status='ativo'
// mostram esses 3 campos; espelha `publicaRecursosNoApp` do portal
// (dashboard/perfil/page.tsx). Horário de funcionamento e as fotos
// básicas (foto_capa_url) continuam sempre visíveis pra todo mundo —
// nunca foram parte do que os planos pagos vendem.
// Rodada 148 — Gratuito: só festa com Lista VIP. Check-in e cartão fidelidade só em plano pago (migração 120).
function temPlanoPago(local: Pick<LocalRow, 'plano_comercial' | 'plano_comercial_status'>): boolean {
  if (local.plano_comercial_status && local.plano_comercial_status !== 'ativo') return false;
  return ['intermediario', 'premium', 'fundador'].includes(local.plano_comercial);
}
function publicaRecursosPremium(local: Pick<LocalRow, 'plano_comercial' | 'plano_comercial_status'>): boolean {
  if (local.plano_comercial_status !== 'ativo') return false;
  return local.plano_comercial === 'premium' || local.plano_comercial === 'fundador';
}

interface LocalRow {
  id: string;
  nome: string;
  categoria: string;
  subcategoria: string | null;
  descricao: string | null;
  endereco: string | null;
  bairro: string | null;
  cidade: string;
  lat: number | null;
  lng: number | null;
  instagram: string | null;
  foto_capa_url: string | null;
  logo_url: string | null;
  safe_space: boolean;
  plano_destaque: 'basico' | 'destaque' | 'vip';
  rating_media: number;
  rating_total: number;
  horario_funcionamento: Record<string, { aberto: boolean; abre?: string; fecha?: string; musica_ao_vivo?: string }> | null;
  galeria_fotos: string[] | null;
  video_url: string | null;
  programacao_texto: string | null;
  programacao_imagem_url: string | null;
  tags: string[] | null;
  plano_comercial: string;
  plano_comercial_status: string;
  classificacao_lgbt: string | null;
  publico_tags?: string[] | null;
  contato_telefone?: string | null;
}

// Rodada 126 — a programação da semana dos bares NÃO aparece mais no perfil:
// ela vive só na aba Eventos > "Essa semana" (public.agenda_semanal, migration 073).

interface LocalBadge {
  id: string;
  rotulo: string;
  cor_tag: 'dourado' | 'verde' | 'rosa';
}

interface Avaliacao {
  id: string;
  nota: number;
  comentario: string | null;
  created_at: string;
  user_id: string | null;
  perfis_publicos: { display_name: string; avatar_url: string | null } | null;
}

// Rodada 59 (parte 8) — bug real reportado pela Andrea: ativou um cupom
// "entrada gratis" pro Vezpa Bar no portal (tabela cupons já tinha o
// registro certinho) e ele nunca apareceu em lugar nenhum do app. Causa:
// o fluxo de resgate (check-in no local -> código de 5 min -> a casa
// valida no portal) foi desenhado no banco na migration 010, mas nunca
// foi construído em NENHUMA tela — nem aqui, nem no portal. Esta seção
// cobre o lado do app: mostrar o cupom ativo e deixar o usuário fazer o
// check-in que gera o código.
interface CupomLocal {
  id: string;
  titulo: string;
  descricao: string | null;
  // Migration 078: dias (0=dom..6=sáb) e horário em que o cupom vale; null = sempre.
  dias_semana?: number[] | null;
  hora_inicio?: string | null;
  hora_fim?: string | null;
}

// Rodada 127 — cartão fidelidade da casa (migration 074): "a cada N visitas no mês, ganhe X".
interface ProgressoFidelidade {
  programa_id: string;
  nome: string | null;
  descricao: string | null;
  visitas_necessarias: number;
  recompensa: string;
  janela: 'mes' | 'sempre';
  visitas: number;
  ja_ganhou: boolean;
  // Migration 081: visitas sem teto e nível VIP opcional da casa.
  visitas_periodo?: number;
  visitas_total?: number;
  visitas_vip?: number | null;
  beneficio_vip?: string | null;
}

interface CheckinAtivo {
  id: string;
  codigo: string;
  expira_em: string;
  cupom_id: string | null;
  // Migration 079: confirmado pela localização (gps), pela casa (codigo) ou no fim da noite (automatico).
  validado_em?: string | null;
  metodo_validacao?: string | null;
  created_at?: string | null;
}

const semPontoFinal = (t: string) => t.replace(/^cupom:\s*/i, '').replace(/\.\s*$/, '');

export default function BusinessDetailScreen() {
  useRastrearTela('perfil_local', { localParam: 'id' });
  const router = useRouter();
  // ?cupom=<id>: veio da faixa de Ofertas da categoria → abre a lista de cupons e destaca esse cupom.
  const { id, cupom: cupomAlvo } = useLocalSearchParams<{ id: string; cupom?: string }>();
  const { user, session } = useAuth();

  const [loading, setLoading] = useState(true);
  const [local, setLocal] = useState<LocalRow | null>(null);
  // Rodada 146 — reserva (migração 102): só aparece para casa com plano pago (o RLS já filtra).
  const [reserva, setReserva] = useState<{ modo: string; whatsapp: string | null; chamada: string | null } | null>(null);
  const [badges, setBadges] = useState<LocalBadge[]>([]);
  const [avaliacoes, setAvaliacoes] = useState<Avaliacao[]>([]);
  const [minhaAvaliacao, setMinhaAvaliacao] = useState<Avaliacao | null>(null);
  const [isFavorito, setIsFavorito] = useState(false);
  const [favoritoLoading, setFavoritoLoading] = useState(false);

  const [showReviewModal, setShowReviewModal] = useState(false);
  const [notaEscolhida, setNotaEscolhida] = useState(5);
  const [comentario, setComentario] = useState('');
  const [enviandoReview, setEnviandoReview] = useState(false);

  const [cupons, setCupons] = useState<CupomLocal[]>([]);
  const [meuCheckin, setMeuCheckin] = useState<CheckinAtivo | null>(null);
  const [fazendoCheckin, setFazendoCheckin] = useState(false);
  // Rodada 146 — cupons e cartão começam resumidos (só o que vale agora); abre ao tocar.
  const [verTodosCupons, setVerTodosCupons] = useState(!!cupomAlvo);
  const [fidAberto, setFidAberto] = useState(false);
  const [fidelidade, setFidelidade] = useState<ProgressoFidelidade[]>([]);

  const carregarDados = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const agora = new Date().toISOString();
      const [localRes, badgesRes, avaliacoesRes, cuponsRes] = await Promise.all([
        supabase
          .from('locais')
          .select(
            'id, nome, categoria, subcategoria, descricao, endereco, bairro, cidade, lat, lng, instagram, foto_capa_url, logo_url, safe_space, plano_destaque, rating_media, rating_total, horario_funcionamento, galeria_fotos, video_url, programacao_texto, programacao_imagem_url, tags, plano_comercial, plano_comercial_status, classificacao_lgbt, publico_tags, contato_telefone'
          )
          .eq('id', id)
          .single(),
        supabase
          .from('local_badges')
          .select('id, rotulo, cor_tag')
          .eq('local_id', id)
          .eq('ativo', true),
        supabase
          .from('avaliacoes')
          // 18/11: perfis_publicos é uma view sem chave para o PostgREST juntar (dava 400 e as avaliações sumiam);
          // busca as avaliações e depois os nomes à parte.
          .select('id, nota, comentario, created_at, user_id')
          .eq('local_id', id)
          .order('created_at', { ascending: false })
          .limit(5),
        // Rodada 59 (parte 8) — cupons ativos deste local (ver interface
        // CupomLocal acima). valido_de/valido_ate são opcionais — só
        // filtra quando preenchidos.
        supabase
          .from('cupons')
          .select('id, titulo, descricao, valido_de, valido_ate, dias_semana, hora_inicio, hora_fim')
          .eq('local_id', id)
          .eq('ativo', true)
          .or(`valido_de.is.null,valido_de.lte.${agora}`)
          .or(`valido_ate.is.null,valido_ate.gte.${agora}`),
      ]);

      if (localRes.error) throw localRes.error;
      setLocal(localRes.data as unknown as LocalRow);
      // ANALYTICS: 1 visualização por local/dispositivo/dia (dedupe em
      // registrarVisualizacaoPerfil) — alimenta o dashboard do parceiro.
      registrarVisualizacaoPerfil((localRes.data as unknown as LocalRow).id);
      supabase
        .from('reserva_config')
        .select('modo, whatsapp, chamada')
        .eq('local_id', (localRes.data as unknown as LocalRow).id)
        .maybeSingle()
        .then(({ data }) => setReserva((data as { modo: string; whatsapp: string | null; chamada: string | null } | null) ?? null));
      setBadges((badgesRes.data as any) || []);
      {
        const avs = ((avaliacoesRes.data as any[]) || []).map((a) => ({ ...a, perfis_publicos: null }));
        setAvaliacoes(avs);
        const ids = Array.from(new Set(avs.map((a) => a.user_id).filter(Boolean)));
        if (ids.length) {
          void (supabase.from('perfis_publicos') as any).select('id, display_name, avatar_url').in('id', ids).then(({ data }: any) => {
            const mapa = new Map(((data as any[]) || []).map((p) => [p.id, { display_name: p.display_name, avatar_url: p.avatar_url }]));
            setAvaliacoes((atual) => atual.map((a) => ({ ...a, perfis_publicos: mapa.get(a.user_id) || null })));
          }, () => {});
        }
      }
      setCupons((cuponsRes.data as any) || []);
      // Fim de noite (migration 079): check-ins que a casa não confirmou entram sozinhos às 6h. Falha silenciosa.
      if (user?.id) {
        try { await supabase.rpc('confirmar_checkins_pendentes'); } catch {}
      }
      // Cartão fidelidade (só vem se a casa ligou "mostrar no app"). Sem a migration 074, segue sem o cartão.
      const fidRes = await supabase.rpc('progresso_fidelidade_local', { p_local_id: id });
      setFidelidade(fidRes.error ? [] : ((fidRes.data as any) || []));

      if (user?.id) {
        const [favRes, minhaRes, checkinRes] = await Promise.all([
          supabase
            .from('favoritos_locais')
            .select('local_id')
            .eq('local_id', id)
            .eq('user_id', user.id)
            .maybeSingle(),
          supabase
            .from('avaliacoes')
            .select('id, nota, comentario, created_at, user_id')
            .eq('local_id', id)
            .eq('user_id', user.id)
            .maybeSingle(),
          // Rodada 59 (parte 8) — check-in pendente do usuário pra este
          // local (ainda não validado nem cancelado), pra mostrar o
          // código de novo se ele saiu da tela e voltou antes de usar.
          supabase
            .from('checkins')
            .select('id, codigo, expira_em, cupom_id, validado_em, metodo_validacao, created_at')
            .eq('local_id', id)
            .eq('user_id', user.id)
            .gte('created_at', new Date(Date.now() - 12 * 3600 * 1000).toISOString())
            .is('cancelado_em', null)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle(),
        ]);
        setIsFavorito(!!favRes.data);
        setMinhaAvaliacao((minhaRes.data as any) || null);
        setMeuCheckin((checkinRes.data as any) || null);
      } else {
        setIsFavorito(false);
        setMinhaAvaliacao(null);
        setMeuCheckin(null);
      }
    } catch (err) {
      console.error('Erro ao carregar local:', err);
      setLocal(null);
    } finally {
      setLoading(false);
    }
  }, [id, user?.id]);

  useEffect(() => {
    carregarDados();
  }, [carregarDados]);
  // 02/12/2026 — guarda a casa nas "Últimas casas" da Home (só no aparelho).
  useEffect(() => {
    if (id) void registrarUltimaCasa(String(id));
  }, [id]);

  const exigirLogin = (mensagem: string) => {
    Alert.alert('Acesso Restrito', mensagem, [
      { text: 'Agora não', style: 'cancel' },
      { text: 'Entrar / Criar Conta', onPress: () => router.push('/(tabs)/profile') },
    ]);
  };

  // Rodada 59 (parte 8) — gera o check-in (código de 5 min, criado pelo
  // trigger enforce_checkin_seguro_insert no banco) pra resgatar o cupom.
  // A casa confirma esse código no portal (validar_checkin) — só isso
  // libera o cupom de verdade em cupons_resgatados.
  // Posição atual do celular (só quando a pessoa permite). null = sem permissão ou sem sinal.
  const obterPosicao = async (): Promise<{ lat: number; lng: number } | null> => {
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') return null;
      const pos = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 12000)),
      ]);
      if (!pos) return null;
      return { lat: pos.coords.latitude, lng: pos.coords.longitude };
    } catch {
      return null;
    }
  };

  const handleFazerCheckin = async (cupomId: string | null, forcarCodigo = false) => {
    if (!user) {
      exigirLogin('Crie sua conta ou entre para fazer check-in neste local.');
      return;
    }
    setFazendoCheckin(true);
    try {
      // Migration 079: com a localização do celular perto do local, o check-in já nasce confirmado
      // (sem a casa precisar digitar nada). Sem localização, cai no código que a casa confirma.
      const posicao = forcarCodigo ? null : await obterPosicao();
      if (!forcarCodigo && !posicao) {
        Alert.alert(
          'Check-in',
          'Não conseguimos pegar a sua localização. Ative a localização do app nos ajustes do celular, ou faça o check-in com um código que a casa confirma.',
          [
            { text: 'Agora não', style: 'cancel' },
            { text: 'Usar código', onPress: () => handleFazerCheckin(cupomId, true) },
          ]
        );
        return;
      }
      const { data, error } = await supabase
        .from('checkins')
        .insert({ local_id: id, cupom_id: cupomId, ...(posicao ? { lat: posicao.lat, lng: posicao.lng } : {}) })
        .select('id, codigo, expira_em, cupom_id, validado_em, metodo_validacao, created_at')
        .single();

      if (error) throw error;
      setMeuCheckin(data as unknown as CheckinAtivo);
      carregarDados(); // atualiza cupom e cartão fidelidade na hora
    } catch (err: any) {
      const texto = err?.message || '';
      if (texto.includes('Chegue mais perto')) {
        Alert.alert('Check-in', texto, [
          { text: 'Ok', style: 'cancel' },
          { text: 'Usar código da casa', onPress: () => handleFazerCheckin(cupomId, true) },
        ]);
        return;
      }
      const mensagem = texto.includes('últimas 12 horas')
        ? 'Você já fez check-in nesse local nas últimas 12 horas — tente de novo mais tarde.'
        : texto || 'Não foi possível fazer o check-in. Tente novamente.';
      Alert.alert('Check-in', mensagem);
    } finally {
      setFazendoCheckin(false);
    }
  };

  // Migration 081: o cliente já fez o check-in (que conta a visita da fidelidade) e escolhe o cupom depois.
  // Rodada 148 — escolha do brinde (migração 125): se o cupom é de uma ação de marca com opções (ex.: sabores),
  // a pessoa escolhe antes de usar. A escolha fica na tela para o atendente e vai somada para a marca.
  const marcasAtivas = useMarcasAtivas();
  const [escolha, setEscolha] = useState<{ cupomId: string; acao: AcaoVitrine; seguir: () => void } | null>(null);
  const [brindeEscolhido, setBrindeEscolhido] = useState<Record<string, string>>({});
  const usarComEscolha = (cupomId: string, seguir: () => void) => {
    const acao = marcaDoItem(marcasAtivas, 'cupom', cupomId);
    if (!user || !acao?.brinde_opcoes?.length || brindeEscolhido[cupomId]) return seguir();
    setEscolha({ cupomId, acao, seguir });
  };

  const handleUsarCupom = async (cupomId: string) => {
    if (!user) {
      exigirLogin('Crie sua conta ou entre para usar o cupom.');
      return;
    }
    setFazendoCheckin(true);
    try {
      const { error } = await supabase.rpc('usar_cupom_no_checkin', { p_cupom_id: cupomId });
      if (error) throw error;
      carregarDados();
    } catch (err: any) {
      Alert.alert('Cupom', err?.message || 'Não foi possível usar o cupom. Tente novamente.');
    } finally {
      setFazendoCheckin(false);
    }
  };

  const handleToggleFavorito = async () => {
    if (!local) return;
    if (!session || !user) {
      exigirLogin('Crie sua conta ou entre no app para salvar locais favoritos.');
      return;
    }

    setFavoritoLoading(true);
    try {
      if (isFavorito) {
        const { error } = await supabase
          .from('favoritos_locais')
          .delete()
          .eq('local_id', local.id)
          .eq('user_id', user.id);
        if (error) throw error;
        setIsFavorito(false);
      } else {
        const { error } = await supabase
          .from('favoritos_locais')
          .insert({ local_id: local.id, user_id: user.id });
        if (error) throw error;
        setIsFavorito(true);
        registrarFavoritou(local.id);
      }
    } catch (err: any) {
      Alert.alert('Erro', err?.message || 'Não foi possível atualizar seus favoritos.');
    } finally {
      setFavoritoLoading(false);
    }
  };

  // App Store 1.2 (conteúdo gerado por usuário): toda avaliação de outra
  // pessoa pode ser denunciada (tabela denuncias, alvo 'avaliacao') e o
  // autor pode ser bloqueado (tabela bloqueios — a RLS
  // avaliacoes_select_visiveis já esconde avaliações de quem está bloqueado).
  // 03/12/2026 — menu ⋯ numa folha do próprio app (FolhaDenuncia), que funciona no iPhone e na web.
  const handleOpcoesAvaliacao = (av: Avaliacao) => {
    if (!session || !user) return den.pedirLogin('Para denunciar ou bloquear, entre ou crie sua conta.');
    if (!av.user_id || av.user_id === user.id) return;
    const autorId = av.user_id;
    const nome = av.perfis_publicos?.display_name || 'esta pessoa';
    den.menu('Opções da avaliação', [
      { rotulo: 'Denunciar avaliação', icone: 'flag', denunciar: { tipo: 'avaliacao', id: av.id, titulo: 'Denunciar avaliação' } },
      {
        rotulo: 'Bloquear pessoa',
        icone: 'slash',
        perigo: true,
        exigeLogin: true,
        acao: async () => {
          const { error } = await supabase
            .from('bloqueios')
            .upsert({ bloqueador_id: user.id, bloqueado_id: autorId }, { onConflict: 'bloqueador_id,bloqueado_id', ignoreDuplicates: true });
          if (error) return { titulo: 'Não deu para bloquear', texto: 'Tente de novo em alguns instantes.' };
          setAvaliacoes((prev) => prev.filter((x) => x.user_id !== autorId));
          return { titulo: 'Pessoa bloqueada', texto: `Você não verá mais o conteúdo de ${nome} no app. Para desbloquear: Conta › Pessoas bloqueadas.` };
        },
      },
    ]);
  };

  const den = useDenunciar();
  const [fotoZoom, setFotoZoom] = useState<string | null>(null);
  const [sobreAberto, setSobreAberto] = useState(false);
  const [horariosAbertos, setHorariosAbertos] = useState(false); // 03/12/2026
  const [todasAvaliacoes, setTodasAvaliacoes] = useState(false); // 03/12/2026

  const handleAbrirReview = () => {
    if (!session || !user) {
      exigirLogin('Crie sua conta ou entre no app para avaliar este local.');
      return;
    }
    setNotaEscolhida(minhaAvaliacao?.nota || 5);
    setComentario(minhaAvaliacao?.comentario || '');
    setShowReviewModal(true);
  };

  // 03/12/2026 — a pessoa pode apagar a própria avaliação (a nota da casa se recalcula sozinha no banco)
  const apagarMinhaAvaliacao = () => {
    if (!minhaAvaliacao) return;
    Alert.alert('Apagar sua avaliação?', 'Ela some da página da casa e a nota é recalculada.', [
      { text: 'Manter', style: 'cancel' },
      { text: 'Apagar', style: 'destructive', onPress: async () => {
        const { error } = await supabase.from('avaliacoes').delete().eq('id', minhaAvaliacao.id);
        if (error) return Alert.alert('Não deu agora', error.message);
        setMinhaAvaliacao(null);
        setShowReviewModal(false);
        carregarDados();
      } },
    ]);
  };
  const handleEnviarReview = async () => {
    if (!local || !user) return;

    setEnviandoReview(true);
    try {
      if (minhaAvaliacao) {
        const { error } = await supabase
          .from('avaliacoes')
          .update({ nota: notaEscolhida, comentario: comentario.trim() || null })
          .eq('id', minhaAvaliacao.id);
        if (error) throw error;
      } else {
        // Bug relatado pela Andrea (teste real como usuária): a avaliação
        // nunca salvava. Causa: este insert nunca mandava user_id, e a
        // policy de RLS "avaliacoes_insert_propria" exige
        // `auth.uid() = user_id` — sem user_id no payload, a comparação
        // é sempre falsa e o Supabase rejeita o insert (RLS violation).
        const { error } = await supabase.from('avaliacoes').insert({
          local_id: local.id,
          user_id: user.id,
          nota: notaEscolhida,
          comentario: comentario.trim() || null,
        });
        if (error) throw error;
      }

      setShowReviewModal(false);
      carregarDados();
    } catch (err: any) {
      Alert.alert('Erro', err?.message || 'Não foi possível salvar sua avaliação.');
    } finally {
      setEnviandoReview(false);
    }
  };

  const handleAbrirInstagram = () => {
    if (!local?.instagram) {
      Alert.alert('Instagram não informado', 'Este local ainda não cadastrou um Instagram.');
      return;
    }
    // ANALYTICS: dispara e não espera — nunca atrasa a abertura do link.
    registrarCliqueInstagram(local.id);
    let handle = local.instagram.trim();
    if (handle.startsWith('http')) {
      Linking.openURL(handle);
      return;
    }
    handle = handle.replace(/^@/, '');
    Linking.openURL(`https://instagram.com/${handle}`);
  };

  const handleAbrirMapa = () => {
    if (local?.lat != null && local?.lng != null) {
      registrarCliqueRota(local.id);
      Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${local.lat},${local.lng}`);
    } else {
      Alert.alert('Localização não disponível', 'Este local ainda não informou coordenadas no mapa.');
    }
  };

  // ---------- dez/2026 (B1): dados extras da página redesenhada ----------
  const insets = useSafeAreaInsets();
  const [selo, setSelo] = useState<Selo | null>(null);
  const [termo, setTermo] = useState<{ pessoas: number; atualizado: string | null } | null>(null);
  const [distancia, setDistancia] = useState<string | null>(null);
  const [fundadorNumero, setFundadorNumero] = useState<number | null>(null);
  const [festaVip, setFestaVip] = useState<{ id: string; titulo: string; data_inicio: string; lista: { id: string; titulo: string; descricao: string | null; vagas_limite: number | null; vagas_ocupadas: number }; meuStatus: string | null } | null>(null);
  const [estouAquiEnviando, setEstouAquiEnviando] = useState(false);
  const [sinaisAberto, setSinaisAberto] = useState(false);
  const [sinais, setSinais] = useState<Partial<Record<Sinal, number>>>({});
  const [enviandoSinais, setEnviandoSinais] = useState(false);
  const ultimaPosicao = useRef<{ lat: number; lng: number } | null>(null);

  const localId = local?.id;
  const localCidade = local?.cidade;
  const localLat = local?.lat;
  const localLng = local?.lng;

  // Selo Lugar seguro / "Quem foi diz" (migração 136), número do fundador (166) e termômetro da noite.
  useEffect(() => {
    if (!localId) return;
    let vivo = true;
    seloDaCasa(localId).then((x) => { if (vivo) setSelo(x); }, () => {});
    // Sem a migração 166 a coluna não existe: a consulta falha e o selo fica "Membro Fundador".
    (supabase.from('locais') as any).select('fundador_numero').eq('id', localId).maybeSingle().then(({ data, error }: any) => {
      if (vivo && !error) setFundadorNumero((data?.fundador_numero as number | null) ?? null);
    }, () => {});
    termometro(localCidade).then((lista) => {
      const c = lista.find((x) => x.id === localId);
      if (vivo) setTermo(c && c.pessoas > 0 ? { pessoas: c.pessoas, atualizado: c.atualizado } : null);
    }, () => {});
    return () => { vivo = false; };
  }, [localId, localCidade]);

  // Distância: só com a localização que o celular já liberou antes (não pede permissão ao abrir a página).
  useEffect(() => {
    if (localLat == null || localLng == null) return;
    let vivo = true;
    (async () => {
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (perm.status !== 'granted') return;
        const p = await Location.getLastKnownPositionAsync();
        if (!p || !vivo) return;
        const km = distanciaKm({ lat: p.coords.latitude, lng: p.coords.longitude }, { lat: localLat, lng: localLng });
        if (km < 200) setDistancia(textoDistancia(km)); // longe (outra cidade): não mostra
      } catch {}
    })();
    return () => { vivo = false; };
  }, [localLat, localLng]);

  // Lista VIP da festa de hoje (festa aprovada da casa que começa de 12h atrás até as 6h de amanhã).
  useEffect(() => {
    if (!localId) return;
    let vivo = true;
    (async () => {
      const agora = new Date();
      const ate = new Date(agora);
      if (agora.getHours() >= 6) ate.setDate(ate.getDate() + 1);
      ate.setHours(6, 0, 0, 0);
      const { data, error } = await (supabase.from('eventos') as any)
        .select('id, titulo, data_inicio, listas_vip(id, titulo, descricao, vagas_limite, vagas_ocupadas, ativa)')
        .eq('local_id', localId).eq('status', 'aprovado')
        .gte('data_inicio', new Date(agora.getTime() - 12 * 3600 * 1000).toISOString())
        .lte('data_inicio', ate.toISOString())
        .order('data_inicio').limit(5);
      if (!vivo || error) return;
      const festa = ((data as any[]) || []).find((e) => (e.listas_vip || []).some((l: any) => l.ativa));
      if (!festa) { setFestaVip(null); return; }
      const lista = festa.listas_vip.find((l: any) => l.ativa);
      let meuStatus: string | null = null;
      if (user?.id) {
        const r = await supabase.from('listas_vip_solicitacoes').select('status').eq('lista_vip_id', lista.id).eq('user_id', user.id).maybeSingle();
        meuStatus = (r.data as { status: string } | null)?.status ?? null;
      }
      if (vivo) setFestaVip({ id: festa.id, titulo: festa.titulo, data_inicio: festa.data_inicio, lista, meuStatus });
    })().catch(() => {});
    return () => { vivo = false; };
  }, [localId, user?.id]);

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={COR.rosa} />
      </View>
    );
  }

  if (!local) {
    return (
      <View style={[styles.container, styles.center, { padding: 30 }]}>
        <Feather name="alert-circle" size={32} color={COR.fraco} />
        <Text style={styles.notFoundText}>
          Não encontramos este local. Ele pode ter sido removido ou ainda está em análise.
        </Text>
        <TouchableOpacity style={styles.backBtnInline} onPress={() => router.back()} accessibilityRole="button">
          <Text style={styles.backBtnInlineText}>Voltar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ---------- regras de quem vê o quê (as mesmas de antes) ----------
  const ehFundador = local.plano_comercial === 'fundador' || badges.some((b) => /fundador/i.test(b.rotulo));
  // Gratuito: só Lista VIP. Check-in, cupom, fidelidade e brinde de marca: planos pagos (migração 120).
  const pago = temPlanoPago(local) || badges.some((b) => /fundador/i.test(b.rotulo));
  const acaoAqui: AcaoVitrine | undefined = marcasAtivas.find((m) =>
    (m.local_ids || []).includes(local.id) || m.cupom_ids.some((cid) => cupons.some((c) => c.id === cid)));
  const marcaComPresenca = !!acaoAqui && ['checkin', 'ambos'].includes(acaoAqui.participacao || 'ambos');
  const fid = pago ? fidelidade[0] : undefined;
  // 03/12/2026 — linha "Horários" no bloco de informações
  const temHorarios = !!local?.horario_funcionamento && DIAS_SEMANA.some((d) => local.horario_funcionamento?.[d.chave]?.aberto);
  const chaveHoje = CHAVES_POR_DIA_JS[new Date().getDay()];
  const textoHorarioHoje = (() => {
    const d = local?.horario_funcionamento?.[chaveHoje];
    if (!d?.aberto) return 'Hoje: fechado';
    return d.abre && d.fecha ? `Hoje: ${d.abre} às ${d.fecha}` : 'Hoje: aberto';
  })();

  // estado do check-in de hoje
  const confirmado = !!meuCheckin?.validado_em;
  const checkinExpirado = meuCheckin && !confirmado ? new Date(meuCheckin.expira_em).getTime() < Date.now() : false;
  const checkinValendo = !!meuCheckin && (confirmado || !checkinExpirado);
  const checkinSemCupom = checkinValendo && !meuCheckin?.cupom_id;
  const cupomDoCheckin = meuCheckin?.cupom_id ? cupons.find((c) => c.id === meuCheckin.cupom_id) : undefined;
  const hora = (iso?: string | null) => (iso ? new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '');
  const nomeCliente = ((user as any)?.user_metadata?.display_name || (user as any)?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Cliente') as string;

  const valeAgora = cupons.filter((c) => dentroDaJanela(c.dias_semana, c.hora_inicio, c.hora_fim));
  const cuponsVisiveis = verTodosCupons ? cupons : valeAgora.slice(0, 1);

  const agora = linhaAgora(local.horario_funcionamento);
  const minutosTermo = termo?.atualizado ? Math.max(1, Math.round((Date.now() - new Date(termo.atualizado).getTime()) / 60000)) : null;
  const textoTermo = termo
    ? `${textoPessoas(termo.pessoas)}${minutosTermo != null ? ` · há ${minutosTermo >= 60 ? `${Math.floor(minutosTermo / 60)}h` : `${minutosTermo} min`}` : ''}`
    : null;
  const tipo = local.subcategoria || CATEGORIA_LABEL[local.categoria] || local.categoria;
  // 02/12/2026: etiqueta curta (o nome da bolinha, ex.: "Botecos e Bares"); o bairro já está no Endereço.
  const defTipo = local.subcategoria ? subcategoriaFixa(SUBCATEGORIAS[local.categoria] || [], local.subcategoria) : null;
  const tipoCurto = (defTipo?.curto || defTipo?.rotulo || tipo || '').replace(/\n/g, ' ');
  const linhaTipo = [tipoCurto, distancia].filter(Boolean).join(' · ');
  const publicoTags = (local.publico_tags || []).map((t) => PUBLICOS.find((p) => p.slug === t)?.rotulo).filter(Boolean) as string[];
  // 02/12/2026: mesma leitura da lista da categoria (antes, 3+ públicos virava "Todos os públicos").
  const textoPublico = (local.publico_tags || []).includes('todos') ? 'Todos os públicos' : publicoTags.length === 0 ? null : `Público ${publicoTags.slice(0, 3).join(' · ')}`;
  const whatsLocal = (() => { let d = (local.contato_telefone || '').replace(/\D/g, ''); if (d.length === 10 || d.length === 11) d = `55${d}`; return d.length >= 12 ? d : ''; })();
  const endereco = [enderecoBonito(local.endereco), nomeBonito(local.bairro)].filter(Boolean).join(' · ');
  const temReserva = !!reserva && (reserva.modo === 'app' || (reserva.modo === 'whatsapp' && !!reserva.whatsapp));
  const STATUS_VIP: Record<string, string> = { solicitada: 'Pedido enviado', aprovada: 'Você está na lista', check_in: 'Você entrou', rejeitada: 'Pedido não aprovado' };

  const abrirReserva = () => {
    if (!reserva) return;
    if (reserva.modo === 'app') return router.push(`/reserva/${local.id}` as any);
    const texto = encodeURIComponent('Olá! Vi vocês no Dicas LGBT+ e queria fazer uma reserva.');
    registrarCliqueWhatsapp(local.id);
    void Linking.openURL(`https://api.whatsapp.com/send?phone=${reserva.whatsapp}&text=${texto}`);
  };

  // ---------- "Estou aqui": termômetro + check-in + brinde da marca, com uma localização só ----------
  // Mesmas regras de antes: termômetro até 300 m (estou_aqui_agora), check-in pela trava do banco
  // ("Chegue mais perto"; sem localização, código que a casa confirma), brinde por registrar_presenca_marca.
  const handleEstouAqui = async () => {
    if (!user) return exigirLogin('Crie sua conta ou entre para dizer que está aqui.');
    setEstouAquiEnviando(true);
    try {
      const pos = await obterPosicao();
      if (!pos) {
        Alert.alert(
          'Check-in',
          `Não conseguimos pegar a sua localização. Ative a localização do app nos ajustes do celular${pago ? ', ou faça o check-in com um código que a casa confirma.' : '.'}`,
          [{ text: 'Agora não', style: 'cancel' }, ...(pago ? [{ text: 'Usar código da casa', onPress: () => void handleFazerCheckin(null, true) }] : [])],
        );
        return;
      }
      ultimaPosicao.current = pos;
      const t = await supabase.rpc('estou_aqui_agora', { p_local: local.id, p_lat: pos.lat, p_lng: pos.lng, p_lotacao: null, p_fila: null, p_clima: null });
      if (t.error) throw t.error;
      const rt = t.data as { status: 'ok' } | { status: 'longe'; metros: number };
      if (rt.status === 'longe') {
        Alert.alert('Você parece longe', `Sua localização está a uns ${textoMetros(rt.metros)} do ${local.nome}. Tente de novo quando estiver lá.`);
        return;
      }
      const feitos: string[] = ['Você está no termômetro da casa.'];
      let escolherBrinde = false;

      if (pago && !checkinValendo) {
        const { data, error } = await supabase
          .from('checkins')
          .insert({ local_id: local.id, cupom_id: null, lat: pos.lat, lng: pos.lng })
          .select('id, codigo, expira_em, cupom_id, validado_em, metodo_validacao, created_at')
          .single();
        if (error) {
          const m = error.message || '';
          if (m.includes('Chegue mais perto')) feitos.push('Check-in: chegue mais perto da entrada para contar a visita.');
          else if (!m.includes('últimas 12 horas')) feitos.push(`Check-in: ${m}`);
        } else {
          const c = data as unknown as CheckinAtivo;
          setMeuCheckin(c);
          feitos.push(c.validado_em ? 'Visita contada no cartão.' : `Check-in feito: mostre o código ${c.codigo} no caixa.`);
        }
      } else if (pago) {
        feitos.push('Seu check-in de hoje já conta a visita.');
      }

      if (pago && acaoAqui && marcaComPresenca && !(acaoAqui.restam != null && acaoAqui.restam <= 0)) {
        const { data, error } = await supabase.rpc('registrar_presenca_marca', {
          p_acao: acaoAqui.id, p_local: local.id, p_lat: pos.lat, p_lng: pos.lng, p_opcao: null,
        });
        const r = (data || {}) as { status?: string; numero?: number };
        if (!error) {
          if (r.status === 'ok') feitos.push(`Brinde da ${acaoAqui.marca} garantido${r.numero ? ` (vale nº ${r.numero})` : ''}.`);
          else if (r.status === 'ja') feitos.push(`Seu brinde da ${acaoAqui.marca} já está garantido.`);
          else if (r.status === 'escolha') { escolherBrinde = true; feitos.push(`Falta escolher o seu brinde da ${acaoAqui.marca}.`); }
          else if (r.status === 'esgotado') feitos.push(`O brinde da ${acaoAqui.marca} acabou.`);
        }
        void buscarMarcasAtivas(true);
      }

      void carregarDados();
      Alert.alert('Pronto!', feitos.join('\n'), [
        ...(escolherBrinde && acaoAqui ? [{ text: 'Escolher brinde', onPress: () => router.push(`/marca/${acaoAqui.id}` as any) }] : []),
        { text: 'Como está aí?', onPress: () => { setSinais({}); setSinaisAberto(true); } },
        { text: 'Ok', style: 'cancel' as const },
      ]);
    } catch (e: any) {
      Alert.alert('Check-in', e?.message || 'Não deu agora. Tente de novo.');
    } finally {
      setEstouAquiEnviando(false);
    }
  };

  // Sinais opcionais do termômetro (movimento, fila, clima): atualiza o mesmo registro da noite.
  const enviarSinais = async () => {
    const pos = ultimaPosicao.current;
    if (!pos) return setSinaisAberto(false);
    setEnviandoSinais(true);
    const { error } = await supabase.rpc('estou_aqui_agora', {
      p_local: local.id, p_lat: pos.lat, p_lng: pos.lng,
      p_lotacao: sinais.lotacao ?? null, p_fila: sinais.fila ?? null, p_clima: sinais.clima ?? null,
    });
    setEnviandoSinais(false);
    setSinaisAberto(false);
    if (error) Alert.alert('Não deu', error.message);
  };

  const temBeneficios = (pago && (cupons.length > 0 || !!acaoAqui || !!fid)) || !!festaVip;

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={{ paddingBottom: ALTURA_BOTAO_FIXO + insets.bottom + 24 }} showsVerticalScrollIndicator={false}>
        {/* Capa */}
        <View style={styles.capa}>
          {local.foto_capa_url ? <Image source={{ uri: local.foto_capa_url }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors /> : null}
          <View style={styles.capaVeu} pointerEvents="none" />
        </View>

        <View style={styles.corpo}>
          {/* Logo sobreposto + nome */}
          {/* 02/12/2026: selo colado no canto da foto (antes ficava solto na direita da tela) */}
          <View style={{ alignSelf: 'flex-start' }}>
          <ComSeloFundador ativo={ehFundador} tamanho={30} sobra={0}>
            <View style={styles.logo}>
              {local.logo_url ? (
                <FotoRedonda logo={local.logo_url} />
              ) : (
                <Text style={styles.logoInicial}>{local.nome.trim().slice(0, 2).toUpperCase()}</Text>
              )}
            </View>
          </ComSeloFundador>
          </View>
          <Text style={styles.nome} accessibilityRole="header">{local.nome}</Text>

          {/* Selos */}
          <View style={styles.chips}>
            {/* 02/12/2026: etiqueta "Membro Fundador" saiu — o selo na foto já diz; só o Nº, quando houver */}
            {ehFundador && !!fundadorNumero && (
              <View style={[styles.chip, { backgroundColor: 'rgba(245,196,81,0.16)' }]}>
                <Text style={[styles.chipTxt, { color: COR.dourado }]}>{`Fundador Nº ${String(fundadorNumero).padStart(2, '0')}`}</Text>
              </View>
            )}
            {!!selo?.tem_selo && (
              <View style={[styles.chip, { backgroundColor: 'rgba(52,211,153,0.16)' }]} accessibilityLabel="Selo Lugar seguro, dado por quem esteve aqui">
                <Feather name="shield" size={11} color={COR.verde} />
                <Text style={[styles.chipTxt, { color: COR.verde }]}>Lugar seguro</Text>
              </View>
            )}
            {!!linhaTipo && (
              <View style={[styles.chip, { backgroundColor: COR.cartao }]}>
                <Text style={[styles.chipTxt, { color: '#DCD5E8', fontWeight: '600' }]} numberOfLines={1}>{linhaTipo}</Text>
              </View>
            )}
            {/* 23/11 — público predominante informado pela casa no cadastro; tocar explica. 02/12: na mesma linha das etiquetas. */}
            {!!textoPublico && (
              <Pressable
                style={[styles.chip, { backgroundColor: 'rgba(179,157,219,0.14)' }]}
                accessibilityRole="button"
                accessibilityLabel={`Público da casa: ${textoPublico}. Toque para saber mais`}
                onPress={() => Alert.alert('Público da casa', `${textoPublico}. Quem informa é a própria casa, no cadastro. Todo mundo é bem-vindo.`)}
              >
                <Feather name="users" size={11} color="#C9A7FF" />
                <Text style={[styles.chipTxt, { color: '#E6DAFF' }]} numberOfLines={1}>{textoPublico}</Text>
              </Pressable>
            )}
          </View>
          {/* Vale ir agora? */}
          {(agora || textoTermo) && (
            <View style={styles.agora}>
              {agora && (
                <View style={[styles.agoraPilula, { backgroundColor: agora.aberto ? 'rgba(52,211,153,0.12)' : 'rgba(248,113,113,0.12)' }]}>
                  <View style={[styles.agoraPonto, { backgroundColor: agora.aberto ? COR.verde : COR.vermelho }]} />
                  <Text style={[styles.agoraTxt, { color: agora.aberto ? COR.verde : COR.vermelho }]} numberOfLines={1}>{agora.texto}</Text>
                </View>
              )}
              {agora && textoTermo && <Text style={styles.agoraBarra}>|</Text>}
              {textoTermo && (
                <Pressable style={styles.termo} onPress={() => router.push('/termometro' as any)} accessibilityRole="button" accessibilityLabel={`Termômetro da noite: ${textoTermo}`}>
                  <View style={styles.termoPonto} />
                  <Text style={styles.termoTxt} numberOfLines={1}>{textoTermo}</Text>
                </Pressable>
              )}
            </View>
          )}

          {/* Esta semana aqui (agenda da semana + festas da casa) */}
          <OQueRolaAqui localId={local.id} titulo="Esta semana aqui" cor={COR.rosa} corCartao={COR.cartao} />

          {/* Check-in de hoje: código ou confirmação para mostrar no balcão */}
          {!!user && meuCheckin && (
            <View style={styles.checkinCard}>
              {confirmado ? (
                <>
                  <Feather name="check-circle" size={28} color={COR.verde} />
                  <Text style={styles.checkinTitulo}>Check-in confirmado</Text>
                  <Text style={styles.checkinSub}>{nomeCliente} · {hora(meuCheckin.validado_em)}</Text>
                  <Text style={styles.checkinSub}>
                    {cupomDoCheckin ? `${cupomDoCheckin.titulo}: mostre esta tela ao atendente para usar o cupom.` : 'Visita contada. Mostre esta tela ao atendente.'}
                  </Text>
                </>
              ) : !checkinExpirado ? (
                <>
                  <Text style={styles.checkinSub}>Mostre este código no caixa (a casa confirma, ou confirma sozinho no fim da noite)</Text>
                  <Text style={styles.checkinCodigo}>{meuCheckin.codigo}</Text>
                  <Text style={styles.checkinSub}>Válido até {hora(meuCheckin.expira_em)}{cupomDoCheckin ? ` · ${cupomDoCheckin.titulo}` : ''}</Text>
                </>
              ) : (
                <Text style={styles.checkinSub}>Seu código anterior expirou. Faça o check-in de novo para gerar outro.</Text>
              )}
            </View>
          )}

          {/* Seus benefícios aqui: cupom · brinde da marca · cartão fidelidade · Lista VIP */}
          {temBeneficios && (
            <>
              <TituloSecao
                texto="Seus benefícios aqui"
                direita={pago && acaoAqui ? <View style={styles.casaMarca}><Text style={styles.casaMarcaTxt}>CASA + MARCA</Text></View> : undefined}
              />
              <GrupoLista>
                {pago && cupons.length > 0 && cuponsVisiveis.length === 0 ? (
                  <LinhaLista
                    icone="tag"
                    corFundo="#F59E0B"
                    corIcone="#1A1300"
                    titulo={cupons.length > 1 ? `Cupons da casa · ${cupons.length}` : semPontoFinal(cupons[0].titulo)}
                    detalhe={(() => {
                      const prox = textoJanela(cupons[0].dias_semana, cupons[0].hora_inicio, cupons[0].hora_fim);
                      return prox ? `Vale ${prox}` : 'Fora do horário hoje';
                    })()}
                    acao="Ver"
                    onPress={() => setVerTodosCupons(true)}
                  />
                ) : null}
                {pago ? cuponsVisiveis.map((cupom) => {
                  const vale = dentroDaJanela(cupom.dias_semana, cupom.hora_inicio, cupom.hora_fim);
                  const janela = textoJanela(cupom.dias_semana, cupom.hora_inicio, cupom.hora_fim);
                  const noCheckin = checkinValendo && meuCheckin?.cupom_id === cupom.id;
                  const detalhe = [cupom.descricao, vale ? `Vale agora${cupom.hora_fim ? ` · até ${horaCurta(cupom.hora_fim)}` : ''}` : janela ? `Vale ${janela}` : 'Fora do horário hoje'].filter(Boolean).join(' · ');
                  return (
                    <LinhaLista
                      key={cupom.id}
                      sigla={siglaDoCupom(cupom.titulo)}
                      icone="tag"
                      corFundo="#F59E0B"
                      corIcone="#1A1300"
                      titulo={semPontoFinal(cupom.titulo)}
                      detalhe={detalhe}
                      destaque={cupom.id === cupomAlvo}
                      abaixo={
                        <>
                          <SeloMarca tipo="cupom" id={cupom.id} />
                          {!!brindeEscolhido[cupom.id] && <Text style={styles.brindeEscolhido}>Seu brinde: {brindeEscolhido[cupom.id]}</Text>}
                        </>
                      }
                      // 03/12/2026 (Andrea): fora do horário, em vez de "Hoje não" o botão fecha a lista de cupons
                      acao={noCheckin ? 'Liberado' : vale ? (fazendoCheckin ? '...' : 'Usar') : verTodosCupons ? 'Fechar' : undefined}
                      acaoApagada={noCheckin}
                      desabilitado={fazendoCheckin}
                      rotulo={vale && !noCheckin ? `Usar o cupom ${cupom.titulo}` : `${cupom.titulo}. ${detalhe}`}
                      onPress={vale && !noCheckin ? () => usarComEscolha(cupom.id, () => (checkinSemCupom ? handleUsarCupom(cupom.id) : handleFazerCheckin(cupom.id))) : !vale && verTodosCupons ? () => setVerTodosCupons(false) : undefined}
                    />
                  );
                }) : null}
                {pago && (verTodosCupons ? cupons.length > 1 : cupons.length > cuponsVisiveis.length && cuponsVisiveis.length > 0) ? (
                  <LinhaLista
                    titulo={verTodosCupons ? 'Mostrar menos cupons' : `Ver todos os cupons (${cupons.length})`}
                    onPress={() => setVerTodosCupons((v) => !v)}
                  />
                ) : null}
                {pago && acaoAqui ? (
                  <LinhaLista
                    sigla="GRÁTIS"
                    corFundo="#FFFFFF"
                    corIcone="#1C1530"
                    titulo={`Prove grátis · ${acaoAqui.marca}`}
                    detalhe={[acaoAqui.brinde || acaoAqui.chamada, textoRestam(acaoAqui)].filter(Boolean).join(' · ') || acaoAqui.nome}
                    acao="Quero"
                    rotulo={`Prove grátis, ${acaoAqui.marca}. Ver a ação e ganhar o brinde`}
                    onPress={() => router.push(`/marca/${acaoAqui.id}` as any)}
                  />
                ) : null}
                {fid ? (() => {
                  const n = fid.visitas_necessarias;
                  const v = Math.min(fid.visitas, n);
                  const meta = fid.visitas >= n;
                  const falta = Math.max(0, n - fid.visitas);
                  const detalhe = !user
                    ? `A cada ${n} visita${n === 1 ? '' : 's'}${fid.janela === 'mes' ? ' no mês' : ''}, ganhe ${fid.recompensa}`
                    : fid.ja_ganhou
                      ? 'Brinde conquistado! A contagem recomeça.'
                      : meta
                        ? 'Meta batida! Mostre ao atendente'
                        : `Mais ${falta} visita${falta === 1 ? '' : 's'} e ganha ${fid.recompensa}`;
                  return (
                    <LinhaLista
                      sigla={user ? `${v}/${n}` : undefined}
                      icone="gift"
                      corFundo={COR.roxo}
                      titulo={fid.nome || 'Cartão fidelidade'}
                      detalhe={detalhe}
                      acao={fidAberto ? 'Fechar' : 'Ver'}
                      onPress={() => setFidAberto((x) => !x)}
                    />
                  );
                })() : null}
                  {/* 05/12/2026 — cartão fidelidade aberto logo abaixo da linha dele (antes abria no fim do grupo, depois da enquete) */}
                {fid && fidAberto && (() => {
                  const n = fid.visitas_necessarias;
                  const v = Math.min(fid.visitas, n);
                  const noMes = fid.janela === 'mes';
                  const noPeriodo = fid.visitas_periodo ?? fid.visitas;
                  const total = Math.max(fid.visitas_total ?? noPeriodo, noPeriodo);
                  const vipN = fid.visitas_vip ?? null;
                  const ehVip = !!vipN && noPeriodo >= vipN;
                  return (
                    <View style={[styles.fid, styles.fidNoGrupo]}>
                      <Text style={styles.fidRegra}>
                        A cada {n} visita{n === 1 ? '' : 's'}{noMes ? ' no mês' : ''}, ganhe: <Text style={{ color: COR.dourado }}>{fid.recompensa}</Text>
                      </Text>
                      {!!fid.descricao && <Text style={styles.fidTexto}>{fid.descricao}</Text>}
                      {n <= 12 ? (
                        <View style={styles.fidBolinhas} accessibilityLabel={`${v} de ${n} visitas`}>
                          {Array.from({ length: n }).map((_, i) => (
                            <View key={i} style={[styles.fidBolinha, i < v && styles.fidBolinhaOn]}>
                              {i < v && <Feather name="check" size={11} color="#1A1300" />}
                            </View>
                          ))}
                        </View>
                      ) : (
                        <View style={styles.fidBarra}><View style={[styles.fidBarraOn, { width: `${Math.round((v / n) * 100)}%` }]} /></View>
                      )}
                      <Text style={styles.fidTexto}>
                        {!user
                          ? 'Entre no app para acompanhar suas visitas.'
                          : fid.ja_ganhou
                            ? noMes ? 'Você já ganhou o brinde deste mês! A contagem recomeça no dia 1º.' : 'Brinde conquistado! Uma nova contagem começou.'
                            : fid.visitas >= n
                              ? 'Meta batida! Mostre esta tela ao atendente para ganhar seu brinde.'
                              : `Você tem ${fid.visitas} de ${n} visitas${noMes ? ' neste mês' : ''}.`}
                      </Text>
                      {!!user && total > noPeriodo && <Text style={styles.fidTexto}>{total} visitas no total nesta casa.</Text>}
                      {!!vipN && !!fid.beneficio_vip && (
                        <View style={[styles.fidVip, ehVip && styles.fidVipOn]}>
                          <Feather name="star" size={14} color={ehVip ? '#1A1300' : COR.dourado} />
                          <Text style={[styles.fidVipTxt, ehVip && { color: '#1A1300' }]}>
                            {ehVip
                              ? `Cliente VIP! ${fid.beneficio_vip}`
                              : `Nível VIP: com ${vipN} visitas${noMes ? ' no mês' : ''} você ganha ${fid.beneficio_vip}${user ? ` (faltam ${Math.max(0, vipN - noPeriodo)})` : ''}`}
                          </Text>
                        </View>
                      )}
                      {!fid.ja_ganhou && fid.visitas < n && (
                        <Pressable onPress={() => void handleEstouAqui()} disabled={estouAquiEnviando} style={({ pressed }) => [styles.fidBotao, pressed && { opacity: 0.85 }]} accessibilityRole="button" accessibilityLabel="Fazer check-in: contar a visita de hoje">
                          {estouAquiEnviando ? <ActivityIndicator color="#FFF" /> : (
                            <>
                              <Feather name="map-pin" size={16} color="#FFF" />
                              <Text style={styles.fidBotaoTxt}>Fazer check-in · contar a visita de hoje</Text>
                            </>
                          )}
                        </Pressable>
                      )}
                      {!!user && fid.visitas >= n && !fid.ja_ganhou && (
                        <View style={styles.fidResgate}>
                          <Feather name="gift" size={16} color="#1A1300" />
                          <Text style={styles.fidResgateTxt}>Mostre esta tela no balcão para ganhar {fid.recompensa}</Text>
                        </View>
                      )}
                    </View>
                  );
                })()}
                {/* 05/12/2026 — reserva logo abaixo do cartão fidelidade (antes ficava escondida no bloco de informações) */}
                {temReserva && reserva!.modo === 'app' ? (
                  <LinhaLista
                    icone="calendar"
                    corFundo={COR.rosa}
                    titulo={reserva!.chamada || 'Reservar mesa'}
                    detalhe="Escolha o dia, o horário e quantas pessoas"
                    acao="Reservar"
                    onPress={abrirReserva}
                  />
                ) : null}
                {festaVip ? (
                  <LinhaLista
                    sigla="VIP"
                    corFundo={COR.verde}
                    corIcone="#0B2A1F"
                    titulo={`Lista VIP · ${festaVip.titulo}`}
                    detalhe={
                      (festaVip.meuStatus && STATUS_VIP[festaVip.meuStatus]) ||
                      festaVip.lista.descricao ||
                      (festaVip.lista.vagas_limite ? `Restam ${Math.max(0, festaVip.lista.vagas_limite - festaVip.lista.vagas_ocupadas)} vagas` : `Hoje às ${horaCurta(hora(festaVip.data_inicio))}`)
                    }
                    acao={festaVip.meuStatus ? 'Ver' : 'Entrar'}
                    onPress={() => router.push(`/evento/${festaVip.id}` as any)}
                  />
                ) : null}
                {/* 03/12/2026 — enquete com prêmio como linha dos benefícios (antes: card verde separado) */}
                {pago ? <EnqueteDaCasa localId={local.id} naLista /> : null}
              </GrupoLista>
              {/* 02/12/2026 — como usar vira rodapé curto do grupo (estilo Ajustes), embaixo dos benefícios. */}
              {/* 03/12/2026: a dica só aparece para quem ainda não fez check-in aqui */}
              {pago && !meuCheckin && !((fid?.visitas_total ?? fid?.visitas ?? 0) > 0) && (
                <Text style={styles.comoUsarTxt}>Faça o <Text style={styles.passoForte}>check-in</Text> ao chegar e mostre a tela para a equipe.</Text>
              )}


            </>
          )}

          {/* 03/12/2026 (Andrea: "aonde vai a enquete da casa?") — enquete com prêmio também na página da casa
              (antes só na Home, para quem fez check-in nos últimos 3 dias). Some quando a casa não tem enquete no ar. */}
          {pago && !temBeneficios && <View style={{ marginTop: 10 }}><EnqueteDaCasa localId={local.id} /></View>}

          {/* 03/12/2026 (Andrea) — nova ordem: esta semana → benefícios (com enquete) → fotos/vídeo/foto da galera → informações → sobre.
              Quem abre a casa vê primeiro o que rola e o que ganha; as fotos vêm depois. */}
          {/* Fotos: da galera (Premium/Fundador), galeria e vídeo */}
          {publicaRecursosPremium(local) && (
            <View style={{ marginTop: 8 }}>
            <>
              {/* 03/12/2026 — fotos, vídeo e foto da galera numa fileira só (antes: fileira + 2 cards grandes) */}
              <TituloSecao texto="Fotos" />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                {!!local.video_url && (
                  <Pressable style={styles.fotoVideo} onPress={() => Linking.openURL(local.video_url!)} accessibilityRole="button" accessibilityLabel="Assistir ao vídeo do lugar">
                    {(local.galeria_fotos?.[0] || local.foto_capa_url) ? <Image source={{ uri: (local.galeria_fotos?.[0] || local.foto_capa_url)! }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
                    <View style={styles.fotoVideoVeu} />
                    <View style={styles.videoPlay}><Feather name="play" size={18} color="#FFF" /></View>
                    <Text style={styles.fotoVideoTxt}>Vídeo</Text>
                  </Pressable>
                )}
                {(local.galeria_fotos || []).map((url, idx) => (
                  <Pressable key={idx} onPress={() => setFotoZoom(url)} accessibilityRole="imagebutton" accessibilityLabel={`Foto ${idx + 1} de ${local.galeria_fotos!.length}. Ampliar`}>
                    <Image source={{ uri: url }} style={styles.foto} resizeMode="cover" />
                  </Pressable>
                ))}
                {/* Rodada 148 — Foto da galera: vai para Minhas memórias e, se a pessoa quiser, para a casa. */}
                <FotoDaGalera localId={local.id} nomeCasa={local.nome} miniatura />
              </ScrollView>
            </>
            </View>
          )}

          {/* Cardápio e contato — 03/12/2026: cardápio no mesmo bloco de Endereço e Instagram */}
          {!endereco && !local.instagram && !temReserva && !temHorarios && <BotaoCardapio localId={local.id} comoLinha />}
          {(!!endereco || !!local.instagram || temReserva || temHorarios) && (
            <View style={{ marginTop: 10 }}>
              <GrupoLista>
                {/* 03/12/2026 — reserva no topo do bloco de informações */}
                {temReserva && reserva!.modo === 'app' && !temBeneficios ? (
                  <LinhaLista
                    icone="calendar"
                    corFundo={COR.rosa}
                    titulo={reserva!.chamada || 'Reservar mesa'}
                    detalhe="Escolha o dia, o horário e quantas pessoas"
                    acao="Reservar"
                    onPress={abrirReserva}
                  />
                ) : null}
                <BotaoCardapio localId={local.id} soLinha />
                {endereco ? <LinhaLista icone="map-pin" corFundo="#3B82F6" titulo="Endereço" detalhe={endereco} onPress={handleAbrirMapa} rotulo={`Endereço: ${endereco}. Abrir no mapa`} /> : null}
                {local.instagram ? <LinhaLista icone="instagram" corFundo="#C13584" titulo="Instagram" detalhe={local.instagram.startsWith('http') ? undefined : `@${local.instagram.replace(/^@/, '')}`} onPress={handleAbrirInstagram} /> : null}
                {/* 03/12/2026 — horários viraram uma linha do bloco (antes: seção inteira no fim da página) */}
                {temHorarios ? (
                  <LinhaLista
                    icone="clock"
                    corFundo="#6D5BD0"
                    titulo="Horários"
                    detalhe={textoHorarioHoje}
                    acao={horariosAbertos ? 'Fechar' : 'Ver'}
                    onPress={() => setHorariosAbertos((x) => !x)}
                  />
                ) : null}
                {/* 03/12/2026 — semana aberta embaixo da linha, na largura do bloco (antes ficava espremida ao lado do ícone) */}
                {temHorarios && horariosAbertos ? (
                  <View style={styles.horariosLista}>
                    {DIAS_SEMANA.map((d) => {
                      const dia = local.horario_funcionamento?.[d.chave];
                      const hoje = d.chave === chaveHoje;
                      const aberto = !!dia?.aberto;
                      return (
                        <View key={d.chave} style={[styles.horario, hoje && styles.horarioHoje]} accessible accessibilityLabel={`${d.label}${hoje ? ', hoje' : ''}: ${aberto ? (dia.abre && dia.fecha ? `${dia.abre} às ${dia.fecha}` : 'aberto') : 'fechado'}${aberto && dia.musica_ao_vivo ? `, música ao vivo às ${dia.musica_ao_vivo}` : ''}`}>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                              <Text style={[styles.horarioDia, !aberto && { color: COR.fraco }, hoje && { color: '#FFF' }]}>{d.label}</Text>
                              {hoje && <Text style={styles.horarioHojeTag}>HOJE</Text>}
                            </View>
                            {aberto && !!dia.musica_ao_vivo && (
                              <View style={styles.musicaLinha}>
                                <Feather name="music" size={10} color={COR.rosa} />
                                <Text style={styles.musicaTxt}>ao vivo {dia.musica_ao_vivo}</Text>
                              </View>
                            )}
                          </View>
                          <Text style={[styles.horarioValor, !aberto && { color: COR.fraco }, hoje && aberto && { color: '#FFF', fontWeight: '700' }]}>
                            {aberto ? (dia.abre && dia.fecha ? `${dia.abre} – ${dia.fecha}` : 'Aberto') : 'Fechado'}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                ) : null}
              </GrupoLista>
            </View>
          )}

          {/* Sobre */}
          {(!!local.descricao?.trim() || !!local.classificacao_lgbt) && <TituloSecao texto="Sobre" />}
          {!!local.descricao?.trim() && (
            <View style={styles.cartao}>
              <Text style={styles.sobreTexto} numberOfLines={sobreAberto ? undefined : 3}>{local.descricao.trim()}</Text>
              {local.descricao.trim().length > 140 && (
                <Pressable onPress={() => setSobreAberto((v) => !v)} accessibilityRole="button" style={{ minHeight: 32, justifyContent: 'center' }}>
                  <Text style={styles.verMais}>{sobreAberto ? 'Ver menos' : 'Ler mais'}</Text>
                </Pressable>
              )}
            </View>
          )}
          {local.classificacao_lgbt && (() => {
            const classificacao = CLASSIFICACOES_LGBT.find((c) => c.value === local.classificacao_lgbt);
            if (!classificacao) return null;
            return (
              <View style={[styles.cartao, styles.classificacao]}>
                <Text style={{ fontSize: 17 }}>{classificacao.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.classificacaoLabel}>{classificacao.label}</Text>
                  <Text style={styles.classificacaoDescricao}>{classificacao.descricao}</Text>
                </View>
              </View>
            );
          })()}
          <AcolhimentoDaCasa localId={local.id} />

          {/* Rodada 63 — hospedagem: tipo, comodidades, quartos/áreas comuns/lazer e locais próximos */}
          <HospedagemDetalhes localId={local.id} lat={local.lat} lng={local.lng} cidade={local.cidade} premium={publicaRecursosPremium(local)} />

          {/* Avaliações (denunciar e bloquear seguem iguais — App Store 1.2) */}
          {/* 03/12/2026 — "Quem foi diz" + "Avaliações" viram uma seção só: notas do selo em cima, 2 avaliações e "Ver todas" */}
          <TituloSecao
            texto="O que dizem"
            direita={
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {local.rating_total > 0 && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }} accessibilityLabel={`Nota ${local.rating_media.toFixed(1)}, ${local.rating_total} avaliações`}>
                    <Ionicons name="star" size={13} color={COR.dourado} />
                    <Text style={styles.contagem}>{local.rating_media.toFixed(1).replace('.', ',')} ({local.rating_total})</Text>
                  </View>
                )}
                <Pressable onPress={handleAbrirReview} style={styles.avaliarBtn} accessibilityRole="button">
                  <Text style={styles.avaliarTxt}>{minhaAvaliacao ? 'Editar' : 'Avaliar'}</Text>
                </Pressable>
              </View>
            }
          />
          <View style={styles.cartao}>
            {!!selo && selo.respostas >= 5 && (
              <View style={styles.dizemSelo}>
                <View style={styles.quemFoi}>
                  {([['Acolhimento', selo.acolhimento], ['Saída segura', selo.saida], ['Equipe', selo.equipe]] as const).map(([r, v]) => (
                    <View key={r} style={styles.quemFoiItem} accessible accessibilityLabel={`${r}: ${v != null ? v.toFixed(1).replace('.', ',') : 'sem nota'} de 5`}>
                      <Text style={styles.quemFoiNota}>{v != null ? v.toFixed(1).replace('.', ',') : '–'}</Text>
                      <Text style={styles.quemFoiRotulo}>{r}</Text>
                    </View>
                  ))}
                </View>
                <Text style={styles.dizemSeloTxt}>
                  {selo.tem_selo ? `Selo Lugar seguro · ${selo.respostas} pessoas que estiveram aqui nos últimos 12 meses` : `Notas de ${selo.respostas} pessoas nos últimos 12 meses`}
                </Text>
              </View>
            )}
            {avaliacoes.length === 0 ? (
              <Text style={styles.vazio}>Ainda não há avaliações. Seja a primeira pessoa a avaliar!</Text>
            ) : (
              (todasAvaliacoes ? avaliacoes : avaliacoes.slice(0, 2)).map((av, i) => (
                <View key={av.id} style={[styles.review, i > 0 && styles.reviewBorda]}>
                  <View style={styles.reviewTopo}>
                    <Text style={styles.reviewAutor} numberOfLines={1}>{av.perfis_publicos?.display_name || 'Usuário Dicas LGBT+'}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }} accessibilityLabel={`${av.nota} de 5 estrelas`}>
                      {[1, 2, 3, 4, 5].map((n) => <Ionicons key={n} name="star" size={12} color={n <= av.nota ? COR.dourado : '#3A3150'} />)}
                      {av.user_id !== user?.id && (
                        <Pressable onPress={() => handleOpcoesAvaliacao(av)} hitSlop={14} style={{ marginLeft: 8, paddingHorizontal: 4 }} accessibilityRole="button" accessibilityLabel="Opções da avaliação: denunciar ou bloquear">
                          <Feather name="more-horizontal" size={16} color={COR.detalhe} />
                        </Pressable>
                      )}
                    </View>
                  </View>
                  {!!av.comentario && <Text style={styles.reviewTexto}>{av.comentario}</Text>}
                </View>
              ))
            )}
            {avaliacoes.length > 2 && (
              <Pressable onPress={() => setTodasAvaliacoes((x) => !x)} accessibilityRole="button" style={{ minHeight: 36, justifyContent: 'center' }}>
                <Text style={styles.verMais}>{todasAvaliacoes ? 'Ver menos' : `Ver todas (${local.rating_total > avaliacoes.length ? local.rating_total : avaliacoes.length})`}</Text>
              </Pressable>
            )}
          </View>

        </View>
      </ScrollView>

      {/* Voltar e favoritar: fixos no alto */}
      {/* 01/12/2026 — topo das páginas com foto: voltar em círculo de 36 (área de toque 44) e, à direita, compartilhar e salvar. Sem logo. */}
      <Pressable style={[styles.topoBtn, { top: insets.top + 8, left: 16 }]} hitSlop={4} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Voltar">
        <Feather name="chevron-left" size={22} color="#FFF" />
      </Pressable>
      <Pressable
        style={[styles.topoBtn, { top: insets.top + 8, right: 16 }]}
        hitSlop={4}
        onPress={handleToggleFavorito}
        disabled={favoritoLoading}
        accessibilityRole="button"
        accessibilityLabel={isFavorito ? 'Tirar dos favoritos' : 'Salvar nos favoritos'}
        accessibilityState={{ selected: isFavorito }}
      >
        {favoritoLoading ? <ActivityIndicator size="small" color="#FFF" /> : <Feather name="bookmark" size={20} color={isFavorito ? COR.rosa : '#FFF'} />}
      </Pressable>

      <Pressable
        style={[styles.topoBtn, { top: insets.top + 8, right: 16 + 36 + 8 }]}
        hitSlop={4}
        onPress={() => Share.share({ message: `${local.nome}${local.bairro ? ` · ${nomeBonito(local.bairro)}` : ''} — vi no app Dicas LGBT+ 🏳️‍🌈` }).catch(() => {})}
        accessibilityRole="button"
        accessibilityLabel="Compartilhar"
      >
        <Feather name="share-2" size={16} color="#FFF" />
      </Pressable>

      {/* 03/12/2026 (Apple 1.2) — menu ⋯ com "Denunciar este local". */}
      <Pressable
        style={[styles.topoBtn, { top: insets.top + 8, right: 16 + (36 + 8) * 2 }]}
        hitSlop={4}
        // 03/12/2026 (Andrea: "os 3 pontinhos não deixam claro") — bandeira = denunciar, abre direto o formulário
        onPress={() => den.abrir({ tipo: 'local', id: local.id, titulo: 'Denunciar este local' })}
        accessibilityRole="button"
        accessibilityLabel="Denunciar este local"
      >
        <Feather name="flag" size={16} color="#FFF" />
      </Pressable>
      {den.folha}

      {/* Estou aqui + Como chegar + WhatsApp/Reserva */}
      <BotaoFixoRodape
        titulo="Fazer check-in"
        icone="map-pin"
        onPress={() => void handleEstouAqui()}
        carregando={estouAquiEnviando}
        rotulo={pago ? 'Fazer check-in: conta a visita, libera o cupom e o brinde' : 'Fazer check-in: entrar no termômetro da casa'}
      >
        <BotaoQuadrado icone="navigation" rotulo="Como chegar" curto="Rota" onPress={handleAbrirMapa} />
        {/* 03/12/2026 (Andrea): reserva pelo app saiu do rodapé (com 4 botões o "Fazer check-in" cortava) e foi para o bloco
            Cardápio · Endereço · Instagram. Reserva por WhatsApp continua aqui no lugar do botão de WhatsApp. */}
        {temReserva && reserva!.modo === 'whatsapp' && (
          <BotaoQuadrado
            icone="message-circle"
            rotulo="WhatsApp e reserva"
            curto="WhatsApp"
            onPress={abrirReserva}
          />
        )}
        {!(temReserva && reserva!.modo === 'whatsapp') && !!whatsLocal && (
          <BotaoQuadrado
            icone="message-circle"
            rotulo={`Falar com ${local.nome} no WhatsApp`}
            curto="WhatsApp"
            onPress={() => {
              const msg = encodeURIComponent(`Olá! Encontrei vocês no app Dicas LGBT+ e gostaria de mais informações.`);
              void Linking.openURL(`https://api.whatsapp.com/send?phone=${whatsLocal}&text=${msg}`);
            }}
          />
        )}
      </BotaoFixoRodape>

      {!!escolha && (
        <EscolhaBrinde
          visivel
          marca={escolha.acao.marca}
          pergunta={escolha.acao.brinde_pergunta}
          opcoes={escolha.acao.brinde_opcoes || []}
          cor={corDaMarca(escolha.acao)}
          aoFechar={() => setEscolha(null)}
          aoEscolher={(opcao) => {
            const e = escolha;
            setEscolha(null);
            setBrindeEscolhido((b) => ({ ...b, [e.cupomId]: opcao }));
            supabase.rpc('registrar_escolha_brinde', { p_acao: e.acao.id, p_cupom: e.cupomId, p_opcao: opcao }).then(() => {}, () => {});
            e.seguir();
          }}
        />
      )}

      {/* Como está aí? (sinais opcionais do termômetro) */}
      <Modal visible={sinaisAberto} transparent animationType="fade" onRequestClose={() => setSinaisAberto(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setSinaisAberto(false)} accessibilityLabel="Fechar">
          <Pressable style={styles.modalCaixa} onPress={() => {}}>
            <Text style={styles.modalTitle}>Como está o {local.nome} agora?</Text>
            <Text style={styles.sinaisNota}>Opcional. Ninguém vê quem está lá, só o movimento.</Text>
            {GRUPOS_SINAIS.map((g) => (
              <View key={g.k} style={{ marginTop: 12 }}>
                <Text style={styles.sinaisGrupo}>{g.tit}</Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {[1, 2, 3].map((n) => {
                    const on = sinais[g.k] === n;
                    return (
                      <Pressable
                        key={n}
                        style={[styles.sinal, on && styles.sinalOn]}
                        onPress={() => setSinais({ ...sinais, [g.k]: on ? undefined : n })}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                      >
                        <Text style={[styles.sinalTxt, on && { color: COR.textoSobreRosa }]}>{ROTULO[g.k][n]}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
            <Pressable style={[styles.modalBotao, { marginTop: 18 }]} onPress={() => void enviarSinais()} disabled={enviandoSinais} accessibilityRole="button">
              {enviandoSinais ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.modalBotaoTxt}>Enviar</Text>}
            </Pressable>
            <Pressable style={styles.modalPular} onPress={() => setSinaisAberto(false)} accessibilityRole="button">
              <Text style={styles.modalPularTxt}>Agora não</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* ZOOM DE FOTO */}
      <Modal visible={!!fotoZoom} transparent animationType="fade" onRequestClose={() => setFotoZoom(null)}>
        <Pressable style={styles.zoomOverlay} onPress={() => setFotoZoom(null)} accessibilityLabel="Fechar foto">
          {!!fotoZoom && <Image source={{ uri: fotoZoom }} style={styles.zoomImagem} resizeMode="contain" />}
          <View style={[styles.zoomFechar, { top: insets.top + 12 }]}>
            <Feather name="x" size={20} color="#FFF" />
          </View>
        </Pressable>
      </Modal>

      {/* MODAL DE AVALIAÇÃO */}
      <Modal visible={showReviewModal} transparent animationType="slide" onRequestClose={() => setShowReviewModal(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setShowReviewModal(false)}>
          <Pressable style={styles.modalCaixa} onPress={() => {}}>
            <Text style={styles.modalTitle}>{minhaAvaliacao ? 'Editar avaliação' : 'Avaliar'} {local.nome}</Text>
            <View style={styles.estrelas}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable key={n} onPress={() => setNotaEscolhida(n)} accessibilityRole="button" accessibilityLabel={`${n} estrela${n > 1 ? 's' : ''}`} accessibilityState={{ selected: n <= notaEscolhida }} style={{ padding: 4 }}>
                  <Ionicons name={n <= notaEscolhida ? 'star' : 'star-outline'} size={32} color={n <= notaEscolhida ? COR.dourado : '#5A5070'} />
                </Pressable>
              ))}
            </View>
            <TextInput
              style={styles.reviewInput}
              placeholder="Conte como foi sua experiência (opcional)"
              placeholderTextColor={COR.fraco}
              multiline
              numberOfLines={4}
              value={comentario}
              onChangeText={setComentario}
              editable={!enviandoReview}
              keyboardAppearance="dark"
            />
            {/* 03/12/2026 — mesmo modelo do botão "Fazer check-in" */}
            <BotaoPrincipal
              style={{ marginTop: 14 }}
              icone="send"
              titulo={minhaAvaliacao ? 'Atualizar avaliação' : 'Enviar avaliação'}
              subtitulo={`Sua nota: ${notaEscolhida} de 5 ${notaEscolhida === 1 ? 'estrela' : 'estrelas'}`}
              onPress={handleEnviarReview}
              carregando={enviandoReview}
            />
            {!!minhaAvaliacao && (
              <Pressable onPress={apagarMinhaAvaliacao} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 4 }} accessibilityRole="button">
                <Text style={{ color: COR.vermelho, fontSize: 15, fontWeight: '700' }}>Apagar minha avaliação</Text>
              </Pressable>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COR.fundo },
  center: { justifyContent: 'center', alignItems: 'center' },

  notFoundText: { color: COR.detalhe, fontSize: 13, textAlign: 'center', marginTop: 12, marginBottom: 20 },
  backBtnInline: { paddingHorizontal: 20, minHeight: 44, justifyContent: 'center', borderRadius: 12, backgroundColor: COR.cartao },
  backBtnInlineText: { color: '#FFF', fontWeight: '700' },

  topoBtn: { position: 'absolute', zIndex: 10, width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center' },

  // 03/12/2026 (Andrea): capa menor (era 250) para a programação aparecer antes
  capa: { height: 190, backgroundColor: '#3B1C6B', overflow: 'hidden' },
  capaVeu: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,10,26,0.15)' },
  corpo: { paddingHorizontal: MARGEM, marginTop: -32 },
  // 02/12/2026: redondo e preenchido, igual à lista da categoria (antes: quadrado branco com a foto encolhida no meio)
  logo: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#2E2545', borderWidth: 3, borderColor: COR.fundo, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  logoImg: { width: '100%', height: '100%' },
  logoInicial: { fontSize: 24, fontWeight: '800', color: '#FFFFFF' },
  nome: { color: COR.texto, fontSize: 24, lineHeight: 29, fontWeight: '800', marginTop: 10, marginBottom: 8 },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { height: 26, paddingHorizontal: 9, flexShrink: 1, borderRadius: RAIO.chip, flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '100%' },
  chipTxt: { fontSize: 11.5, fontWeight: '700', flexShrink: 1 },
  seloPublico: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', marginTop: 8, minHeight: 32, backgroundColor: 'rgba(179,157,219,0.14)', borderRadius: RAIO.chip, paddingHorizontal: 10, maxWidth: '100%' },
  seloPublicoTxt: { color: '#E6DAFF', fontSize: 12, fontWeight: '700', flexShrink: 1 },

  agora: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, flexWrap: 'wrap' },
  agoraTxt: { fontSize: 12.5, fontWeight: '700' },
  agoraPilula: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 28, paddingHorizontal: 10, borderRadius: 999 },
  agoraPonto: { width: 7, height: 7, borderRadius: 4 },
  agoraBarra: { color: '#4A3F63', fontSize: 14 },
  termo: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 },
  termoPonto: { width: 8, height: 8, borderRadius: 4, backgroundColor: COR.rosa },
  termoTxt: { color: '#DCD5E8', fontSize: 14 },

  checkinCard: { marginTop: 18, backgroundColor: COR.cartao, borderRadius: RAIO.bloco, borderWidth: 1, borderColor: 'rgba(52,211,153,0.35)', padding: 16, alignItems: 'center', gap: 4 },
  checkinTitulo: { color: COR.verde, fontSize: 18, fontWeight: '800', marginTop: 4 },
  checkinSub: { color: COR.detalhe, fontSize: 13, textAlign: 'center', lineHeight: 18 },
  checkinCodigo: { color: COR.verde, fontSize: 26, fontWeight: '900', letterSpacing: 4, marginVertical: 4 },

  casaMarca: { backgroundColor: COR.dourado, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  casaMarcaTxt: { color: '#1A1300', fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  brindeEscolhido: { color: COR.dourado, fontSize: 12, fontWeight: '700', marginTop: 3 },
  rodape: { color: COR.detalhe, fontSize: 12, lineHeight: 17, marginTop: 7, marginHorizontal: 4 },

  fid: { marginTop: 10, backgroundColor: COR.cartao, borderRadius: RAIO.bloco, padding: 14 },
  fidNoGrupo: { marginTop: 0, borderRadius: 0, paddingTop: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#2E2545' },
  fidRegra: { color: COR.texto, fontSize: 15, fontWeight: '700', lineHeight: 20 },
  fidTexto: { color: COR.detalhe, fontSize: 13, lineHeight: 18, marginTop: 6 },
  fidBolinhas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  fidBolinha: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: '#4A3F63', alignItems: 'center', justifyContent: 'center' },
  fidBolinhaOn: { backgroundColor: COR.dourado, borderColor: COR.dourado },
  fidBarra: { height: 8, borderRadius: 4, backgroundColor: COR.separador, overflow: 'hidden', marginTop: 12 },
  fidBarraOn: { height: 8, backgroundColor: COR.dourado },
  fidVip: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(245,196,81,0.35)', backgroundColor: 'rgba(245,196,81,0.08)' },
  fidVipOn: { backgroundColor: COR.dourado, borderColor: COR.dourado },
  fidVipTxt: { flex: 1, color: COR.dourado, fontSize: 12, fontWeight: '700' },
  fidAtualizar: { minHeight: 44, justifyContent: 'center', marginTop: 4 },
  fidBotao: { marginTop: 12, minHeight: 44, borderRadius: BOTAO.raio, backgroundColor: BOTAO.fundo, borderWidth: 1, borderColor: BOTAO.borda, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  fidBotaoTxt: { color: '#FFF', fontSize: 14, fontWeight: '600' },
  fidResgate: { marginTop: 12, borderRadius: 12, backgroundColor: COR.dourado, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 },
  fidResgateTxt: { color: '#1A1300', fontSize: 14, fontWeight: '800', flex: 1 },
  comoUsar: { flexDirection: 'row', gap: 8, marginTop: -4, marginBottom: 12 },
  comoUsarTxt: { color: COR.detalhe, fontSize: 13, lineHeight: 18, marginTop: 8, paddingHorizontal: 4 },
  passos: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  passo: { flex: 1, backgroundColor: COR.cartao, borderRadius: 12, padding: 10, gap: 6 },
  passoNum: { width: 22, height: 22, borderRadius: 11, backgroundColor: COR.rosa, alignItems: 'center', justifyContent: 'center' },
  passoNumTxt: { color: '#FFF', fontSize: 12, fontWeight: '800' },
  passoTxt: { color: COR.detalhe, fontSize: 12, lineHeight: 16 },
  passoForte: { color: '#FFF', fontWeight: '800' },
  fidAtualizarTxt: { color: COR.rosa, fontSize: 13, fontWeight: '700' },

  cartao: { backgroundColor: COR.cartao, borderRadius: RAIO.bloco, padding: 14 },
  foto: { width: 168, height: 120, borderRadius: 12, backgroundColor: COR.cartao },
  fotoVideo: { width: 120, height: 120, borderRadius: 12, overflow: 'hidden', backgroundColor: '#2E2545', alignItems: 'center', justifyContent: 'center' },
  fotoVideoVeu: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,10,26,0.45)' },
  fotoVideoTxt: { color: '#FFF', fontSize: 13, fontWeight: '800', marginTop: 8 },
  fotoUnica: { width: 358, height: 190, borderRadius: 12, backgroundColor: COR.cartao },
  video: { marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: COR.cartao, borderRadius: RAIO.bloco, padding: 12, minHeight: 60 },
  videoPlay: { width: 36, height: 36, borderRadius: 18, backgroundColor: COR.rosa, alignItems: 'center', justifyContent: 'center' },
  videoTitulo: { color: COR.texto, fontSize: 15, fontWeight: '700' },
  videoSub: { color: COR.detalhe, fontSize: 12, marginTop: 2 },

  sobreTexto: { color: '#DCD5E8', fontSize: 14.5, lineHeight: 22 },
  verMais: { color: COR.rosa, fontSize: 14, fontWeight: '700' },
  classificacao: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 10 },
  classificacaoLabel: { color: COR.texto, fontSize: 14, fontWeight: '700' },
  classificacaoDescricao: { color: COR.detalhe, fontSize: 12, marginTop: 2, lineHeight: 17 },

  contagem: { color: COR.detalhe, fontSize: 14 },
  quemFoi: { flexDirection: 'row' },
  dizemSelo: { paddingBottom: 12, marginBottom: 2, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COR.separador },
  dizemSeloTxt: { color: COR.detalhe, fontSize: 12, lineHeight: 17, marginTop: 8, textAlign: 'center' },
  quemFoiItem: { flex: 1, alignItems: 'center' },
  quemFoiNota: { color: COR.texto, fontSize: 22, fontWeight: '800' },
  quemFoiRotulo: { color: COR.detalhe, fontSize: 12, marginTop: 2 },

  avaliarBtn: { minHeight: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: 'rgba(255,79,163,0.14)', justifyContent: 'center' },
  avaliarTxt: { color: COR.rosa, fontSize: 13, fontWeight: '700' },
  vazio: { color: COR.detalhe, fontSize: 13, textAlign: 'center', paddingVertical: 8 },
  review: { paddingVertical: 10 },
  reviewBorda: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COR.separador },
  reviewTopo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 4 },
  reviewAutor: { color: COR.texto, fontSize: 13, fontWeight: '700', flexShrink: 1 },
  reviewTexto: { color: COR.detalhe, fontSize: 13, lineHeight: 19 },

  horario: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10 },
  horarioHoje: { backgroundColor: 'rgba(255,79,163,0.10)' },
  horarioHojeTag: { fontSize: 9, fontWeight: '900', color: COR.rosa, letterSpacing: 0.5 },
  horarioDia: { fontSize: 14, fontWeight: '700', color: '#DCD5E8' },
  horarioValor: { fontSize: 14, color: COR.detalhe },
  horariosLista: { paddingHorizontal: 10, paddingBottom: 10, marginTop: -4 },
  musicaLinha: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  musica: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,79,163,0.10)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  musicaTxt: { fontSize: 10, fontWeight: '700', color: COR.rosa },

  zoomOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center', alignItems: 'center' },
  zoomImagem: { width: '100%', height: '85%' },
  zoomFechar: { position: 'absolute', right: 20, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 },
  modalCaixa: { width: '100%', backgroundColor: COR.cartao, borderRadius: 20, padding: 20 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: COR.texto, marginBottom: 6, textAlign: 'center' },
  modalBotao: { height: 48, borderRadius: BOTAO.raio, backgroundColor: BOTAO.fundo, borderWidth: 1, borderColor: BOTAO.borda, alignItems: 'center', justifyContent: 'center' },
  modalBotaoTxt: { color: '#FFF', fontSize: 15, fontWeight: '600' },
  modalPular: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  modalPularTxt: { color: COR.detalhe, fontSize: 15, fontWeight: '600' },
  sinaisNota: { color: COR.detalhe, fontSize: 12, textAlign: 'center' },
  sinaisGrupo: { color: COR.detalhe, fontSize: 12, fontWeight: '700', marginBottom: 6 },
  sinal: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COR.separador, borderRadius: 999 },
  sinalOn: { backgroundColor: COR.rosa, borderColor: COR.rosa },
  sinalTxt: { color: COR.texto, fontSize: 12, fontWeight: '700' },
  estrelas: { flexDirection: 'row', justifyContent: 'center', marginVertical: 12 },
  reviewInput: { minHeight: 90, borderRadius: 12, backgroundColor: COR.fundo, padding: 14, color: COR.texto, fontSize: 14, textAlignVertical: 'top', marginBottom: 16 },
});
