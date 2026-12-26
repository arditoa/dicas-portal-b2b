import { Feather, Ionicons } from '@expo/vector-icons';
import BolinhaDegrade from '../../components/publico/BolinhaDegrade';
import { tituloBonito } from '../../lib/nomeBonito';
import { estiloDoCartao } from '../../lib/estiloBanner';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import TourInicial from '../../components/TourInicial';
import { useAlvoTour } from '../../lib/tourAlvos';
import { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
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

import CarrosselAnuncios, { Anuncio } from '../../components/CarrosselAnuncios';
import { MODO_DEMONSTRACAO } from '../../lib/demo';
import FundadoresMini from '../../components/FundadoresMini';
import SeloFundador from '../../components/SeloFundador';
import EnquetePendente from '../../components/EnquetePendente';
import AvaliacaoSegurancaPendente from '../../components/AvaliacaoSegurancaPendente';
import PresentesAniversario from '../../components/PresentesAniversario';
import FaixaMarcas from '../../components/FaixaMarcas';
import FundoCaixaDegrade from '../../components/FundoCaixaDegrade';
import CabecalhoAba from '../../components/CabecalhoAba';
import DestaqueHora, { ParceiroHora } from '../../components/DestaqueHora';
import FundoDegrade from '../../components/FundoDegrade';
import FundoCidadeHome from '../../components/FundoCidadeHome';
import Svg, { Defs, LinearGradient as SvgGradiente, Rect as SvgRet, Stop as SvgParada } from 'react-native-svg';
import FundoFaixaPremium from '../../components/FundoFaixaPremium';
import { useCidadeAtual } from '../../hooks/useCidadeAtual';
import EscolherCidade from '../../components/EscolherCidade';
import { useSlotHora } from '../../hooks/useSlotHora';
import { aplicarOrdemJusta, useOrdemJusta } from '../../lib/rodizioJusto';
import { blocoFixoDiario, inicioDoSlot, temImagemParaFaixa } from '../../lib/rodizio';
import { formatarNome } from '../../lib/texto';
import { categoriaMostraEndereco, textoLocalizacao } from '../../lib/localizacao';
import { CONFIG_RODIZIO_PADRAO, ConfigRodizio, lerConfigRodizio } from '../../lib/rodizioConfig';
import { abertoAgora } from '../../lib/horario';
import { useAuth } from '../../lib/authContext';
import { lerUltimasCasas } from '../../lib/ultimasCasas';
const MOSTRAR_ULTIMAS_CASAS = false; // 02/12/2026 — Andrea pediu para tirar "Últimas casas" da Home
import { registrarAviso } from '../../lib/avisos';
import { useAnunciosApp } from '../../lib/banners';
import { IDIOMAS, useI18n } from '../../lib/i18n';
import { CATEGORIA_ORDER, CATEGORIA_REAL_LABEL, CATEGORIAS, CategoriaConfig, CHAVE_ESTADO_CATEGORIAS, CHAVE_ORDEM_HOME, EstadoCategoria, lerEstadosCategorias, ORDEM_FIXA_HOME, ORDEM_HOME, ROTULO_CURTO_HOME, aplicarOrdemHome } from '../../lib/categorias';
import { buscarComunicacao, buscarPatrociniosLote, Comunicacao, Patrocinio, registrarVitrine } from '../../lib/vitrine';
import FileiraCartazes, { Cartaz } from '../../components/publico/FileiraCartazes';
import FileiraBeneficios from '../../components/publico/FileiraBeneficios';
import BannerExperiencias from '../../components/publico/BannerExperiencias';
import FileiraEventos from '../../components/publico/FileiraEventos';
import FileiraIngressos from '../../components/publico/FileiraIngressos';
import CartoesEmAlta from '../../components/publico/CartoesEmAlta';
import FaixaCarnaval from '../../components/publico/FaixaCarnaval';
import CartaoCarnaval from '../../components/CartaoCarnaval';
import {
  compararDestaque,
  ehPremiumAtivo,
  rodizioHorario,
  deveExibirGlow,
  deveIncluirEm,
  estaFixadoEm,
  estaFixadoParaHoje,
  EXPERIENCIAS_REAIS,
  ehServico,
} from '../../lib/destaque';
import { supabase } from '../../lib/supabase';
import { useRastrearTela } from '../../lib/usoTelas';
import { TITULO_SECAO } from '../../constants/theme';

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
  // Rodada 56 (4ª rodada) — "Destaque da Semana" usava o mesmo dourado de
  // "Em Alta" (deveExibirGlow), o que reforçava a sensação de repetição
  // que já tinha motivado o card deitado. Cor própria, só pra essa seção.
  amber: '#FF9142',
};

// Nova versão (Home estilo Uber) — caixas lilás sobre o fundo preto.
const COR_TILE = '#E8E0F6';
const COR_TILE_TEXTO = '#0B0B0E';
const COR_TILE_APAGADO = '#55546A';
const GAP_GRADE = 8;

// Ordem das categorias na Home: Dicas Trip (tile largo) + as demais.
// Fonte dos dados continua sendo lib/categorias.ts.
// Pedido da Andrea (out/2026): uma linha só, com rolagem lateral; Lazer
// sai da Home; Serviços logo depois de Comer, e Beleza em seguida.
// Mesma ordem oficial de lib/categorias.ts (12 categorias, out/2026).
// Categorias ativas primeiro; as "em breve" vão para o fim da fila (ordem oficial mantida dentro de cada grupo).
// Ordem fixa da Home (nov/2026): Destaques, Bares & Noite, Festas, Serviços, Dicas Trip, Artistas, Beleza e 18+;
// as demais categorias vêm depois, na ordem oficial. Só as ABERTAS_HOME abrem; as outras aparecem "Em breve" na Home.
const ABERTAS_HOME: string[] = ['destaques', 'bares', 'festas', 'servicos', 'turismo', 'artistas', 'beleza', 'saude', 'produtos', 'mais18'];
// 18+: confirmação de idade antes de abrir (vale até fechar o app).
let idadeConfirmada = false;
const emBreveHome = (cat: { slug: string; emBreve?: boolean }) => !!cat.emBreve || !ABERTAS_HOME.includes(cat.slug);
const ORDEM_GRADE = ORDEM_HOME;
const saudacaoDoDia = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };
// Fundo do ícone da categoria: a própria cor bem suave (15%). Cor fora do formato #RRGGBB cai no cartão padrão.
const corSuave = (cor?: string) => (cor && /^#[0-9a-f]{6}$/i.test(cor) ? `${cor}26` : '#1C1B26');
// Ícone sobre a cor cheia da categoria: escuro nas cores claras (amarelo, verde-claro, azul-claro), branco nas demais.
const corDoIcone = (cor?: string) => {
  if (!cor || !/^#[0-9a-f]{6}$/i.test(cor)) return '#FFFFFF';
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.55 ? '#1A0B2E' : '#FFFFFF';
};
const LARGURA_TILE = 84;
// Rótulos curtos da barra de categorias (cabem 6 por linha); o nome completo continua no leitor de tela e na página.
const ROTULO_CURTO = ROTULO_CURTO_HOME;

// Seção "Selos e benefícios" (out/2026): 3 cartões do mesmo tamanho, cada
// um explicando em uma frase o que é. "Cadastre seu estabelecimento" saiu
// da Home (fica em Conta > Indicar Parceiro / site) — confundia o usuário
// final com uma chamada que é pra empresa.
// Experiências mostradas na Home, nesta ordem (pedido da Andrea, out/2026).
const EXPERIENCIAS_HOME = ['aniversario', 'dates', 'dancar', 'musica_ao_vivo', 'drag_show', 'karaoke'];
// 09/12/2026 (modelo Netflix) — estas caixas viraram conteúdo direto na Home: Hoje e Em Alta são fileiras de cartazes,
// Experiências é um banner com pílulas. As outras caixas (se a equipe ligar) continuam na grade.
const CAIXAS_VIRARAM_FILEIRA = ['hoje', 'em-alta', 'experiencia'];
// Fileira Em Alta da Home: só rolê (bares, festas, comer, cultura e Trip). Serviços ganham fileira própria depois.
const CATEGORIAS_EM_ALTA = ['lugares', 'eventos', 'gastronomia', 'cultura', 'turismo'];
// Nome curto da categoria no cartaz da fileira (o nome completo não cabe).
const ETIQUETA_CATEGORIA: Record<string, string> = { lugares: 'Bares', eventos: 'Festas', gastronomia: 'Comer', servicos: 'Serviços', turismo: 'Trip', beleza: 'Beleza',
  cultura: 'Cultura', artistas: 'Artistas', saude: 'Saúde', produtos: 'Moda', mais18: '18+', educacao: 'Educação' };
const CHAVES_PATROCINIO_HOME = ['hoje', 'em-alta', 'experiencia'].flatMap((p) => [1, 2, 3, 4, 5, 6].map((n) => `${p}-${n}`));

const BANNERS_PRINCIPAIS = [
  {
    id: 'b1',
    tag: 'banner.fundadorTag',
    titulo: 'banner.fundadorTitulo',
    sub: 'banner.fundadorSub',
    cta: 'banner.fundadorCta',
    cor: '#FFD54F',
    icone: 'award',
    route: '/category/destaques',
  },
  {
    id: 'b2',
    tag: 'banner.seloTag',
    titulo: 'banner.seloTitulo',
    sub: 'banner.seloSub',
    cta: 'banner.seloCta',
    cor: '#E1306C',
    icone: 'check-circle',
    route: '/experience/Selo%20Dicas%20LGBT%2B',
  },
  {
    id: 'b3',
    tag: 'banner.cupomTag',
    titulo: 'banner.cupomTitulo',
    sub: 'banner.cupomSub',
    cta: 'banner.cupomCta',
    cor: '#B39DDB',
    icone: 'percent',
    route: '/coupons',
  },
];

// Quadrados do topo (Membros Fundadores e patrocinados).
const TOPO_TILE = 148;
const TOPO_GAP = 10;

const AVATAR = 36;
const AVATAR_ANEL = 42;
const AVATAR_GAP = 10;
const VELOCIDADE_PX_S = 28;

// Rodada 79 — faixa de locais premium: avatares redondos com anel dourado
// passando devagar, em círculo contínuo (a lista se repete até preencher a
// largura, então nunca sobra espaço vazio). Sem texto. Toque abre o local; o
// nome fica só como rótulo de acessibilidade.
function FaixaPremium({
  itens,
  onAbrir,
}: {
  itens: { id: string; nome: string; imagem: string; ehLogo: boolean }[];
  onAbrir: (id: string) => void;
}) {
  const { width } = useWindowDimensions();
  const passo = AVATAR_ANEL + AVATAR_GAP;
  const larguraLista = itens.length * passo;
  // A faixa vai de borda a borda da tela; os avatares começam 16 px da borda esquerda.
  const disponivel = Math.min(width, 600);
  const copias = Math.max(2, Math.ceil((disponivel + larguraLista + 16) / larguraLista));
  const x = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    x.setValue(16);
    const anim = Animated.loop(
      Animated.timing(x, {
        toValue: 16 - larguraLista,
        duration: Math.round((larguraLista / VELOCIDADE_PX_S) * 1000),
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    anim.start();
    return () => anim.stop();
  }, [larguraLista, x]);

  const lista = Array.from({ length: copias }, () => itens).flat();
  return (
    <View style={styles.faixaPremiumFundo}>
      <FundoFaixaPremium />
      <Animated.View style={{ flexDirection: 'row', width: lista.length * passo, transform: [{ translateX: x }] }}>
        {lista.map((l, i) => (
          <TouchableOpacity
            key={`${l.id}-${i}`}
            activeOpacity={0.85}
            onPress={() => onAbrir(l.id)}
            accessibilityRole="button"
            accessibilityLabel={l.nome}
            style={styles.avatarAnel}
          >
            <View style={[styles.avatarMiolo, l.ehLogo && { backgroundColor: '#FFFFFF' }]}>
              <Image
                source={{ uri: l.imagem }}
                style={l.ehLogo ? { width: '78%', height: '78%' } : { width: '100%', height: '100%' }}
                resizeMode={l.ehLogo ? 'contain' : 'cover'}
              />
            </View>
          </TouchableOpacity>
        ))}
      </Animated.View>
    </View>
  );
}

// Faixa "Hoje · 14h · …" da Home: desligada a pedido da Andrea (out/2026). Para voltar, troque para true.
const MOSTRAR_FAIXA_HOJE = false;
// 14/12/2026 — Home nova (proposta aprovada no desenho "Home do Dicas: nova proposta"): faixa fina do Carnaval, categorias em círculo,
// Em alta em cartões largos com nota real e benefício. Por enquanto só no Expo Go (modo de desenvolvimento) para a Andrea decidir os ajustes;
// publicar não muda nada para o público. Para lançar: troque por `true`.
const HOME_NOVA = true; // 14/12/2026: aprovada pela Andrea no Expo Go e liberada para todos

// Enquanto não há premium suficiente: faixa fina com o que acontece hoje,
// trocando sozinha a cada 4 s (esmaece de um item para o outro).
function FaixaHoje({
  itens,
  onAbrir,
}: {
  itens: { chave: string; rota: string; texto: string }[];
  onAbrir: (rota: string) => void;
}) {
  const [i, setI] = useState(0);
  const opac = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    setI(0);
    if (itens.length < 2) return;
    const timer = setInterval(() => {
      Animated.timing(opac, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => {
        setI((a) => (a + 1) % itens.length);
        Animated.timing(opac, { toValue: 1, duration: 220, useNativeDriver: true }).start();
      });
    }, 4000);
    return () => clearInterval(timer);
  }, [itens, opac]);
  const atual = itens[i % itens.length];
  if (!atual) return null;
  return (
    <TouchableOpacity
      style={styles.faixaHoje}
      activeOpacity={0.85}
      onPress={() => onAbrir(atual.rota)}
      accessibilityRole="button"
      accessibilityLabel={atual.texto}
    >
      <Feather name="zap" size={15} color={COLORS.pink} />
      <Animated.Text style={[styles.faixaHojeTexto, { opacity: opac }]} numberOfLines={1}>{atual.texto}</Animated.Text>
      <Feather name="chevron-right" size={16} color={COLORS.textSecondary} />
    </TouchableOpacity>
  );
}

interface LocalCard {
  id: string;
  nome: string;
  categoria: string;
  bairro: string | null;
  // Rodada 57 — "bairro para exibir" (portal, dashboard/perfil e admin):
  // texto opcional, só de apresentação, pra quando o bairro oficial não é
  // o nome que o público reconhece (exemplo da Andrea: "Augusta" em vez
  // de "Consolação"). NUNCA usado pra geocodificação — só troca o texto
  // mostrado. Ver bairroExibicao() abaixo.
  bairro_exibicao: string | null;
  cidade: string;
  instagram: string | null;
  foto_capa_url: string | null;
  logo_url?: string | null;
  // Rodada 56 — bug reportado pela Andrea: cards de destaque (Selo Dicas,
  // Em Alta) ficavam sem foto nenhuma quando o parceiro só tinha subido
  // fotos na galeria (recurso premium, dashboard/perfil) mas nunca
  // preencheu especificamente a "foto de capa" (foto_capa_url, campo
  // separado, opcional). Cai aqui pra servir de reserva — ver
  // fotoDestaqueUrl() abaixo.
  galeria_fotos: string[] | null;
  rating_media: number;
  rating_total: number;
  plano_destaque: 'basico' | 'destaque' | 'vip';
  destaque_secao_fixada: string | null;
  destaque_secoes: string[] | null;
  destaque_ate: string | null;
  plano_comercial: string | null;
  plano_comercial_status: string | null;
  horario_funcionamento?: Record<string, any> | null;
}

// Rodada 56 — foto de capa com reserva na galeria: todo plano pode
// preencher foto_capa_url (é o campo "básico", sempre visível — ver
// comentário equivalente em business/[id].tsx), mas na prática muita
// gente só sobe fotos pela galeria (só Premium/Fundador tem esse upload,
// dashboard/perfil) e esquece de definir a capa separadamente. Sem essa
// reserva, o card de destaque fica com o fundo vazio mesmo o local tendo
// fotos de verdade cadastradas — foi exatamente o caso da "Vezpa Bar &
// Rooftop" depois do reset da Rodada 55. Não fura o limite de quem paga:
// galeria_fotos só vem preenchida pra quem já tem/teve o upload de
// galeria liberado (premium/fundador), então essa reserva nunca aparece
// pra local freemium que nunca teve acesso a esse upload.
function fotoDestaqueUrl(item: Pick<LocalCard, 'foto_capa_url' | 'galeria_fotos'>): string | null {
  return item.foto_capa_url || item.galeria_fotos?.[0] || null;
}

// Rodada 57 — mesmo padrão de fotoDestaqueUrl acima: "bairro para exibir"
// (bairro_exibicao) é opcional, então cai pro bairro oficial e, por
// último, pra cidade — igual o fallback que já existia inline em cada
// card (`item.bairro || item.cidade`), só que priorizando o texto de
// exibição quando o local tiver preenchido um.
function bairroExibicao(item: Pick<LocalCard, 'bairro_exibicao' | 'bairro' | 'cidade'>): string {
  return item.bairro_exibicao || item.bairro || item.cidade;
}

function normalizarCidade(c?: string | null): string {
  return (c || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
}

interface EventoHoje {
  id: string;
  titulo: string;
  data_inicio: string;
  locais: { nome: string; bairro: string | null; bairro_exibicao: string | null; cidade?: string | null } | null;
  foto_capa_url?: string | null;
}

interface LocalTurismo {
  id: string;
  nome: string;
  categoria: string;
  subcategoria: string | null;
  descricao: string | null;
  plano_destaque: 'basico' | 'destaque' | 'vip';
  destaque_secao_fixada: string | null;
  destaque_secoes: string[] | null;
  destaque_ate: string | null;
  plano_comercial: string | null;
  plano_comercial_status: string | null;
}

export default function HomeScreen() {
  useRastrearTela('home');
  const router = useRouter();
  // 03/12/2026 (Andrea: "Como usar o app não funciona") — o guia rápido não estava montado na Home.
  // Conta › Ajuda › "Como usar o app" abre a Home com ?tour=1; na primeira visita ele abre sozinho.
  const { tour } = useLocalSearchParams<{ tour?: string }>();
  const [tourVez, setTourVez] = useState(0);
  useEffect(() => { if (tour) setTourVez((v) => v + 1); }, [tour]);
  const alvoBusca = useAlvoTour('busca');
  const alvoCategorias = useAlvoTour('categorias');
  const insets = useSafeAreaInsets();
  const { user, session } = useAuth();
  useEffect(() => {
    let vivo = true;
    const meta = ((user as any)?.user_metadata || {}) as Record<string, string>;
    const doMeta = meta.display_name || meta.full_name || '';
    if (doMeta) { setNomeCurto(doMeta.trim().split(/\s+/)[0]); return; }
    if (!user?.id) { setNomeCurto(''); return; }
    void supabase.from('profiles').select('display_name').eq('id', user.id).maybeSingle().then(({ data }) => {
      const n = ((data as any)?.display_name || '').trim();
      if (vivo) setNomeCurto(n ? n.split(/\s+/)[0] : '');
    });
    return () => { vivo = false; };
  }, [user?.id]);
  useFocusEffect(useCallback(() => {
    let vivo = true;
    void lerUltimasCasas().then(async (ids) => {
      if (!ids.length) { if (vivo) setUltimas([]); return; }
      const { data } = await supabase.from('locais').select('id, nome, logo_url, foto_capa_url').in('id', ids).eq('status', 'aprovado');
      const porId = new Map(((data as any[]) || []).map((l) => [l.id, l]));
      if (vivo) setUltimas(ids.map((i) => porId.get(i)).filter(Boolean).slice(0, 8) as any);
    });
    return () => { vivo = false; };
  }, []));
  const { t, idioma, proximoIdioma } = useI18n();
  const { anuncios: anunciosApp, aoExibir: aoExibirBanner } = useAnunciosApp('home');
  // Rodada 144 — carrosséis extras da Home, criados em Banners e parceiros (só aparecem quando têm banner).
  const { anuncios: anunciosC3, aoExibir: aoExibirC3 } = useAnunciosApp('home_c3');
  const { anuncios: anunciosC4, aoExibir: aoExibirC4 } = useAnunciosApp('home_c4');
  const idiomaAtual = IDIOMAS.find((i) => i.code === idioma) || IDIOMAS[0];
  const { width: larguraTela } = useWindowDimensions();
  // 6 categorias cabem inteiras e a 7ª aparece pela metade (+ seta): fica claro que há mais ao lado.
  const larguraCat = Math.floor((larguraTela - 16 - 5 * 4) / 6.35);
  const [catRolou, setCatRolou] = useState(false);
  const [catsAbertas, setCatsAbertas] = useState(false);
  // 12/12/2026 — categorias em no máximo 2 fileiras; o que passar de 10 rola para o lado, com setinha.
  const refCats = useRef<ComponentRef<typeof ScrollView>>(null);
  const [rolCats, setRolCats] = useState({ x: 0, conteudo: 0, visivel: 0 });
  const [breveAberto, setBreveAberto] = useState(false);
  // 02/12/2026 — primeiro nome para a saudação e "Últimas casas" (guardadas no aparelho ao abrir uma casa).
  const [nomeCurto, setNomeCurto] = useState<string>('');
  const [ultimas, setUltimas] = useState<{ id: string; nome: string; logo_url: string | null; foto_capa_url: string | null }[]>([]);
  // 01/12/2026 — grade de 4 por linha: largura útil (tela - 16 de cada lado) dividida por 4.
  const larguraGrade = Math.floor((larguraTela - 24) / 5); // 12/12/2026: 5 categorias por fileira (antes 4), mais juntas
  const local = useCidadeAtual();
  const scrollYHome = useRef(new Animated.Value(0)).current; // 12/12/2026: o fundo da cidade rola junto com a tela
  // 02/12/2026 — cidade pequena (poucos lugares, ex.: Goiânia com 1): a Home lista "Em <cidade>" todos os lugares,
  // porque eles podem estar em categorias que não aparecem nos ícones (ex.: Cultura) ou sem foto (fora do Em Alta).
  // Cidade grande (mais de LIMITE_LISTA_CIDADE lugares) não mostra a lista: as categorias e caixas dão conta.
  const LIMITE_LISTA_CIDADE = 20;
  const [locaisCidade, setLocaisCidade] = useState<{ id: string; nome: string; categoria: string; bairro: string | null; foto_capa_url: string | null; logo_url: string | null }[]>([]);
  useEffect(() => {
    let vivo = true;
    if (!local.cidade) { setLocaisCidade([]); return; }
    (supabase.from('locais') as any)
      .select('id, nome, categoria, bairro, foto_capa_url, logo_url')
      .eq('status', 'aprovado').ilike('cidade', local.cidade).order('nome').limit(LIMITE_LISTA_CIDADE + 1)
      .then((r: any) => { if (vivo) setLocaisCidade(r.error || !r.data || r.data.length > LIMITE_LISTA_CIDADE ? [] : r.data); }, () => {});
    return () => { vivo = false; };
  }, [local.cidade]);
  const [escolherAberto, setEscolherAberto] = useState(false);

  const [busca, setBusca] = useState('');
  const [favoritos, setFavoritos] = useState<string[]>([]);

  const [emAltaPool, setEmAltaPool] = useState<LocalCard[]>([]);
  const [aprovadosHome, setAprovadosHome] = useState<LocalCard[]>([]);
  const [servicosPool, setServicosPool] = useState<LocalCard[]>([]);
  const [emAltaPoolTodos, setEmAltaPoolTodos] = useState<LocalCard[]>([]);
  // 14/12/2026 — produtora de festa (categoria eventos) só entra no Em alta com festa aprovada nos próximos 30 dias;
  // o cartão mostra o flyer dessa próxima festa e a data. Antes entrava qualquer uma com foto (ex.: flyer de festa que já passou).
  const [proximasFestas, setProximasFestas] = useState<Record<string, { id: string; data: string; foto: string | null }>>({});
  useEffect(() => {
    let vivo = true;
    const agora = new Date();
    const ate = new Date(agora.getTime() + 30 * 86400000);
    void supabase.from('eventos').select('id, local_id, data_inicio, data_fim, foto_capa_url, capa_url').eq('status', 'aprovado')
      .not('local_id', 'is', null).gte('data_inicio', new Date(agora.getTime() - 12 * 3600000).toISOString()).lte('data_inicio', ate.toISOString())
      .order('data_inicio').then(({ data }) => {
        if (!vivo || !data) return;
        const mapa: Record<string, { id: string; data: string; foto: string | null }> = {};
        for (const e of data as any[]) {
          const fim = e.data_fim ? new Date(e.data_fim).getTime() : new Date(e.data_inicio).getTime() + 8 * 3600000;
          if (fim < agora.getTime()) continue; // já acabou
          if (!mapa[e.local_id]) mapa[e.local_id] = { id: e.id, data: e.data_inicio, foto: e.foto_capa_url || e.capa_url || null };
        }
        setProximasFestas(mapa);
      }, () => {});
    return () => { vivo = false; };
  }, []);
  const [cfgRodizio, setCfgRodizio] = useState<ConfigRodizio>(CONFIG_RODIZIO_PADRAO);
  // Rodada 47 — criado como "Selo Dicas LGBT+", seção própria com
  // curadoria editorial da Andrea. Rodada 56 (3ª rodada de ajuste) —
  // ela pediu pra trocar de lugar com "Destaque da Semana": o Selo
  // Dicas virou banner no topo (ao lado de Membro Fundador, mesmo
  // padrão de selo/conquista — ver BANNERS_PRINCIPAIS), e esta seção
  // (ANTES até de "Em Alta") passou a mostrar quem tem
  // deveExibirGlow(item) = true — exatamente quem já ganha a borda/selo
  // dourado "DESTAQUE" nos cards de "Em Alta" (quem paga premium/
  // fundador automaticamente, OU quem a Andrea marcou manualmente com
  // destaque_secoes: ['destaque'] no /admin) — não precisa de consulta
  // nova ao banco, é derivado dos mesmos dados já buscados pra "Em
  // Alta" (emAltaRes) logo abaixo.
  const [destaqueSemana, setDestaqueSemana] = useState<LocalCard[]>([]);
  const [agendaHojeTodas, setAgendaHoje] = useState<EventoHoje[]>([]);
  // Dez/2026 — "Hoje em <cidade>" só mostra o que é da cidade do usuário.
  // Cidade conhecida e sem evento → lista vazia (a seção some). Cidade
  // desconhecida (web, sem permissão) → mostra tudo, como antes.
  const agendaHoje = useMemo(() => {
    const alvo = normalizarCidade(local.cidade);
    if (!alvo) return agendaHojeTodas;
    return agendaHojeTodas.filter((e) => normalizarCidade(e.locais?.cidade) === alvo);
  }, [agendaHojeTodas, local.cidade]);
  // 03/12/2026 (Andrea) — "Hoje em <cidade>" com menos de 10 festas completa com a agenda dos bares de hoje
  // (dia com flyer; se a casa não preencheu o dia, o cartaz da semana). Ordem: Fundador/Premium → Intermediário → demais.
  type AgendaHojeBar = { id: string; local_id: string; titulo: string; foto_url: string | null; horario?: string | null; tipo?: string | null; data?: string | null; dia_semana: number;
    locais: { nome: string; cidade: string | null; plano_comercial?: string | null; plano_comercial_status?: string | null } | null };
  const [baresHojeTodos, setBaresHoje] = useState<AgendaHojeBar[]>([]);
  useEffect(() => {
    let vivo = true;
    (async () => {
      const hoje = new Date();
      const p2 = (n: number) => String(n).padStart(2, '0');
      const chave = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
      const seg = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - ((hoje.getDay() + 6) % 7));
      const { data, error } = await (supabase.from('agenda_semanal') as any)
        .select('id, local_id, dia_semana, titulo, foto_url, data, tipo, horario, locais(nome, cidade, plano_comercial, plano_comercial_status)')
        .eq('ativo', true)
        .not('foto_url', 'is', null)
        .or(`and(data.is.null,dia_semana.eq.${hoje.getDay()}),data.eq.${chave(hoje)},and(tipo.eq.semana,data.eq.${chave(seg)})`)
        .limit(200);
      if (!vivo || error || !data) return;
      const lista = data as AgendaHojeBar[];
      const doDia = lista.filter((a) => a.tipo !== 'semana');
      // datado vence o fixo da mesma casa; cartaz da semana só para casa sem o dia preenchido
      const datados = doDia.filter((a) => a.data === chave(hoje));
      const fixos = doDia.filter((a) => !a.data && !datados.some((x) => x.local_id === a.local_id));
      const dia = [...datados, ...fixos];
      const cartazes = lista.filter((a) => a.tipo === 'semana' && !dia.some((x) => x.local_id === a.local_id));
      const nivel = (a: AgendaHojeBar) => (a.locais?.plano_comercial_status !== 'ativo' ? 2 : a.locais?.plano_comercial === 'fundador' || a.locais?.plano_comercial === 'premium' ? 0 : a.locais?.plano_comercial === 'intermediario' ? 1 : 2);
      const giro = Math.floor(Date.now() / 600000);
      const ordenar = (l: AgendaHojeBar[]) => [0, 1, 2].flatMap((n) => {
        const g = l.filter((a) => nivel(a) === n).sort((x, y) => x.local_id.localeCompare(y.local_id));
        const i = g.length ? giro % g.length : 0;
        return [...g.slice(i), ...g.slice(0, i)];
      });
      // 17/12/2026 (Andrea): "Hoje" só com o que é de hoje; o cartaz da semana fica na página da casa.
      void cartazes;
      setBaresHoje(ordenar(dia));
    })();
    return () => { vivo = false; };
  }, []);
  const LIMITE_HOJE = 10;
  const ABERTO_ATE = 15;
  const baresHoje = useMemo(() => {
    // 12/12/2026 (Andrea): no dia do evento, Fundador/Premium SEMPRE sobem na Home, mesmo com a lista cheia de festas.
    // Os demais só completam o que sobrar do limite.
    const alvo = normalizarCidade(local.cidade);
    const daCidade = alvo ? baresHojeTodos.filter((a) => normalizarCidade(a.locais?.cidade) === alvo) : baresHojeTodos;
    const topo = (a: AgendaHojeBar) => a.locais?.plano_comercial_status === 'ativo' && (a.locais?.plano_comercial === 'fundador' || a.locais?.plano_comercial === 'premium');
    const dosTopo = daCidade.filter(topo);
    // 17/12/2026 (Andrea) — lançamento: enquanto a cidade tiver até ABERTO_ATE bares com flyer no dia, TODOS entram
    // (Fundador/Premium primeiro, os demais revezando a cada 10 min). Acima disso volta o limite de antes.
    if (daCidade.length <= ABERTO_ATE) return [...dosTopo, ...daCidade.filter((a) => !topo(a))];
    const vagas = Math.max(0, LIMITE_HOJE - agendaHoje.length - dosTopo.length);
    return [...dosTopo, ...daCidade.filter((a) => !topo(a)).slice(0, vagas)];
  }, [baresHojeTodos, agendaHoje.length, local.cidade]);

  // Rodada 44 — locais fixados manualmente em "O que fazer hoje" pelo
  // /admin (destaque_secoes contém 'hoje'), além dos eventos automáticos
  // de hoje já buscados acima. Ver estaFixadoParaHoje em lib/destaque.ts.
  const [locaisHojeTodos, setLocaisHoje] = useState<LocalCard[]>([]);
  const locaisHoje = useMemo(() => {
    const alvo = normalizarCidade(local.cidade);
    if (!alvo) return locaisHojeTodos;
    return locaisHojeTodos.filter((l: any) => normalizarCidade(l.cidade) === alvo);
  }, [locaisHojeTodos, local.cidade]);
  const [dicasTrip, setDicasTrip] = useState<LocalTurismo[]>([]);
  // Rodada 56 (4ª rodada) — logos dos locais com o selo "Membro Fundador"
  // (local_badges.rotulo ilike '%fundador%'), pro banner de topo (ver
  // comentário na renderização, seção BANNERS PRINCIPAIS). Mesmo
  // mecanismo/consulta já usado em experience/[tag].tsx (branch
  // ehFundador) — aqui só id/nome/foto pra desenhar avatares pequenos.
  const [fundadorLogos, setFundadorLogos] = useState<
    { id: string; nome: string; foto_capa_url: string | null; logo_url: string | null }[]
  >([]);
  // Rodada 57 — arte de marketing GLOBAL do banner "Membro Fundador"
  // (config chave/valor, migration 030 — ver admin/page.tsx, seção "Arte
  // de marketing"). Opcional: null enquanto a Andrea não subir nada, e o
  // banner continua no visual padrão de sempre (ver mostrarLogos/
  // BANNERS_PRINCIPAIS abaixo).
  const [bannerFundadorArteUrl, setBannerFundadorArteUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [abertosAgora, setAbertosAgora] = useState<LocalCard[]>([]);
  type DestaqueTopo = { id: string; nome: string; foto: string | null; bairro: string; tipo: 'fundador' | 'patrocinado' | 'outro'; ehLogo?: boolean; cidade?: string | null };
  // Fixos do topo: Membros Fundadores + patrocinados (destaque_secoes 'patrocinado').
  const [topoPrioritarios, setTopoPrioritarios] = useState<DestaqueTopo[]>([]);
  // Rodízio por horário: a cada intervalo (padrão 1 h) aparece um novo grupo de 6.
  const slotRodizio = useSlotHora(cfgRodizio.intervaloMin);
  // Rodada 77 — o topo é FIXO: fundadores sempre aparecem (ordem muda uma vez
  // por dia; se passarem do limite, o grupo avança por dia) e os patrocinados
  // marcados no /admin ficam depois. Quem não paga não entra aqui: vai para o
  // bloco "Em alta agora", logo abaixo, que gira por horário.
  const destaquesTopo = useMemo(() => {
    const fundadores = topoPrioritarios.filter((d) => d.tipo === 'fundador');
    const patrocinados = topoPrioritarios.filter((d) => d.tipo !== 'fundador');
    return [...blocoFixoDiario(fundadores, cfgRodizio.fundadoresMax), ...patrocinados];
    // slotRodizio entra na lista só para recalcular quando o dia virar com o app aberto
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topoPrioritarios, cfgRodizio.fundadoresMax, slotRodizio]);
  const [ofertasHora, setOfertasHora] = useState<Record<string, { oferta: string; botao: string }>>({});
  // Ofertas do bloco "Destaques" (RLS já esconde as vencidas). Falha = sem oferta.
  useEffect(() => {
    let vivo = true;
    supabase
      .from('destaque_hora_ofertas')
      .select('local_id, oferta, botao, oferta_ate')
      .then(({ data, error }) => {
        if (!vivo || error || !data) return;
        const agora = Date.now();
        const mapa: Record<string, { oferta: string; botao: string }> = {};
        for (const r of data as any[]) {
          if (new Date(r.oferta_ate).getTime() > agora) mapa[r.local_id] = { oferta: r.oferta, botao: r.botao };
        }
        setOfertasHora(mapa);
      });
    return () => { vivo = false; };
  }, [slotRodizio]);
  // Logos dos Membros Fundadores para a faixa do pé da Home.
  const fundadoresFaixa = useMemo(
    () =>
      fundadorLogos
        .filter((f) => f.logo_url || f.foto_capa_url)
        .map((f) => ({ id: f.id, nome: formatarNome(f.nome), imagem: (f.logo_url || f.foto_capa_url) as string, ehLogo: !!f.logo_url })),
    [fundadorLogos]
  );
  // Bloco "Destaques": 1 parceiro pago por hora. Quem tem oferta válida
  // (destaque_hora_ofertas) tem prioridade; sem oferta, entra o rodízio dos
  // locais premium com imagem, fora do topo fixo (fundadores/patrocinados).
  const parceiroHora = useMemo<ParceiroHora | null>(() => {
    const fixos = new Set(topoPrioritarios.map((d) => d.id));
    const premium = aprovadosHome.filter((p) => !fixos.has(p.id) && ehPremiumAtivo(p) && temImagemParaFaixa(p));
    const comOferta = premium.filter((p) => ofertasHora[p.id]);
    const pool = (comOferta.length > 0 ? comOferta : premium).slice().sort((x, y) => x.id.localeCompare(y.id));
    if (pool.length === 0) return null;
    const l = pool[((slotRodizio % pool.length) + pool.length) % pool.length];
    const of = ofertasHora[l.id];
    const slugCat = l.categoria as keyof typeof CATEGORIAS;
    const rotulo = t(`cat.${l.categoria}`) === `cat.${l.categoria}` ? CATEGORIAS[slugCat]?.label ?? '' : t(`cat.${l.categoria}`);
    return {
      id: l.id,
      nome: formatarNome(l.nome),
      foto: (l.logo_url || fotoDestaqueUrl(l)) as string | null,
      ehLogo: !!l.logo_url,
      bairro: bairroExibicao(l),
      categoria: rotulo,
      oferta: of ? of.oferta : null,
      botao: of ? of.botao : 'ver_local',
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aprovadosHome, topoPrioritarios, slotRodizio, ofertasHora, t]);
  // Sem premium suficiente: "o que acontece hoje" (eventos de hoje, locais fixados
  // para hoje e lugares abertos agora), numa faixa fina.
  const itensHoje = useMemo(() => {
    const hora = (iso: string) => {
      const d = new Date(iso);
      const m = d.getMinutes();
      return `${d.getHours()}h${m ? String(m).padStart(2, '0') : ''}`;
    };
    const lista = [
      ...agendaHoje.map((e) => ({ chave: `e-${e.id}`, rota: `/evento/${e.id}`, texto: `${t('home.hojeLabel')} · ${hora(e.data_inicio)} · ${e.titulo}` })),
      ...locaisHoje.map((l) => ({ chave: `l-${l.id}`, rota: `/business/${l.id}`, texto: `${t('home.hojeLabel')} · ${formatarNome(l.nome)}` })),
      ...abertosAgora
        .filter((l) => categoriaMostraEndereco(l.categoria))
        .map((l) => ({ chave: `a-${l.id}`, rota: `/business/${l.id}`, texto: `${t('home.abertoAgora')} · ${formatarNome(l.nome)}` })),
    ];
    const vistos = new Set<string>();
    return lista.filter((i) => (vistos.has(i.chave) ? false : (vistos.add(i.chave), true))).slice(0, 6);
  }, [agendaHoje, locaisHoje, abertosAgora, t]);
  const emAlta = useMemo(
    () => rodizioHorario(cfgRodizio.completarEmAlta ? emAltaPoolTodos : emAltaPool, 'em_alta', slotRodizio, cfgRodizio.tamanho),
    [emAltaPool, emAltaPoolTodos, slotRodizio, cfgRodizio.tamanho, cfgRodizio.completarEmAlta]
  );
  // Serviços em destaque: mesmo rodízio por horário, só entre serviços/beleza/lojas.
  const servicosHora = useMemo(
    () => rodizioHorario(servicosPool, 'em_alta', slotRodizio, 6),
    [servicosPool, slotRodizio]
  );
  // Quadradinhos pequenos de fundadores/patrocinados, logo abaixo da busca.
  const fundadoresMini = useMemo(
    () =>
      destaquesTopo.map((d) => ({
        id: `${d.tipo}-${d.id}`,
        nome: d.nome,
        foto: d.foto,
        ehLogo: d.ehLogo,
        tipo: d.tipo,
        onPress: () => router.push(`/business/${d.id}` as any),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [destaquesTopo]
  );
  // Vitrine logo abaixo dos fundadores: o Museu e o Dicas Trip, no mesmo tamanho
  // dos banners de parceiros. O resto dos destaques (Em alta, Hoje, Top da semana…) já está nas
  // caixas mais abaixo, então não se repete aqui.
  // Comunicação dos Membros Fundadores (escrita pela equipe no /admin; migration 059).
  const [comFundadores, setComFundadores] = useState<Record<string, Comunicacao>>({});
  // 12 vagas "Banner Fundador N Home": os Membros Fundadores em ordem fixa; a Home mostra 4 por vez e troca a cada hora.
  // 03/12/2026 (Andrea, em Palmas via destaques de SP): os Fundadores da cidade da pessoa vêm primeiro;
  // os de outras cidades continuam (são parceiros nacionais), mas depois e com a cidade escrita na etiqueta.
  const fundadoresBanner = useMemo(() => {
    const alvo = normalizarCidade(local.cidade);
    const daCidade = (d: DestaqueTopo) => !!alvo && normalizarCidade(d.cidade || '') === alvo;
    return topoPrioritarios.filter((d) => d.tipo === 'fundador').slice()
      .sort((a, b) => (Number(daCidade(b)) - Number(daCidade(a))) || a.id.localeCompare(b.id))
      .slice(0, 12);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topoPrioritarios, local.cidade]);
  const slotFundador = useSlotHora(60);
  const ordemHome = useOrdemJusta('home:destaques');
  const idsFundTopo = useMemo(() => fundadoresBanner.map((d) => d.id).join(','), [fundadoresBanner]);
  useEffect(() => {
    let vivo = true;
    if (!idsFundTopo) { setComFundadores({}); return; }
    buscarComunicacao(idsFundTopo.split(',')).then((m) => { if (vivo) setComFundadores(m); });
    return () => { vivo = false; };
  }, [idsFundTopo]);

  // Destaques do topo (mesmo tamanho dos banners de parceiros): Museu, Dicas Trip e os Membros
  // Fundadores girando — cada fundador com a frase que a equipe de comunicação escreveu para ele.
  // Institucionais que também são Membros Fundadores: o Museu da Diversidade e o "Viaje pelo Brasil" (Dicas Trip).
  // Ficam sempre no começo do banner do topo.
  // Rodada 144 — Caixas da Home editáveis no /admin (tabela home_caixas, migration 097): nome, ícone, cores, ordem,
  // ocultar e caixas novas (curadoria: locais com 'caixa:<chave>' em destaque_secoes; link: categoria, rota ou site).
  // Sem a tabela (ou vazia), ficam as 6 caixas de sempre.
  type CaixaDB = { chave: string; titulo: string; icone: string; cor1: string; cor2: string; ordem: number; ativo: boolean; tipo: 'padrao' | 'curadoria' | 'link'; destino: string | null; traducoes: Record<string, { titulo?: string }> | null };
  const [caixasDB, setCaixasDB] = useState<CaixaDB[] | null>(null);
  useEffect(() => {
    supabase.from('home_caixas').select('chave, titulo, icone, cor1, cor2, ordem, ativo, tipo, destino, traducoes')
      .then(({ data, error }) => setCaixasDB(error || !data || data.length === 0 ? null : (data as CaixaDB[])), () => setCaixasDB(null));
  }, []);
  // Títulos e cores que as 6 caixas tinham antes do design nov/2026 (ainda gravados em home_caixas). Enquanto o /admin
  // não for editado, a caixa com o valor antigo mostra o novo (Para você, Hoje na cidade, Hits da semana e os degradês
  // por categoria). Se a equipe trocar nome ou cor no /admin, vale o que ela escolheu.
  const TITULO_PADRAO_PT: Record<string, string> = { 'em-alta': 'Em Alta', recomendados: 'Recomendados', hoje: 'O que fazer hoje', semana: 'Top da semana', experiencia: 'Experiências', servicos: 'Serviços' };
  const CORES_ANTIGAS: Record<string, string> = { 'em-alta': '#CC7A0A|#9A4A0A', recomendados: '#0DA372|#0E7490', hoje: '#C026A3|#6D3FD1', semana: '#F2692A|#C42660', experiencia: '#0A8FD0|#7048B8', servicos: '#0F9F90|#5558E3' };
  type CaixaHome = { tipo: string; titulo: string; icone: string; degrade: [string, string]; meio?: string; qtd: number; rota: string };
  const montarCaixas = (padrao: CaixaHome[]): CaixaHome[] => {
    if (!caixasDB) return padrao;
    const rotaDe = (c: CaixaDB) => {
      if (c.tipo === 'curadoria') return `/secao/caixa-${c.chave}`;
      const d = (c.destino || '').trim();
      if (d.startsWith('categoria:')) return `/category/${d.slice(10)}`;
      return d || '/(tabs)';
    };
    return caixasDB
      .filter((c) => c.ativo)
      .sort((x, y) => x.ordem - y.ordem)
      .map((c) => {
        const base = padrao.find((p) => p.tipo === c.chave);
        if (c.tipo === 'padrao' && !base) return null; // ex.: Serviços sem nenhum serviço cadastrado
        const tr = idioma !== 'pt' ? c.traducoes?.[idioma]?.titulo : undefined;
        const titulo = tr || (base && c.titulo === TITULO_PADRAO_PT[c.chave] ? base.titulo : c.titulo);
        const corAntiga = `${c.cor1}|${c.cor2}`.toUpperCase() === (CORES_ANTIGAS[c.chave] || '').toUpperCase();
        return {
          tipo: c.chave, titulo, icone: c.icone || base?.icone || 'star',
          degrade: (corAntiga && base ? base.degrade : [c.cor1, c.cor2]) as [string, string], meio: corAntiga && base ? base.meio : undefined, qtd: base?.qtd ?? 0,
          rota: c.tipo === 'padrao' && base ? base.rota : rotaDe(c),
        };
      })
      .filter(Boolean) as CaixaHome[];
  };

  // Rodada 143 — cartões institucionais do topo editáveis no /admin (Mapa do app → Topo da Home): adicionar, editar,
  // ordenar e excluir. Ficam em banners_app com a tela 'home_topo' (ordem = campo peso). Sem nenhum cartão salvo, o app
  // mostra os dois padrões (Museu e Dicas Trip).
  type TopoDB = { id: string; chave: string | null; tag: string | null; titulo: string | null; cta: string | null; cor: string | null; destino: string | null; ativo: boolean; peso: number | null; icone: string | null; traducoes: Record<string, { tag?: string; titulo?: string; cta?: string }> | null };
  const [topoDB, setTopoDB] = useState<TopoDB[] | null>(null);
  // Ordem das categorias (Modo equipe › Vitrine › Ordenar). Sem nada salvo, a ordem padrão.
  const [ordemGrade, setOrdemGrade] = useState(ORDEM_GRADE);
  useFocusEffect(useCallback(() => {
    supabase.from('app_config').select('chave, valor').in('chave', [CHAVE_ORDEM_HOME, CHAVE_ESTADO_CATEGORIAS])
      .then(({ data }) => {
        const m = Object.fromEntries(((data as any[]) || []).map((x) => [x.chave, x.valor]));
        if (m[CHAVE_ORDEM_HOME]) setOrdemGrade(aplicarOrdemHome(m[CHAVE_ORDEM_HOME]));
        setEstadosCat(lerEstadosCategorias(m[CHAVE_ESTADO_CATEGORIAS]));
      }, () => {});
  }, []));
  // Aparece / Em breve / Oculta (Modo equipe › Vitrine › categoria). Sem nada salvo, o padrão do código.
  const [estadosCat, setEstadosCat] = useState<Record<string, EstadoCategoria>>({});
  // 07/12/2026 — categorias da Home só com o que existe na cidade da pessoa (Dicas Trip sempre aparece).
  // null = cidade desconhecida (sem localização): mostra todas, como antes.
  const [catsNaCidade, setCatsNaCidade] = useState<Set<string> | null>(null);
  useEffect(() => {
    const alvo = normalizarCidade(local.cidade);
    if (!alvo) { setCatsNaCidade(null); return; }
    let vivo = true;
    (async () => {
      const [lc, ev] = await Promise.all([
        supabase.from('locais').select('categoria, cidade, atendimento_tipo, plano_comercial, plano_comercial_status').eq('status', 'aprovado').limit(5000),
        supabase.from('eventos').select('id, locais!inner(cidade)').eq('status', 'aprovado').gte('data_inicio', new Date(Date.now() - 6 * 36e5).toISOString()).limit(500),
      ]);
      if (!vivo) return;
      const presentes = new Set<string>(['turismo']);
      for (const l of ((lc.data as any[]) || [])) {
        const naCidade = normalizarCidade(l.cidade) === alvo;
        if (naCidade || l.atendimento_tipo === 'online') presentes.add(l.categoria);
        if (naCidade && l.plano_comercial === 'fundador' && (l.plano_comercial_status ?? 'ativo') === 'ativo') presentes.add('__destaques');
      }
      if (((ev.data as any[]) || []).some((e) => normalizarCidade(e.locais?.cidade) === alvo)) presentes.add('__festas');
      setCatsNaCidade(presentes);
    })().catch(() => vivo && setCatsNaCidade(null));
    return () => { vivo = false; };
  }, [local.cidade]);
  const temNaCidade = (slug: string) => {
    if (!catsNaCidade || slug === 'turismo') return true;
    if (slug === 'destaques') return catsNaCidade.has('__destaques');
    if (slug === 'festas') return catsNaCidade.has('__festas') || catsNaCidade.has('lugares');
    const real = (CATEGORIAS as any)[slug]?.categoriaReal;
    return !real || catsNaCidade.has(real);
  };
  const emBreveCat = (cat: { slug: string; emBreve?: boolean }) => (estadosCat[cat.slug] ? estadosCat[cat.slug] === 'breve' : emBreveHome(cat));
  useFocusEffect(useCallback(() => {
    supabase.from('banners_app').select('id, chave, tag, titulo, cta, cor, destino, ativo, peso, icone, traducoes, telas').contains('telas', ['home_topo'])
      .then(({ data, error }) => setTopoDB(error ? null : ((data as TopoDB[]) || [])), () => setTopoDB(null));
  }, []));
  const abrirDestinoTopo = (d: string) => {
    const x = (d || '').trim();
    if (x.startsWith('http')) Linking.openURL(x).catch(() => {});
    else if (x.startsWith('local:')) router.push(`/business/${x.slice(6)}` as any);
    else if (x.startsWith('/')) router.push(x as any);
  };
  const anunciosInstitucionais = useMemo<Anuncio[]>(() => {
    const padrao: Anuncio[] = [
      {
        id: 'museu', chave: 'museu', tag: t('home.anuncioMuseuTag'), titulo: t('home.anuncioMuseuTitulo'), cta: t('home.anuncioMuseuCta'),
        icone: 'book-open', cor: '#6D28D9', degrade: ['#6D28D9', '#DB2777'], onPress: () => router.push('/apoiador/museu-diversidade' as any),
      },
      {
        id: 'trip', chave: 'trip', tag: t('home.anuncioTripTag'), titulo: t('home.anuncioTripTitulo'), cta: t('home.anuncioTripCta'),
        icone: 'compass', cor: '#10B981', degrade: ['#10B981', '#0E7490'], onPress: () => router.push('/(tabs)/tourism' as any),
      },
    ];
    // 12/12/2026 — o público só enxerga linhas ligadas (RLS de banners_app). Lista vazia = a equipe desligou tudo,
    // não "sem cartões salvos": só usa os padrões quando a consulta falhou (null) ou antes de carregar.
    if (!topoDB) return padrao;
    return topoDB
      .filter((r) => r.ativo && (r.titulo || '').trim())
      .sort((x, y) => (x.peso ?? 0) - (y.peso ?? 0))
      .map((r) => {
        const tr = (idioma !== 'pt' && r.traducoes?.[idioma]) || {};
        const cor = r.cor || '#6D28D9';
        const segunda = r.chave === 'topo_trip' ? '#0E7490' : '#DB2777';
        return {
          id: `topo-${r.id}`, chave: `topo-${r.id}`,
          tag: tr.tag || r.tag || '', titulo: tr.titulo || r.titulo || '', cta: tr.cta || r.cta || 'Conhecer',
          icone: (r.icone || 'star') as Anuncio['icone'], cor, degrade: [cor, segunda] as [string, string],
          onPress: () => abrirDestinoTopo(r.destino || ''),
        } as Anuncio;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, topoDB, idioma]);

  // Banners dos Fundadores na Home: 12 vagas, 4 por vez, a janela avança a cada hora. Vaga sem fundador aparece escrita
  // ("Banner Fundador 5 Home") só em demonstração (lib/demo.ts).
  const bannersFundadorHora = useMemo<Anuncio[]>(() => {
    // 09/12/2026 (Andrea): banner de Fundador só da cidade escolhida — em Palmas não aparece casa de SP.
    const fundCidade = fundadoresBanner.filter((d) => !d.cidade || !local.cidade || normalizarCidade(d.cidade) === normalizarCidade(local.cidade));
    const total = MODO_DEMONSTRACAO ? 12 : fundCidade.length;
    if (total === 0) return [];
    const ini = (((slotFundador * 4) % total) + total) % total;
    // Dez/2026 — rodízio que se compensa (migração 181): mesmas horas no ar; quem apareceu menos vai primeiro e a
    // casa em compensação ganha um cartão a mais na frente.
    const posHora = Array.from({ length: Math.min(4, total) }, (_, k) => (ini + k) % total);
    const comFund = posHora.filter((pos) => !!fundCidade[pos]);
    const ordenadas = aplicarOrdemJusta(comFund, fundCidade.map((_, i) => i), (pos) => fundCidade[pos].id, ordemHome);
    const posicoesF = [...ordenadas, ...posHora.filter((pos) => !fundCidade[pos])];
    return posicoesF.map((pos) => {
      const d = fundCidade[pos];
      if (!d) {
        return {
          id: `fund-demo-${pos}`, chave: `fund-demo-${pos}`, tag: 'BANNER FUNDADOR', titulo: `Banner Fundador ${pos + 1} Home`, cta: 'Conhecer',
          icone: 'star', cor: '#F59E0B', degrade: ['#B45309', '#9D174D'] as [string, string],
          onPress: () => Linking.openURL('https://www.dicaslgbt.com.br/parceiro-fundador').catch(() => {}),
        } as Anuncio;
      }
      const com = comFundadores[d.id];
      return {
        id: `fund-${d.id}`,
        chave: `fund-${d.id}`,
        tag: (formatarNome(d.nome) + '').toUpperCase(),
        // Rodada 141 — banner próprio da Home quando o Fundador escolheu um diferente do da categoria.
        // Um banner só por Fundador: o mesmo da categoria (a casa troca a frase quando quiser).
        titulo: com?.headline || com?.oferta || `Conheça ${formatarNome(d.nome)}`,
        cta: com?.cta || 'Conhecer',
        // Rodada 140 — estilo escolhido no portal: degradê, foto (direita/esquerda/fundo), cor dos dizeres e palavra de impacto.
        ...estiloDoCartao(com, ['#B45309', '#9D174D'] as [string, string]),
        // Design nov/2026 — foto completa no fundo: sem foto escolhida no banner, usa a foto do próprio local.
        fotoUrl: estiloDoCartao(com, ['#B45309', '#9D174D'] as [string, string]).fotoUrl || (!d.ehLogo ? d.foto : null),
        icone: 'star',
        cor: estiloDoCartao(com, ['#B45309', '#9D174D'] as [string, string]).degrade[0],
        onPress: () => {
          registrarVitrine(d.id, 'home:destaques', 'clique');
          router.push(`/business/${d.id}` as any);
        },
      } as Anuncio;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fundadoresBanner, slotFundador, comFundadores, local.cidade, ordemHome]);

  // 09/12/2026 — Fileiras "Hoje" e "Em Alta" e banner Experiências. As 6 vagas de patrocínio de cada página
  // (hoje-1..6, em-alta-1..6, experiencia-1..6) giram no 1º cartaz (uma por hora). Sem marcação de "patrocinado".
  const [patrociniosHome, setPatrociniosHome] = useState<Record<string, Patrocinio>>({});
  useEffect(() => { let vivo = true; void buscarPatrociniosLote(CHAVES_PATROCINIO_HOME).then((m) => { if (vivo) setPatrociniosHome(m); }); return () => { vivo = false; }; }, []);
  const patrocinioDa = useCallback((pref: string): Patrocinio | null => {
    const l = [1, 2, 3, 4, 5, 6].map((n) => patrociniosHome[`${pref}-${n}`]).filter(Boolean) as Patrocinio[];
    return l.length ? l[((slotRodizio % l.length) + l.length) % l.length] : null;
  }, [patrociniosHome, slotRodizio]);
  const abrirDestinoHome = useCallback((d: string) => {
    if (!d) return;
    if (d.startsWith('http')) Linking.openURL(d).catch(() => {});
    else if (d.startsWith('local:')) router.push(`/business/${d.slice(6)}` as any);
    else router.push(d as any);
  }, [router]);
  const cartazDoPatrocinio = useCallback((p: Patrocinio, pref: string): Cartaz => ({
    chave: `pat-${pref}-${p.categoria}`, foto: p.imagem_url, titulo: p.titulo, etiqueta: (p.subtitulo || '').toUpperCase() || undefined,
    degrade: [p.cor1 || '#7E57C2', p.cor2 || '#E1306C'], icone: 'star',
    aoExibir: () => registrarVitrine(p.local_id, `patrocinio:home-${pref}`, 'exibicao'),
    onPress: () => { registrarVitrine(p.local_id, `patrocinio:home-${pref}`, 'clique'); abrirDestinoHome(p.destino || (p.local_id ? `local:${p.local_id}` : '')); },
  }), [abrirDestinoHome]);
  // Modo equipe › Vitrine › Caixas da Home: o liga/desliga de Hoje, Experiências e Em Alta vale para a fileira e o banner.
  const caixaLigada = (chave: string) => !caixasDB || caixasDB.some((c) => c.chave === chave && c.ativo) || !caixasDB.some((c) => c.chave === chave);
  const cartazesHoje = useMemo<Cartaz[]>(() => {
    const lista: Cartaz[] = [];
    const p = patrocinioDa('hoje');
    if (p) lista.push(cartazDoPatrocinio(p, 'hoje'));
    for (const ev of agendaHoje.slice(0, 10)) {
      const d = new Date(ev.data_inicio);
      const hora = `${d.getHours()}h${d.getMinutes() ? String(d.getMinutes()).padStart(2, '0') : ''}`;
      lista.push({ chave: `ev-${ev.id}`, foto: ev.foto_capa_url, titulo: tituloBonito(ev.titulo), etiqueta: `HOJE · ${hora}`, icone: 'music',
        onPress: () => router.push(`/evento/${ev.id}` as any) });
    }
    for (const a of baresHoje) {
      const m = /^(\d{1,2}):(\d{2})/.exec((a.horario || '').trim());
      const hora = m ? `${Number(m[1])}h${m[2] !== '00' ? m[2] : ''}` : '';
      const nomeCasa = a.locais?.nome || '';
      const semana = a.tipo === 'semana';
      const titulo = semana || a.titulo === 'Programação do dia' ? nomeCasa || a.titulo : tituloBonito(a.titulo);
      lista.push({ chave: `bar-${a.id}`, foto: a.foto_url, titulo, etiqueta: semana ? 'ESTA SEMANA' : hora ? `HOJE · ${hora}` : 'HOJE', icone: 'calendar',
        rotulo: `${titulo}${nomeCasa && nomeCasa !== titulo ? `, ${nomeCasa}` : ''}`, onPress: () => router.push(`/business/${a.local_id}` as any) });
    }
    return lista;
  }, [agendaHoje, baresHoje, patrocinioDa, cartazDoPatrocinio, router]);
  // 16/12/2026 — evento que já está em "Hoje em <cidade>" não se repete em "Eventos Recomendados" (destaque pago aparece nos dois).
  const hojeNaTela = caixaLigada('hoje') && cartazesHoje.length >= 3;
  const idsEmHoje = useMemo(() => (hojeNaTela ? agendaHoje.slice(0, 10).map((ev) => ev.id) : []), [hojeNaTela, agendaHoje]);
  const cartazesEmAlta = useMemo<Cartaz[]>(() => {
    const lista: Cartaz[] = [];
    const p = patrocinioDa('em-alta');
    if (p) lista.push(cartazDoPatrocinio(p, 'em-alta'));
    // Regra da cidade (07/12): fora de SP, só os lugares da cidade da pessoa. Cidade desconhecida (sem permissão) mostra tudo.
    const alvo = normalizarCidade(local.cidade);
    // 09/12/2026 (Andrea): Em Alta é rolê com foto de verdade, da cidade da pessoa — sem prestador de serviço e sem
    // cartaz só com logo. Filtra a lista inteira (não só os 6 da hora) e depois roda: pagos e fixados primeiro, até 12.
    const ehFesta = (l: LocalCard) => l.categoria === 'eventos';
    const elegiveis = emAltaPoolTodos.filter((l) => l.id !== p?.local_id && CATEGORIAS_EM_ALTA.includes(l.categoria)
      && (ehFesta(l) ? !!proximasFestas[l.id] && !!(proximasFestas[l.id].foto || fotoDestaqueUrl(l)) : !!fotoDestaqueUrl(l))
      && (!alvo || normalizarCidade(l.cidade) === alvo));
    const DIAS_SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
    const quando = (iso: string) => { const d = new Date(iso); return `${DIAS_SEM[d.getDay()]} ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} · ${d.getHours()}h`; };
    for (const l of rodizioHorario(elegiveis, 'em_alta', slotRodizio, 12)) {
      const festa = ehFesta(l) ? proximasFestas[l.id] : undefined;
      const fotoReal = festa?.foto || fotoDestaqueUrl(l);
      lista.push({
        chave: `loc-${l.id}`, foto: fotoReal, titulo: formatarNome(l.nome), icone: 'map-pin',
        // Etiqueta curta (cabe no cartaz): categoria + bairro só quando couber inteiro.
        // Só a categoria: categoria + bairro não cabe no cartaz (ficava "BARES · BARR…"). O bairro vai no leitor de tela.
        etiqueta: (ETIQUETA_CATEGORIA[l.categoria] || '').toUpperCase(),
        rotulo: [formatarNome(l.nome), ETIQUETA_CATEGORIA[l.categoria], bairroExibicao(l)].filter(Boolean).join(', '),
        localId: l.id,
        ehLogo: !!fotoReal && fotoReal === l.logo_url,
        sub: festa ? quando(festa.data) : bairroExibicao(l), // 16/12: a categoria foi para a faixa do cartaz
        aoExibir: () => registrarVitrine(l.id, 'home:em-alta', 'exibicao'),
        onPress: () => { registrarVitrine(l.id, 'home:em-alta', 'clique'); router.push(`/business/${l.id}` as any); },
      });
    }
    return lista;
  }, [emAltaPoolTodos, slotRodizio, patrocinioDa, cartazDoPatrocinio, router, local.cidade, proximasFestas]);
  const [carnavalAberto, setCarnavalAberto] = useState(false); // 14/12: janela do Carnaval aberta pela faixa fina (Home nova)

  // Topo da Home: banner rotativo que GERA DESEJO — Museu, Dicas Trip e os Membros Fundadores (chamada escrita pela equipe).
  // Dentro das categorias o mesmo cartão gira fundadores + premium.
  const anunciosVitrine = useMemo<Anuncio[]>(
    () => [
      ...anunciosInstitucionais,
      ...bannersFundadorHora,
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, bannersFundadorHora, anunciosInstitucionais]
  );

  const isUserLogged = !!session;

  const carregarHome = useCallback(async () => {
    setLoading(true);
    try {
      const inicioHoje = new Date();
      inicioHoje.setHours(0, 0, 0, 0);
      const fimHoje = new Date();
      fimHoje.setHours(23, 59, 59, 999);

      // Rodada 43 — antes buscávamos só 20/10 e ORDENÁVAMOS por destaque,
      // sem nunca FILTRAR quem entra: todo aprovado acabava aparecendo em
      // "Em Alta"/"Dicas Trip". Agora buscamos um lote maior e usamos
      // deveIncluirEm (src/lib/destaque.ts) pra decidir quem realmente
      // entra — quem paga premium/fundador entra automático, e a Andrea
      // pode incluir manualmente qualquer outro pelo /admin
      // (destaque_secoes) quando o app estiver vazio.
      const [emAltaRes, agendaRes, hojeRes, tripRes, eventosHojeFixadosRes, fundadorRes, appConfigRes] = await Promise.all([
        supabase
          .from('locais')
          .select(
            'id, nome, categoria, bairro, bairro_exibicao, cidade, instagram, foto_capa_url, logo_url, galeria_fotos, rating_media, rating_total, plano_destaque, destaque_secao_fixada, destaque_secoes, destaque_ate, plano_comercial, plano_comercial_status, horario_funcionamento'
          )
          .eq('status', 'aprovado')
          .limit(1000),
        supabase
          .from('eventos')
          .select('id, titulo, data_inicio, foto_capa_url, locais(nome, bairro, bairro_exibicao, cidade)')
          .eq('status', 'aprovado')
          .gte('data_inicio', inicioHoje.toISOString())
          .lte('data_inicio', fimHoje.toISOString())
          .order('data_inicio', { ascending: true })
          .limit(60),
        // Rodada 44 — locais fixados manualmente em "O que fazer hoje"
        // pelo /admin (novo valor 'hoje' em destaque_secoes, migration
        // 025). Antes só entravam eventos com data de hoje.
        supabase
          .from('locais')
          .select(
            'id, nome, categoria, bairro, bairro_exibicao, cidade, instagram, foto_capa_url, galeria_fotos, rating_media, rating_total, plano_destaque, destaque_secao_fixada, destaque_secoes, destaque_ate, plano_comercial, plano_comercial_status'
          )
          .eq('status', 'aprovado')
          .contains('destaque_secoes', ['hoje'])
          .limit(20),
        supabase
          .from('locais')
          .select(
            'id, nome, categoria, subcategoria, descricao, plano_destaque, destaque_secao_fixada, destaque_secoes, destaque_ate, plano_comercial, plano_comercial_status'
          )
          .eq('status', 'aprovado')
          .eq('categoria', 'turismo')
          .limit(300),
        // Rodada 46 — a Andrea reportou "eventos não sobem": a Home só
        // trazia evento pra "O que fazer hoje" quando data_inicio caía
        // EXATAMENTE hoje, sem jeito de fixar manualmente uma festa
        // recorrente ou promover um evento antes do dia (locais já
        // tinham essa opção desde a 025 — evento nunca teve, migration
        // 026 libera 'hoje' também pra destaque_secoes de eventos).
        supabase
          .from('eventos')
          .select('id, titulo, data_inicio, destaque_secoes, destaque_ate, foto_capa_url, locais(nome, bairro, bairro_exibicao, cidade)')
          .eq('status', 'aprovado')
          .contains('destaque_secoes', ['hoje'])
          .limit(10),
        // Rodada 56 (4ª rodada) — logos pro banner "Membro Fundador" (ver
        // fundadorLogos acima). Mesma consulta de experience/[tag].tsx
        // (branch ehFundador): local_badges é o selo REAL, não um campo
        // comercial — por isso não dá pra reaproveitar o lote de emAltaRes.
        supabase
          .from('local_badges')
          .select('locais!inner(id, nome, categoria, foto_capa_url, logo_url, galeria_fotos, bairro, bairro_exibicao, cidade, status)')
          .ilike('rotulo', '%fundador%')
          .eq('ativo', true)
          .eq('locais.status', 'aprovado')
          .limit(100),
        // Rodada 57 — arte de marketing global do banner "Membro Fundador"
        // (ver bannerFundadorArteUrl acima).
        supabase.from('app_config').select('valor').eq('chave', 'membro_fundador_banner_url').maybeSingle(),
      ]);
      // Rodada 47 — Selo Dicas LGBT+ tinha consulta própria aqui. Rodada 56
      // (3ª rodada) — não precisa mais: o carrossel do Selo Dicas saiu da
      // Home (virou banner + tela própria em /experience/[tag].tsx, que faz
      // sua própria consulta) e "Destaque da Semana" ocupou este lugar,
      // derivado do MESMO lote já buscado acima (emAltaRes) — ver
      // listaDestaqueSemana logo abaixo.

      let listaEmAlta = (((emAltaRes.data as any) || []) as LocalCard[]).filter((item) =>
        deveIncluirEm(item, 'em_alta')
      );
      listaEmAlta.sort(compararDestaque('em_alta'));

      // Rodada 46 — junta os eventos automáticos de hoje (data exata) com
      // os fixados manualmente (destaque_secoes 'hoje', qualquer data),
      // sem duplicar quem for as duas coisas ao mesmo tempo.
      const agendaAutomatica = ((agendaRes.data as any) || []) as EventoHoje[];
      const eventosFixados = (((eventosHojeFixadosRes.data as any) || []) as (EventoHoje & {
        destaque_secoes?: string[] | null;
        destaque_ate?: string | null;
      })[]).filter((ev) => estaFixadoParaHoje({ id: ev.id, plano_destaque: 'basico', destaque_secoes: ev.destaque_secoes, destaque_ate: ev.destaque_ate }));
      const idsJaNaAgenda = new Set(agendaAutomatica.map((ev) => ev.id));
      const agendaCombinada = [
        ...agendaAutomatica,
        ...eventosFixados.filter((ev) => !idsJaNaAgenda.has(ev.id)),
      ];
      setAgendaHoje(agendaCombinada);

      const listaLocaisHoje = (((hojeRes.data as any) || []) as LocalCard[]).filter((item) =>
        estaFixadoParaHoje(item)
      );
      setLocaisHoje(listaLocaisHoje);

      let listaTrip = (((tripRes.data as any) || []) as LocalTurismo[]).filter((item) =>
        deveIncluirEm(item, 'dicas_trip')
      );
      listaTrip.sort(compararDestaque('dicas_trip'));
      setDicasTrip(listaTrip.slice(0, 8));

      // Rodada 56 (3ª rodada) — "Destaque da Semana": mesmo critério que já
      // decide o brilho/selo dourado "DESTAQUE" nos cards de Em Alta
      // (deveExibirGlow — quem paga premium/fundador automaticamente, OU
      // quem a Andrea marcou manualmente com destaque_secoes: ['destaque']
      // no /admin). Derivado do lote já buscado pra Em Alta (emAltaRes),
      // não do listaEmAlta já filtrado — porque um local pode ter o selo
      // "destaque" sem necessariamente estar (ou entrar) em "Em Alta".
      const listaDestaqueSemana = (((emAltaRes.data as any) || []) as LocalCard[])
        .filter((item) => deveExibirGlow(item))
        .sort(compararDestaque('destaque'));
      // Out/2026 — "Destaque da Semana" e "Em Alta" mostravam praticamente os
      // mesmos locais (quem paga premium/fundador). Agora é UMA seção só,
      // "Em Alta": primeiro quem tem destaque (com o selo dourado DESTAQUE
      // no card), depois o restante da rotação. Ninguém que pagava perde
      // espaço — quem aparecia só no Destaque da Semana entra aqui também.
      // Nova Home (out/2026): "Em Alta" = rotação dos planos menores
      // (Intermediário/Premium e manuais), "Destaques da semana" = quem tem o
      // selo DESTAQUE. Se Em Alta ficar vazia sem quem já está no Destaque,
      // mostra a lista completa pra seção não sumir.
      const idsDestaque = new Set(listaDestaqueSemana.map((i) => i.id));
      const emAltaSemRepetir = listaEmAlta.filter((i) => !idsDestaque.has(i.id));
      // Rodízio por horário: o pool é TODO local aprovado (menos quem já está
      // em "Destaques da semana"); quem paga/está fixado tem prioridade e as
      // vagas que sobrarem são completadas com os demais (ver rodizioHorario).
      const todosAprovados = ((emAltaRes.data as any) || []) as LocalCard[];
      // Serviços (fotógrafo, beleza, lojas) ficam fora do Em Alta: têm bloco próprio.
      const soLugares = todosAprovados.filter((i) => !ehServico(i));
      const poolSemDestaque = soLugares.filter((i) => !idsDestaque.has(i.id));
      setEmAltaPool(poolSemDestaque.length > 0 ? poolSemDestaque : soLugares);
      // Com "completar" ligado no /admin, o Em Alta usa todas as categorias (inclusive serviços e lojas).
      const todosSemDestaque = todosAprovados.filter((i) => !idsDestaque.has(i.id));
      setEmAltaPoolTodos(todosSemDestaque.length > 0 ? todosSemDestaque : todosAprovados);
      setServicosPool(todosAprovados.filter((i) => ehServico(i)));
      setAprovadosHome(todosAprovados);
      lerConfigRodizio().then(setCfgRodizio);
      setDestaqueSemana(listaDestaqueSemana.slice(0, 8));

      // Abertos agora (O que fazer hoje), sem repetir quem já foi fixado.
      const idsHoje = new Set(listaLocaisHoje.map((i) => i.id));
      setAbertosAgora(
        (((emAltaRes.data as any) || []) as LocalCard[])
          .filter((i) => !idsHoje.has(i.id) && !ehServico(i) && abertoAgora(i))
          .slice(0, 8)
      );

      // Rodada 56 (4ª rodada) — logos pro banner "Membro Fundador" (mesmo
      // formato de linha aninhada de experience/[tag].tsx: local_badges
      // trazendo locais!inner, precisa "desembrulhar" .locais de cada row).
      const listaFundadorLogos = (((fundadorRes.data as any) || []) as { locais: any }[])
        .map((row) => row.locais)
        .filter(Boolean) as { id: string; nome: string; foto_capa_url: string | null; logo_url: string | null }[];
      setFundadorLogos(listaFundadorLogos);

      // Topo fixo: fundadores + patrocinados (destaque_secoes 'patrocinado').
      const topo: DestaqueTopo[] = [];
      const vistosTopo = new Set<string>();
      for (const f of listaFundadorLogos as any[]) {
        if (vistosTopo.has(f.id)) continue;
        vistosTopo.add(f.id);
        topo.push({ id: f.id, nome: formatarNome(f.nome), foto: f.foto_capa_url || f.galeria_fotos?.[0] || f.logo_url || null, ehLogo: !f.foto_capa_url && !f.galeria_fotos?.[0] && !!f.logo_url, bairro: textoLocalizacao(f), tipo: 'fundador', cidade: f.cidade ?? null });
      }
      for (const p of ((emAltaRes.data as any) || []) as LocalCard[]) {
        if (vistosTopo.has(p.id) || !estaFixadoEm(p, 'patrocinado')) continue;
        vistosTopo.add(p.id);
        topo.push({ id: p.id, nome: formatarNome(p.nome), foto: fotoDestaqueUrl(p), bairro: textoLocalizacao(p), tipo: 'patrocinado', cidade: (p as any).cidade ?? null });
      }
      setTopoPrioritarios(topo);
      setBannerFundadorArteUrl(((appConfigRes.data as any)?.valor as string | undefined) || null);

      if (user?.id) {
        const idsParaChecar = [...listaEmAlta.map((i) => i.id), ...listaTrip.map((i) => i.id), ...listaDestaqueSemana.map((i) => i.id)];
        if (idsParaChecar.length > 0) {
          const { data: favs } = await supabase
            .from('favoritos_locais')
            .select('local_id')
            .eq('user_id', user.id)
            .in('local_id', idsParaChecar);
          setFavoritos((favs || []).map((f: any) => f.local_id));
        }
      } else {
        setFavoritos([]);
      }
    } catch (err) {
      console.error('Erro ao carregar Home:', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    carregarHome();
  }, [carregarHome]);

  const handleToggleFavorito = async (localId: string) => {
    if (!isUserLogged || !user) {
      Alert.alert(
        'Salvar nos Favoritos',
        'Crie sua conta ou entre em poucos segundos para salvar seus locais favoritos.',
        [
          { text: 'Agora não', style: 'cancel' },
          { text: 'Entrar / Criar Conta', onPress: () => router.push('/(tabs)/profile') },
        ]
      );
      return;
    }

    const favoritosAnteriores = favoritos;
    const jaFavoritado = favoritosAnteriores.includes(localId);
    // Rodada 56 (4ª rodada) — bug reportado pela Andrea: "salvei o vezpa e
    // não apareceu nos favoritos" (o coração ficava rosa na hora, mas o
    // local nunca aparecia em "Locais Salvos" no Perfil). Causa: o código
    // atualizava a tela (otimista) sem nunca checar se o insert/delete no
    // Supabase realmente deu certo — um erro (RLS, rede, etc.) passava
    // batido, silencioso. Agora confere o retorno e, se falhar, desfaz o
    // coração e avisa, em vez de fingir que salvou.
    setFavoritos(jaFavoritado ? favoritosAnteriores.filter((id) => id !== localId) : [...favoritosAnteriores, localId]);
    try {
      const { error } = jaFavoritado
        ? await supabase.from('favoritos_locais').delete().eq('local_id', localId).eq('user_id', user.id)
        : await supabase.from('favoritos_locais').insert({ local_id: localId, user_id: user.id });
      if (error) throw error;
    } catch (err: any) {
      setFavoritos(favoritosAnteriores);
      Alert.alert('Erro', err?.message || 'Não foi possível atualizar seus favoritos. Tenta de novo em alguns segundos.');
    }
  };

  const handleOpenInstagram = (handle: string) => {
    const limpo = handle.replace(/^@/, '');
    Linking.openURL(`https://instagram.com/${limpo}`).catch(() => {
      Alert.alert('Erro', 'Não foi possível abrir o Instagram.');
    });
  };

  const handleCategoryPress = (cat: CategoriaConfig) => {
    // Em breve: em vez de um toque que não faz nada (App Store 2.1), registra
    // o "avise-me" de verdade.
    if (emBreveCat(cat)) {
      registrarAviso({
        userId: user?.id,
        alvo: cat.slug,
        alvoLabel: cat.label,
        t,
        irParaLogin: () => router.push('/(tabs)/profile'),
      });
      return;
    }

    if (cat.slug === 'festas') {
      router.push('/(tabs)/events');
      return;
    }

    const abrirCategoria = () =>
      router.push({
        pathname: `/category/${cat.slug}` as any,
        params: { title: encodeURIComponent(cat.label) },
      });

    if (cat.slug === 'mais18' && !idadeConfirmada) {
      Alert.alert('Conteúdo para maiores de 18 anos', 'Esta categoria reúne espaços adultos. Você confirma que tem 18 anos ou mais?', [
        { text: 'Voltar', style: 'cancel' },
        { text: 'Tenho 18 anos ou mais', onPress: () => { idadeConfirmada = true; abrirCategoria(); } },
      ]);
      return;
    }
    abrirCategoria();
  };

  // Rodada 44 — antes esses chips eram decorativos: só mandavam um
  // título pra tela de categoria, que nunca filtrava por ele (a Andrea
  // confirmou que quer isso corrigido). Agora mandam o slug real
  // (locais.experiencias, migration 025) e a tela de categoria filtra
  // de verdade — ver src/app/category/[id].tsx.
  const openExperienceScreen = (exp: { slug: string; label: string }) => {
    router.push({
      pathname: '/category/todos' as any,
      params: { title: encodeURIComponent(exp.label), experiencia: exp.slug },
    });
  };

  const handleBuscar = () => {
    if (!busca.trim()) return;
    router.push({
      pathname: '/category/todos' as any,
      params: { title: encodeURIComponent('Resultados da busca'), search: encodeURIComponent(busca.trim()) },
    });
  };

  return (
    <View style={styles.container}>
      <FundoDegrade />
      <FundoCidadeHome cidade={local.cidade} scrollY={scrollYHome} ilustracao suave={HOME_NOVA} />
      <TourInicial key={`tour-${tourVez}`} forcar={tourVez > 0} />
      {/* 01/12/2026 — cabeçalho único das abas (logo à esquerda; Segurança e idioma à direita). */}
      <CabecalhoAba />

      <Animated.ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollYHome } } }], { useNativeDriver: true })}
      >
        {/* 02/12/2026 (modelo iFood) — saudação + cidade. Tocar na cidade troca/ativa a localização (só no toque — App Store 5.1.1). */}
        <TouchableOpacity
          style={styles.saudacao}
          activeOpacity={0.7}
          onPress={() => setEscolherAberto(true)}
          accessibilityRole="button"
          accessibilityLabel={local.cidade ? `${t('home.voceEstaEm')} ${local.cidade}. Trocar` : t('home.ativarLocalizacao')}
        >
          <Text style={styles.saudacaoTxt}>{saudacaoDoDia()}{nomeCurto ? `, ${nomeCurto}` : ''}</Text>
          <View style={styles.cidadeLinha}>
            <Feather name="map-pin" size={16} color="#FF4FA3" />
            <Text style={styles.cidadeTxt} numberOfLines={1}>{local.cidade || t('home.localizacao')}</Text>
            <Feather name="chevron-down" size={18} color={COLORS.textPrimary} />
            {!!local.escolhida && <View style={styles.cidadeEscolhida}><Text style={styles.cidadeEscolhidaTxt}>VIAGEM</Text></View>}
          </View>
        </TouchableOpacity>
        <EscolherCidade
          visivel={escolherAberto}
          onFechar={() => setEscolherAberto(false)}
          cidadeGps={local.cidadeGps}
          escolhida={local.escolhida}
          autorizado={local.autorizado}
          ativar={local.ativar}
        />
        {/* BUSCA — pílula única, tipo o "Para onde?" do Uber */}
        {/* Rodada 69 — abre a tela de busca (recentes, sugestões, populares e
            resultados por tipo: lugares, eventos, roteiros). */}
        <TouchableOpacity
          {...alvoBusca}
          style={styles.buscaContainer}
          activeOpacity={0.85}
          onPress={() => router.push({ pathname: '/busca' as any, params: local.cidade ? { cidade: local.cidade } : {} })}
          accessibilityRole="search"
          accessibilityLabel={t('home.busca')}
        >
          <Feather name="search" size={20} color={COLORS.textPrimary} />
          <Text style={[styles.buscaInput, { color: COLORS.textSecondary }]} numberOfLines={1}>{t('home.busca')}</Text>
        </TouchableOpacity>

        <View style={{ height: 6 }} />



        {/* 14/12/2026 — Home nova: Carnaval numa faixa fina logo abaixo da busca (o cartão grande sai do carrossel). */}
        {HOME_NOVA && <FaixaCarnaval onPress={() => setCarnavalAberto(true)} />}
        {HOME_NOVA && <CartaoCarnaval soJanela abertaFora={carnavalAberto} aoFechar={() => setCarnavalAberto(false)} />}
        {/* 02/12/2026 — ordem da Home: busca → os dois banners → categorias → as 3 caixas. */}
        <View style={{ marginTop: 6 }}>
        {/* FUNDADORES (pequenos) + VITRINE DE DESTAQUES — abaixo dos quadradinhos giram, a cada 5 s,
            banners do Museu e dos Recomendados (mesmo tamanho dos de parceiros). */}
        {/* Etapa 3 — banner de Fundador que apareceu conta no painel do parceiro (registrarVitrine também grava visualizacao_banner). */}
        <CarrosselAnuncios anuncios={anunciosVitrine} onExibir={(id) => { if (id.startsWith('fund-') && !id.startsWith('fund-demo-')) registrarVitrine(id.slice(5), 'home:destaques', 'exibicao'); }} />
        </View>
        {/* 09/12/2026 — Brasil 2027 · futebol feminino: por enquanto só a equipe vê (prévia do módulo da proposta Embratur). */}
        {/* 09/12/2026 — cartão Brasil 2027 tirado da Home (prints da proposta já feitos). Volta no lançamento: <CartaoBrasil2027 /> */}
        {/* 14/12/2026 — Home nova: sem anúncio além do Carnaval (que virou faixa), o carrossel compacto não ocupa espaço. */}
        {!(HOME_NOVA && !!anunciosApp && anunciosApp.filter((a) => a.chave !== 'museu' && a.chave !== 'trip' && a.chave !== 'carnaval2027').length === 0) && (
        <View style={{ marginTop: 4, marginBottom: 6 }}>
        {/* 02/12/2026: desceu para logo abaixo das categorias. ANÚNCIOS — carrossel que passa sozinho (Copa 2027, Embratur, Câmara LGBT).
            Para trocar os anúncios (ex.: durante a Copa), mude só esta lista. */}
        {/* 02/12/2026 — cartão baixo (compacto): o anúncio branco grande ficava desproporcional na Home escura. */}
        <CarrosselAnuncios
          compacto
          onExibir={aoExibirBanner}
          anuncios={[...(anunciosApp ? anunciosApp.filter((a) => a.chave !== 'museu' && a.chave !== 'trip' && !(HOME_NOVA && a.chave === 'carnaval2027')) : [
            {
              id: 'brasil2027',
              tag: t('home.brasil2027Tag'),
              titulo: t('home.brasil2027Titulo'),
              cta: t('home.brasil2027Cta'),
              icone: 'globe',
              cor: COLORS.pink,
              onPress: () =>
                registrarAviso({
                  userId: user?.id,
                  alvo: 'brasil2027',
                  alvoLabel: 'Brasil 2027',
                  t,
                  irParaLogin: () => router.push('/(tabs)/profile'),
                }),
            },
            {
              id: 'embratur',
              tag: t('home.anuncioEmbraturTag'),
              titulo: t('home.anuncioEmbraturTitulo'),
              cta: t('home.anuncioConhecer'),
              icone: 'map',
              cor: '#1E8A3F',
              onPress: () => Linking.openURL('https://embratur.com.br/').catch(() => {}),
            },
            {
              id: 'camaralgbt',
              tag: t('home.anuncioCamaraTag'),
              titulo: t('home.anuncioCamaraTitulo'),
              cta: t('home.anuncioConhecer'),
              icone: 'briefcase',
              cor: COLORS.purple,
              onPress: () => Linking.openURL('https://camaralgbt.com.br/').catch(() => {}),
            },
          ] as Anuncio[])]}
        />
        </View>
        )}
        {!HOME_NOVA && <View style={{ height: 14 }} />}
        {/* CATEGORIAS — ícones redondos de sempre (cor própria por categoria,
            vinda de lib/categorias.ts), numa linha com rolagem lateral. Dicas
            Trip segue o mesmo formato das demais. Em breve = "avise-me" real
            (avisos_interesse, migration 035). */}
        {/* 01/12/2026 — categorias: só as que já funcionam, em 2 linhas de 4 (ícone em quadrado arredondado com a cor da
            categoria bem suave). As "em breve" saíram da grade: ficam numa linha discreta que abre a lista com "Avise-me".
            Se um dia houver mais de 8 ativas, a 8ª vira "Mais" e, aberta, a grade ganha "Menos" no fim. */}
        {(() => {
          // 12/12/2026 — TODAS as categorias aparecem como ícone. As que ainda não abrem (ou que ainda não têm lugar na cidade
          // da pessoa) ficam apagadas com o selo "Em breve", depois das abertas; tocar nelas registra o "avise-me".
          const visiveis = ordemGrade.filter((slug) => estadosCat[slug] !== 'oculta');
          const ehBreve = (slug: string) => emBreveCat((CATEGORIAS as Record<string, CategoriaConfig>)[slug]) || (!['destaques', 'festas', 'turismo'].includes(slug) && !temNaCidade(slug));
          const ativas = visiveis.filter((slug) => !ehBreve(slug));
          const comMais = false;
          const naGrade = [...ativas, ...visiveis.filter((slug) => ehBreve(slug))];
          const rotulo = (slug: string) => {
            const cat = CATEGORIAS[slug as keyof typeof CATEGORIAS];
            const completo = t(`cat.${slug}`) === `cat.${slug}` ? cat.label : t(`cat.${slug}`);
            return { completo, curto: idioma === 'pt' && ROTULO_CURTO[slug] ? ROTULO_CURTO[slug] : completo };
          };
          const Item = ({ chave, label, a11y, onPress, children }: { chave: string; label: string; a11y: string; onPress: () => void; children: React.ReactNode }) => (
            <TouchableOpacity key={chave} style={[styles.catItem, { width: larguraGrade }]} onPress={onPress} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={a11y}>
              {children}
              <Text style={styles.catRotulo} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1}>{label}</Text>
            </TouchableOpacity>
          );
          // 14/12/2026 — Home nova: uma linha só de círculos com contorno na cor da categoria (rola para o lado).
          if (HOME_NOVA) {
            return (
              <View style={[styles.secaoBloco, { marginTop: 14, marginBottom: 2 }]} {...alvoCategorias}>
                <ScrollView
                  ref={refCats}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ paddingHorizontal: 8, paddingRight: 40, gap: 0 }}
                  scrollEventThrottle={32}
                  onScroll={(e) => setRolCats((a) => ({ ...a, x: e.nativeEvent.contentOffset.x }))}
                  onContentSizeChange={(w) => setRolCats((a) => ({ ...a, conteudo: w }))}
                  onLayout={(e) => setRolCats((a) => ({ ...a, visivel: e.nativeEvent.layout.width }))}
                >
                  {naGrade.map((slug) => {
                    const cat = (CATEGORIAS as Record<string, CategoriaConfig>)[slug];
                    const { completo, curto } = rotulo(slug);
                    const breve = ehBreve(slug);
                    const aviso = () => registrarAviso({ userId: user?.id, alvo: cat.slug, alvoLabel: cat.label, t, irParaLogin: () => router.push('/(tabs)/profile') });
                    return (
                      <TouchableOpacity
                        key={slug}
                        style={styles.catCirculoItem}
                        activeOpacity={0.7}
                        onPress={() => (breve ? aviso() : slug === 'turismo' ? router.push('/(tabs)/tourism') : handleCategoryPress(cat))}
                        accessibilityRole="button"
                        accessibilityLabel={breve ? `${completo}, em breve` : completo}
                      >
                        <View style={breve ? { opacity: 0.4 } : undefined}>
                          {slug === 'destaques'
                            ? <SeloFundador tamanho={44} mini />
                            : (
                              <View style={[styles.catCirculo, { borderColor: cat.color, backgroundColor: `${cat.color}1F` }]}>
                                <Feather name={cat.icon as any} size={19} color={cat.color} />
                              </View>
                            )}
                        </View>
                        {breve && <View style={styles.emBreveSelo}><Text style={styles.emBreveSeloTxt}>{t('home.emBreveSelo')}</Text></View>}
                        <Text style={styles.catRotulo} numberOfLines={2} maxFontSizeMultiplier={1}>{curto}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
                {/* Seta: tem mais categorias para o lado (some no fim; no fim vira "voltar") */}
                {rolCats.conteudo > rolCats.visivel + 8 && (() => {
                  const temMais = rolCats.x + rolCats.visivel < rolCats.conteudo - 8;
                  return (
                    <View pointerEvents="box-none" style={[styles.setaCatsFaixa, temMais ? { right: 0 } : { left: 0 }]}>
                    {/* 14/12: esmaecido atrás da seta — o último círculo some suave em vez de ficar cortado sob a seta */}
                    <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height="100%">
                      <Defs>
                        <SvgGradiente id="esmaeceCats" x1={temMais ? '0' : '1'} y1="0" x2={temMais ? '1' : '0'} y2="0">
                          <SvgParada offset="0" stopColor={COLORS.background} stopOpacity={0} />
                          <SvgParada offset="0.55" stopColor={COLORS.background} stopOpacity={0.85} />
                          <SvgParada offset="1" stopColor={COLORS.background} stopOpacity={1} />
                        </SvgGradiente>
                      </Defs>
                      <SvgRet x="0" y="0" width="100%" height="100%" fill="url(#esmaeceCats)" />
                    </Svg>
                    <TouchableOpacity
                      style={[styles.setaCats, { top: 8 }, temMais ? { right: 8 } : { left: 8 }]}
                      activeOpacity={0.85}
                      onPress={() => refCats.current?.scrollTo({ x: temMais ? Math.min(rolCats.x + rolCats.visivel * 0.8, rolCats.conteudo - rolCats.visivel) : 0, animated: true })}
                      accessibilityRole="button"
                      accessibilityLabel={temMais ? 'Ver mais categorias' : 'Voltar às primeiras categorias'}
                    >
                      <Feather name={temMais ? 'chevron-right' : 'chevron-left'} size={18} color="#FFF" />
                    </TouchableOpacity>
                    </View>
                  );
                })()}
              </View>
            );
          }
          return (
            <View style={[styles.secaoBloco, { marginTop: 8, marginBottom: 6 }]} {...alvoCategorias}>
              {(() => {
                const POR_FILEIRA = 5;
                const larguraPagina = larguraGrade * POR_FILEIRA;
                                const celula = (slug?: string) => {
                  if (!slug) return <View key="vazio" style={{ width: larguraGrade }} />;
                  const cat = (CATEGORIAS as Record<string, CategoriaConfig>)[slug];
                  const { completo, curto } = rotulo(slug);
                  const breve = ehBreve(slug);
                  const aviso = () => registrarAviso({ userId: user?.id, alvo: cat.slug, alvoLabel: cat.label, t, irParaLogin: () => router.push('/(tabs)/profile') });
                  return Item({
                    chave: slug, label: curto, a11y: breve ? `${completo}, em breve` : completo,
                    onPress: () => (breve ? aviso() : slug === 'turismo' ? router.push('/(tabs)/tourism') : handleCategoryPress(cat)),
                    children: (
                      <View style={{ alignItems: 'center' }}>
                        <View style={breve ? { opacity: 0.4 } : undefined}>
                          {slug === 'destaques'
                            ? <SeloFundador tamanho={44} mini />
                            : <BolinhaDegrade cor={cat.color} tamanho={44}><Feather name={cat.icon as any} size={20} color={corDoIcone(cat.color)} /></BolinhaDegrade>}
                        </View>
                        {breve && <View style={styles.emBreveSelo}><Text style={styles.emBreveSeloTxt}>{t('home.emBreveSelo')}</Text></View>}
                      </View>
                    ),
                  });
                };
                // As duas fileiras ficam sempre equilibradas (em cima e embaixo): as categorias entram de duas em duas, coluna por coluna.
                // Assim a última tela nunca fica com a fileira de baixo vazia.
                const colunas: React.ReactNode[] = [];
                for (let c = 0; c * 2 < naGrade.length; c++) {
                  const topo = naGrade[c * 2];
                  const baixo = naGrade[c * 2 + 1];
                  colunas.push(<View key={`col-${c}`} style={{ width: larguraGrade, rowGap: 8 }}>{celula(topo)}{baixo ? celula(baixo) : null}</View>);
                }
                const temMais = rolCats.conteudo > rolCats.visivel + 8 && rolCats.x + rolCats.visivel < rolCats.conteudo - 8;
                const noFim = rolCats.conteudo > rolCats.visivel + 8 && !temMais;
                return (
                  <View>
                    <ScrollView
                      ref={refCats}
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ paddingHorizontal: 12 }}
                      snapToInterval={larguraPagina}
                      decelerationRate="fast"
                      scrollEventThrottle={32}
                      onScroll={(e) => setRolCats((a) => ({ ...a, x: e.nativeEvent.contentOffset.x }))}
                      onContentSizeChange={(w) => setRolCats((a) => ({ ...a, conteudo: w }))}
                      onLayout={(e) => setRolCats((a) => ({ ...a, visivel: e.nativeEvent.layout.width }))}
                    >
                      {colunas}
                    </ScrollView>
                    {(temMais || noFim) && (
                      <TouchableOpacity
                        style={[styles.setaCats, temMais ? { right: 4 } : { left: 4 }]}
                        activeOpacity={0.85}
                        onPress={() => refCats.current?.scrollTo({ x: temMais ? Math.min(rolCats.x + larguraPagina, Math.max(0, rolCats.conteudo - rolCats.visivel)) : 0, animated: true })}
                        accessibilityRole="button"
                        accessibilityLabel={temMais ? 'Ver mais categorias' : 'Voltar às primeiras categorias'}
                      >
                        <Feather name={temMais ? 'chevron-right' : 'chevron-left'} size={18} color="#FFF" />
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })()}
            </View>
          );
        })()}
        {/* ACONTECIMENTO RÁPIDO — pílula "Hoje · 14h · ..." (abre /secao/hoje) */}
        {MOSTRAR_FAIXA_HOJE && itensHoje.length > 0 && <FaixaHoje itens={itensHoje} onAbrir={(rota) => router.push(rota as any)} />}

        {/* DESTAQUES — um parceiro patrocinado por vez, troca a cada hora.
            Some se não houver parceiro pago com imagem; a oferta só aparece
            com validade (tabela destaque_hora_ofertas, migration 047). */}
        {parceiroHora && (
          <View>
            <Text style={styles.tituloSecaoHome}>{t('home.destaquesTitulo')}</Text>
            <DestaqueHora
              parceiro={parceiroHora}
              inicioDoSlot={inicioDoSlot(slotRodizio, cfgRodizio.intervaloMin).getTime()}
              fimDoSlot={inicioDoSlot(slotRodizio + 1, cfgRodizio.intervaloMin).getTime()}
              tagTexto={t('home.patrocinado')}
              rotulos={{
                rotacionaEm: t('home.rotacionaEm'),
                ativoAgora: t('home.ativoAgora'),
                botao: t(
                  parceiroHora.botao === 'garantir' ? 'home.btnGarantir'
                    : parceiroHora.botao === 'como_chegar' ? 'home.btnComoChegar'
                    : parceiroHora.botao === 'ver_beneficio' ? 'home.btnVerBeneficio'
                    : 'home.btnVerLocal'
                ),
              }}
              onAbrir={() => router.push(`/business/${parceiroHora.id}` as any)}
            />
          </View>
        )}

        {/* 4 CAIXAS LADO A LADO — cada uma abre uma página com os slots
            relacionados (src/app/secao/[tipo].tsx). Na Home fica só o atalho
            com a contagem; as listas completas ficam nas páginas. */}
        {(() => { const caixasGrade = montarCaixas([
            // Design nov/2026 — um degradê por categoria: Em alta magenta/rosa, Para você azul, Hoje na cidade violeta,
            // Hits da semana laranja/pink, Experiências roxo/lilás, Serviços verde/turquesa (com textura ondulada).
            { tipo: 'em-alta', titulo: t('home.tile.emAlta'), icone: 'trending-up', degrade: ['#A80A62', '#FF8FC4'] as [string, string], meio: '#EE2A8A', qtd: emAlta.length, rota: '/secao/em-alta' },
            { tipo: 'recomendados', titulo: t('home.tile.recomendados'), icone: 'check-circle', degrade: ['#1D3FD8', '#1FA8F2'] as [string, string], qtd: 0, rota: '/experience/Selo%20Dicas%20LGBT%2B' },
            { tipo: 'hoje', titulo: t('home.tile.hoje'), icone: 'zap', degrade: ['#3E14A8', '#D58BFF'] as [string, string], meio: '#8B2CF5', qtd: agendaHoje.length + locaisHoje.length + abertosAgora.length, rota: '/secao/hoje' },
            { tipo: 'semana', titulo: t('home.tile.semana'), icone: 'star', degrade: ['#F97316', '#EC1E8C'] as [string, string], qtd: destaqueSemana.length, rota: '/secao/semana' },
            { tipo: 'experiencia', titulo: t('home.tile.experiencia'), icone: 'heart', degrade: ['#0A2FE0', '#B54CF5'] as [string, string], meio: '#4F46F7', qtd: EXPERIENCIAS_HOME.length, rota: '/secao/experiencia' },
            ...(servicosPool.length > 0
              ? [{ tipo: 'servicos', titulo: t('home.tile.servicos'), icone: 'briefcase', degrade: ['#059669', '#14C8C0'] as [string, string], qtd: servicosPool.length, rota: '/secao/servicos' }]
              : []),
          ]).filter((b) => !CAIXAS_VIRARAM_FILEIRA.includes(b.tipo)); if (!caixasGrade.length) return null; return (<View style={styles.gradeSecoes}>{caixasGrade.map((b) => (
            <TouchableOpacity
              key={b.tipo}
              style={styles.secaoBoxTouch}
              activeOpacity={0.85}
              onPress={() => (b.rota.startsWith('http') ? Linking.openURL(b.rota).catch(() => {}) : router.push(b.rota as any))}
              accessibilityRole="button"
              accessibilityLabel={b.titulo}
            >
              <View style={[styles.secaoBox, { backgroundColor: `${(b.meio || b.degrade[1])}33`, borderColor: `${(b.meio || b.degrade[1])}66` }]}>
                {/* 02/12/2026: cartão escuro com o ícone numa bolinha colorida (antes, degradê chapado que brigava com as categorias) */}
                <View style={[styles.secaoBoxIcone, { backgroundColor: b.meio || b.degrade[1] }]}>
                  <Feather name={b.icone as any} size={19} color="#FFFFFF" />
                </View>
                <Text style={styles.secaoBoxTitulo} numberOfLines={2}>{b.titulo}</Text>
              </View>
            </TouchableOpacity>
          ))}</View>); })()}

        {/* 17/12/2026 (Andrea): "Hoje" vem primeiro; os próximos rolês logo abaixo. */}
        {caixaLigada('hoje') && <FileiraCartazes id="hoje" textoEmbaixo titulo={local.cidade ? `Hoje em ${local.cidade}` : 'Hoje na cidade'} itens={cartazesHoje} onVerTudo={() => router.push('/secao/hoje' as any)} />}
        {/* 16/12/2026 — Eventos Recomendados: pagos primeiro, depois os escolhidos no Portal ADM, depois os próximos. */}
        <FileiraEventos cidade={local.cidade} jaEmHoje={idsEmHoje} onAbrir={(id) => router.push(`/evento/${id}` as any)}
          onVerTudo={() => router.push({ pathname: '/(tabs)/events', params: { quando: 'semana', t: String(Date.now()) } } as any)} />
        {/* 26/12/2026 — Compre seu ingresso: festas com venda aberta pelo Dicas (só aparece com 1 ou mais). */}
        <FileiraIngressos cidade={local.cidade} onAbrir={(id) => router.push(`/evento/${id}` as any)} onVerTudo={() => router.push('/compre-seu-ingresso' as any)} />

        {/* 09/12/2026 — modelo Netflix: Hoje e Em Alta em fileiras de cartazes (só aparecem com 3 ou mais), Experiências em banner. */}
        {/* Cidade pequena (até 20 lugares, lista "Em <cidade>" abaixo): as pílulas levariam a listas vazias, então o banner sai. */}
        {!HOME_NOVA && locaisCidade.length === 0 && caixaLigada('experiencia') && <BannerExperiencias ordem={EXPERIENCIAS_HOME} marca={patrocinioDa('experiencia')} />}
        {caixaLigada('em-alta') && (HOME_NOVA
          ? <CartoesEmAlta titulo="Em alta esta semana" itens={cartazesEmAlta} onVerTudo={() => router.push('/secao/em-alta' as any)} />
          : <FileiraCartazes id="em-alta" titulo={t('home.tile.emAlta')} itens={cartazesEmAlta} onVerTudo={() => router.push('/secao/em-alta' as any)} />)}
        {/* 11/12/2026 — faixa de benefícios (modelo Airbnb): ativar benefícios, cupons, festas, ingressos, Trip */}
        <FileiraBeneficios quadrado={HOME_NOVA} />
        {/* 14/12/2026 — Home nova: Experiências depois de Em alta e dos benefícios */}
        {/* 14/12/2026 (Andrea): na Home nova o banner "Escolha pelo rolê" sai por enquanto. Para voltar, troque false por true. */}
        {HOME_NOVA && false && locaisCidade.length === 0 && caixaLigada('experiencia') && <BannerExperiencias ordem={EXPERIENCIAS_HOME} marca={patrocinioDa('experiencia')} />}

        {/* 02/12/2026 — cidade pequena: todos os lugares dela numa lista simples (some em cidade grande ou sem lugares) */}
        {locaisCidade.length > 0 && (
          <View style={[styles.secaoBloco, { marginTop: 12 }]}>
            <View style={styles.hojeCab}>
              <Text style={styles.hojeTitulo}>{`Em ${local.cidade}`}</Text>
              <Text style={styles.cidadeQtd}>{locaisCidade.length} {locaisCidade.length === 1 ? 'lugar' : 'lugares'}</Text>
            </View>
            <View style={styles.cidadeLista}>
              {locaisCidade.map((l, i) => {
                const foto = l.foto_capa_url || l.logo_url;
                return (
                  <TouchableOpacity key={l.id} style={[styles.cidadeItem, i < locaisCidade.length - 1 && styles.cidadeLinhaBorda]} onPress={() => router.push(`/business/${l.id}` as any)} accessibilityRole="button" accessibilityLabel={l.nome}>
                    {foto ? <Image source={{ uri: foto }} style={styles.cidadeFoto} /> : (
                      <View style={[styles.cidadeFoto, { alignItems: 'center', justifyContent: 'center', backgroundColor: '#2A2142' }]}><Feather name="map-pin" size={16} color="#FF4FA3" /></View>
                    )}
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.cidadeNome} numberOfLines={1}>{l.nome}</Text>
                      <Text style={styles.cidadeSub} numberOfLines={1}>{[CATEGORIA_REAL_LABEL[l.categoria] || l.categoria, l.bairro].filter(Boolean).join(' · ')}</Text>
                    </View>
                    <Feather name="chevron-right" size={16} color="#8E86A3" />
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* 09/12/2026 — o antigo bloco "Hoje em <cidade>" virou a fileira de cartazes lá em cima (FileiraCartazes id="hoje"). */}
        {/* AÇÕES DA SEMANA (só o admin libera): ações de marca no ar (some sozinha quando não há nenhuma) */}
        {/* Migração 130 — quem fez check-in recebe a enquete da casa */}
        {/* Migração 136 — Termômetro da noite e avaliação do selo Lugar seguro */}
        {/* 02/12/2026 — Termômetro mais profissional: ícone em círculo, selo AO VIVO e a cidade. */}
        <TouchableOpacity style={styles.termometroLinha} onPress={() => router.push('/termometro' as any)} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Termômetro da noite: onde está movimentado agora">
          {/* 12/12/2026 — mais cor: degradê roxo → rosa (antes azul-escuro apagado), combinando com as faixas "Ganhe mais saindo" */}
          <FundoCaixaDegrade id="termometroDegrade" cores={['#5B21B6', '#DB2777']} ondas />
          <View style={styles.termometroIcone}><Feather name="thermometer" size={20} color="#1A0B2E" /></View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={styles.termometroTopo}>
              <Text style={styles.termometroTit}>Termômetro da noite</Text>
              <View style={styles.aoVivo}><View style={styles.aoVivoPonto} /><Text style={styles.aoVivoTxt}>AO VIVO</Text></View>
            </View>
            <Text style={styles.termometroSub} numberOfLines={1}>{local.cidade ? `Onde está movimentado agora em ${local.cidade}` : 'Onde está movimentado agora'}</Text>
          </View>
          <Feather name="chevron-right" size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <PresentesAniversario margem={16} />
        <AvaliacaoSegurancaPendente margem={16} />
        <EnquetePendente margem={16} />
        <FaixaMarcas />

        {/* 3º CARROSSEL — abaixo das caixas (Banners e parceiros → "Home · 3º carrossel") */}
        {!!anunciosC3 && anunciosC3.length > 0 && (
          <View style={{ marginTop: 18 }}>
            <CarrosselAnuncios onExibir={aoExibirC3} anuncios={anunciosC3} />
          </View>
        )}

        {/* 02/12/2026 (modelo iFood) — Últimas casas que a pessoa abriu, para voltar com 1 toque. */}
        {/* 02/12/2026 (Andrea) — seção desligada na Home. Para voltar, troque MOSTRAR_ULTIMAS_CASAS para true. */}
        {MOSTRAR_ULTIMAS_CASAS && ultimas.length > 0 && (
          <View style={[styles.secaoBloco, { marginTop: 14 }]}>
            <Text style={styles.ultimasTitulo}>Últimas casas</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 14 }}>
              {ultimas.map((c) => {
                const img = c.logo_url || c.foto_capa_url;
                const ini = (c.nome || '').split(/\s+/).filter((w) => w.length > 2).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
                return (
                  <TouchableOpacity key={c.id} style={styles.ultimaItem} onPress={() => router.push(`/business/${c.id}` as any)} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={`Abrir ${c.nome}`}>
                    <View style={styles.ultimaLogo}>
                      {img ? <Image source={{ uri: img }} style={{ width: '100%', height: '100%' }} resizeMode="cover" /> : <Text style={styles.ultimaIni}>{ini || '•'}</Text>}
                    </View>
                    <Text style={styles.ultimaNome} numberOfLines={2}>{c.nome}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}
        {/* RODAPÉ — canais oficiais (uma linha compacta, alvo de toque ≥ 44) */}
        <View style={styles.rodape}>
          {[
            { label: t('rodape.site'), icone: 'globe', onPress: () => Linking.openURL('https://www.dicaslgbt.com.br') },
            { label: 'Instagram', icone: 'instagram', onPress: () => Linking.openURL('https://www.instagram.com/dicaslgbtbrasil/') },
            { label: t('rodape.parceiro'), icone: 'briefcase', onPress: () => Linking.openURL('https://www.dicaslgbt.com.br/parceiro-fundador') },
          ].map((l) => (
            <TouchableOpacity key={l.label} style={styles.rodapeLink} onPress={l.onPress} accessibilityRole="link" accessibilityLabel={l.label}>
              <Feather name={l.icone as any} size={15} color={COLORS.textSecondary} />
              <Text style={styles.rodapeTexto}>{l.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {/* 4º CARROSSEL — fim da Home, antes dos Membros Fundadores */}
        {!!anunciosC4 && anunciosC4.length > 0 && (
          <View style={{ marginTop: 18 }}>
            <CarrosselAnuncios onExibir={aoExibirC4} anuncios={anunciosC4} />
          </View>
        )}
        {/* MEMBROS FUNDADORES — só os logos passando devagar (sem título, nov/2026), no fim da Home, abaixo de "Seja um parceiro".
            Só aparece com 3 ou mais fundadores com imagem. */}
        {/* 02/12/2026: a faixa de logos rodando dos fundadores saiu (os fundadores já aparecem nos banners e no selo). */}
        <Text style={styles.rodapeAssinatura}>Dicas LGBT+</Text>
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { paddingBottom: 40 },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  termometroLinha: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, marginTop: 18, marginBottom: 8, backgroundColor: '#5B21B6', overflow: 'hidden', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 14 },
  termometroIcone: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#F5C451', alignItems: 'center', justifyContent: 'center' },
  termometroTopo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  aoVivo: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(20,0,40,0.45)', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  aoVivoPonto: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FF453A' },
  aoVivoTxt: { color: '#FF6961', fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  termometroTit: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  termometroSub: { color: '#F3E8FF', fontSize: 13, marginTop: 3 },
  idiomaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  idiomaBtnTexto: { fontSize: 12, fontWeight: '800', color: COLORS.textPrimary },
  localRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginTop: 4,
    marginBottom: 20,
  },
  localBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, flexShrink: 1 },
  localPin: { width: 18, height: 14 },
  headerDireita: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  localChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    maxWidth: 150,
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  localChipTexto: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary, flexShrink: 1 },
  topoTitulo: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary, marginHorizontal: 16, marginBottom: 8 },
  topoCard: { width: TOPO_TILE, height: 112, borderRadius: 16, backgroundColor: '#1C1B26', overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  topoImg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' },
  topoPilula: { position: 'absolute', top: 8, left: 8, flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 3 },
  topoPilulaTxt: { fontSize: 9, fontWeight: '800', letterSpacing: 0.3 },
  topoFaixa: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(11,11,14,0.72)', paddingHorizontal: 10, paddingVertical: 7 },
  topoNome: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  topoBairro: { fontSize: 10, fontWeight: '600', color: '#D6D3E0', marginTop: 1 },
  slide: { height: 92, borderRadius: 16, padding: 12, justifyContent: 'space-between', backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, overflow: 'hidden' },
  slideTag: { alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  slideTagTexto: { fontSize: 10, fontWeight: '800', color: '#000', letterSpacing: 0.4 },
  fundadoresCabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 16, marginBottom: 10 },
  tituloSecaoHomeInline: { ...TITULO_SECAO },
  // Rodada 147 — título em caixa normal (sem letras espaçadas), com selo dourado e uma linha de apoio.
  tituloFundadoresRodape: { fontSize: 16, fontWeight: '800', letterSpacing: -0.2, color: '#FFFFFF' },
  subFundadoresRodape: { fontSize: 12, color: '#8E8BA3', marginTop: 1 },
  fundadoresTituloLinha: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  fundadoresSelo: { width: 28, height: 28, borderRadius: 8, backgroundColor: '#F2C94C1F', borderWidth: 1, borderColor: '#F2C94C55', alignItems: 'center', justifyContent: 'center' },
  fundadoresVer: { fontSize: 13, fontWeight: '700', color: COLORS.gold },
  tituloSecaoHome: { ...TITULO_SECAO, marginHorizontal: 16, marginBottom: 6 },
  slideNome: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  slideBairro: { fontSize: 12, color: '#E0E0EA', marginTop: 2 },
  pontos: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 8 },
  ponto: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.border },
  pontoAtivo: { width: 18, backgroundColor: COLORS.pink },
  altaBox: { width: 112 },
  emAltaCabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 8 },
  faixaPremiumFundo: { marginBottom: 2, paddingVertical: 8, overflow: 'hidden' },
  avatarAnel: { width: AVATAR_ANEL, height: AVATAR_ANEL, borderRadius: AVATAR_ANEL / 2, borderWidth: 2, borderColor: COLORS.gold, alignItems: 'center', justifyContent: 'center', marginRight: AVATAR_GAP },
  avatarMiolo: { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2, backgroundColor: COLORS.card, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  faixaHoje: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginBottom: 16, paddingHorizontal: 14, height: 44, borderRadius: 22, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border },
  faixaHojeTexto: { flex: 1, fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  emAltaTituloBloco: { fontSize: 14, fontWeight: '800', color: COLORS.textPrimary },
  emAltaVerTodos: { fontSize: 12, fontWeight: '700', color: COLORS.pink },
  altaFoto: {
    width: 112,
    height: 112,
    borderRadius: 14,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 6,
  },
  altaPatrocinado: { position: 'absolute', top: 6, left: 6, backgroundColor: COLORS.purple, borderRadius: 5, paddingHorizontal: 5, paddingVertical: 2 },
  altaPatrocinadoTexto: { fontSize: 9, fontWeight: '800', color: '#FFFFFF' },
  altaNome: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary },
  altaMeta: { fontSize: 11, color: COLORS.textSecondary, marginTop: 1 },
  semanaCard: { width: 210, height: 92, borderRadius: 14, padding: 12, justifyContent: 'space-between', backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.amber, overflow: 'hidden' },
  semanaBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: COLORS.amber, borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2 },
  selosRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 16 },
  rodape: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 4, marginHorizontal: 8 },
  rodapeLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, paddingHorizontal: 6 },
  rodapeTexto: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary, flexShrink: 1 },
  rodapeAssinatura: { fontSize: 11, color: COLORS.textMuted, textAlign: 'center', marginTop: 0, marginBottom: 8 },
  gradeSecoes: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, paddingHorizontal: 16, marginTop: 10, marginBottom: 14 },
  secaoBoxTouch: { width: '30.5%' },
  // 02/12/2026: fundo na cor da caixa, mais suave (tom 20% + borda 40%) — destaca sem brigar com as categorias
  secaoBox: { height: 96, borderRadius: 18, overflow: 'hidden', backgroundColor: '#1C1530', borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 6 },
  secaoBoxIcone: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  secaoBoxTitulo: { fontSize: 12.5, fontWeight: '700', color: '#FFFFFF', textAlign: 'center' },
  recomendadosCard: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, overflow: 'hidden', backgroundColor: COLORS.card },
  recomendadosIcone: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.85)', backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  recomendadosTitulo: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  recomendadosSub: { fontSize: 12, color: 'rgba(255,255,255,0.92)', lineHeight: 16, marginTop: 2 },
  recomendadosCta: { fontSize: 12, fontWeight: '800', color: '#FFFFFF', marginTop: 6 },
  seloCard: { flex: 1, minHeight: 140, borderRadius: 14, padding: 12, gap: 6, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border },
  seloTitulo: { fontSize: 12, fontWeight: '800', color: COLORS.textPrimary },
  seloSub: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 16, flexGrow: 1 },
  seloCta: { fontSize: 12, fontWeight: '800' },
  localLabel: { fontSize: 12, fontWeight: '500', color: COLORS.textSecondary },
  localCidade: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary },
  inboxBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerEsquerda: { justifyContent: 'center' },
  // Rodada 40 — logo trocado (novo gradiente no "LGBT+"). Aproveitei
  // pra padronizar o tamanho do logo do header: cada tela tinha um
  // valor diferente (150x36, 130x32, 140x32...) e ficava visivelmente
  // maior/menor dependendo da tela. Agora as 5 telas com logo no
  // header (index, events, profile, explore, category) usam 140x34.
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

  buscaContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 16,
    marginBottom: 4,
    paddingLeft: 18,
    paddingRight: 5,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.border,
  },
  buscaInput: { flex: 1, color: COLORS.textPrimary, fontSize: 14, fontWeight: '700' },

  atalhoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginHorizontal: 16,
    marginTop: 4,
    marginBottom: 12,
    paddingVertical: 8,
  },
  hojeLink: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginHorizontal: 20, marginTop: 10, minHeight: 32 },
  hojeLinkTexto: { fontSize: 13, fontWeight: '700', color: COLORS.pink },
  atalhoIcone: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  atalhoTitulo: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
  atalhoSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },

  catDica: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  catLinha: { gap: GAP_GRADE, paddingHorizontal: 16 },
  catTile: {
    height: 92,
    borderRadius: 14,
    backgroundColor: COR_TILE,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 4,
  },
  catTileLabel: { fontSize: 12, fontWeight: '700', color: COR_TILE_TEXTO },
  catEmBreve: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: COLORS.background,
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  catEmBreveTexto: { fontSize: 7, fontWeight: '800', color: COR_TILE, letterSpacing: 0.3 },
  catTileTrip: {
    backgroundColor: COLORS.pink,
    alignItems: 'stretch',
    justifyContent: 'space-between',
    padding: 12,
  },
  catTripTag: { alignSelf: 'flex-start', backgroundColor: '#FFFFFF', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  catTripTagTexto: { fontSize: 10, fontWeight: '800', color: '#C2185B', letterSpacing: 0.4 },
  catTripRodape: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  catTripTitulo: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },

  brasilCard: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 18,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: COR_TILE,
  },
  brasilTag: { fontSize: 11, fontWeight: '800', color: COLORS.purple, letterSpacing: 0.6 },
  brasilTitulo: { fontSize: 14, fontWeight: '800', color: COR_TILE_TEXTO, lineHeight: 18 },
  brasilBtn: {
    alignSelf: 'flex-start',
    marginTop: 6,
    backgroundColor: COR_TILE_TEXTO,
    borderRadius: 18,
    paddingHorizontal: 14,
    minHeight: 32,
    justifyContent: 'center',
  },
  brasilBtnTexto: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  brasilFaixa: { width: 72, backgroundColor: COLORS.pink, alignItems: 'center', justifyContent: 'center' },

  bannerScrollView: { marginBottom: 12 },
  bannerScrollContent: { paddingLeft: 16, paddingRight: 4 },
  bannerCard: {
    width: 280,
    height: 168,
    justifyContent: 'space-between',
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    marginRight: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    // Rodada 57 — adicionado pro banner "Membro Fundador" poder virar
    // ImageBackground (arte de marketing) sem o overlay escurecido
    // (emAltaOverlayTop/Bottom, absolute) vazar quadrado por cima dos
    // cantos arredondados do card.
    overflow: 'hidden',
  },
  bannerTopoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  bannerTag: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  bannerCtaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bannerCta: { fontSize: 12, fontWeight: '800' },
  bannerTagText: { fontSize: 10, fontWeight: '800', color: '#000' },
  bannerTitle: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 4 },
  bannerSub: { fontSize: 12, color: COLORS.textSecondary },
  // Rodada 56 (4ª rodada) — fileira de logos dos locais com selo "Membro
  // Fundador" dentro do banner (ver fundadorLogos/mostrarLogos no JSX).
  // Avatares pequenos de propósito ("reduzir as imagens", pedido da
  // Andrea) — bem diferente dos cards grandes de Em Alta/Destaque.
  bannerLogosRow: { flexDirection: 'row', alignItems: 'center' },
  bannerLogoAvatar: {
    marginRight: -8,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: COLORS.card,
  },
  bannerLogoImg: { width: 30, height: 30, borderRadius: 15 },
  bannerLogoImgVazio: {
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  bannerLogoMais: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.background,
    borderWidth: 2,
    borderColor: COLORS.card,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bannerLogoMaisTexto: { fontSize: 10, fontWeight: '800', color: COLORS.textSecondary },

  // Out/2026 — Home mais compacta (cabe mais coisa na primeira tela).
  secaoBloco: { marginBottom: 10, position: 'relative' },
  // Mesmo padrão de título de seção em todas as telas (igual Eventos): 17/800.
  sectionTituloPadrao: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary, paddingHorizontal: 16, marginBottom: 10 },
  sectionHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, marginBottom: 12 },
  sectionTitulo: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary },
  sectionSubtitulo: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
  sectionVerTudo: { fontSize: 12, fontWeight: '600', color: COLORS.pink },

  emptyInlineBox: { marginHorizontal: 16, backgroundColor: COLORS.card, borderRadius: 14, borderWidth: 1, borderColor: COLORS.border, padding: 16 },
  emptyInlineText: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 17 },

  categoriaScrollContent: { paddingHorizontal: 16, gap: 4 },
  categoriaHorizontalItem: { alignItems: 'center', width: 56 },
  categoriaGrade: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, rowGap: 8 },
  catItem: { alignItems: 'center', gap: 4, minHeight: 74 },
  saudacao: { marginHorizontal: 16, marginBottom: 12 },
  hojeCab: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 16, marginBottom: 12, marginTop: 6 },
  hojeTitulo: { ...TITULO_SECAO },
  cidadeQtd: { color: '#8E86A3', fontSize: 13, fontWeight: '600' },
  cidadeLista: { marginHorizontal: 16, backgroundColor: '#1C1530', borderRadius: 18, overflow: 'hidden' },
  // 03/12: era um segundo "cidadeLinha" (nome repetido); linhas da lista "Em <cidade>"
  cidadeItem: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  cidadeLinhaBorda: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.08)' },
  cidadeFoto: { width: 44, height: 44, borderRadius: 12 },
  cidadeNome: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  cidadeSub: { color: '#B8B0C8', fontSize: 12, marginTop: 2 },
  hojeVerTudo: { color: '#FF4FA3', fontSize: 13.5, fontWeight: '600' },
  verTudo: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 4 }, // 09/12/2026: só texto rosa (estilo iFood)
  hojeCartao: { width: 108 },
  hojeFlyer: { width: 108, height: 135, borderRadius: 12, overflow: 'hidden', backgroundColor: '#3B1C6B', alignItems: 'center', justifyContent: 'center' },
  hojeHora: { color: '#FF4FA3', fontSize: 10.5, fontWeight: '800', marginTop: 6 },
  hojeNome: { color: '#FFFFFF', fontSize: 13, lineHeight: 16, fontWeight: '700', marginTop: 2 },
  hojeCasa: { color: '#B8B0C8', fontSize: 11, marginTop: 2 },
  saudacaoTxt: { fontSize: 14, fontWeight: '600', color: '#E9E4F5', textShadowColor: 'rgba(0,0,0,0.65)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 },
  cidadeEscolhida: { backgroundColor: 'rgba(245,196,81,0.16)', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, marginLeft: 2 },
  cidadeEscolhidaTxt: { color: '#F5C451', fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  cidadeLinha: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2, alignSelf: 'flex-start', minHeight: 30 },
  cidadeTxt: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary, maxWidth: 260 },
  ultimasTitulo: { ...TITULO_SECAO, marginHorizontal: 16, marginBottom: 12 },
  ultimaItem: { width: 72, alignItems: 'center', gap: 6 },
  ultimaLogo: { width: 64, height: 64, borderRadius: 32, overflow: 'hidden', backgroundColor: '#2E2545', borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)', alignItems: 'center', justifyContent: 'center' },
  ultimaIni: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  ultimaNome: { color: COLORS.textPrimary, fontSize: 12, fontWeight: '600', textAlign: 'center', lineHeight: 15 },
  // 01/12/2026 — círculo cheio na cor da categoria (igual ao formato redondo do selo de Destaques), sem borda.
  catIcone: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  catIconeNeutro: { backgroundColor: '#1C1B26' },
  setaCats: { position: 'absolute', top: '38%', width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(28,21,48,0.92)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center', boxShadow: '0px 4px 10px rgba(0,0,0,0.45)' },
  emBreveSelo: { position: 'absolute', bottom: -3, backgroundColor: '#3A3150', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 },
  emBreveSeloTxt: { color: '#E9E3F7', fontSize: 8.5, fontWeight: '800' },
  setaCatsFaixa: { position: 'absolute', top: 0, width: 64, height: 46 }, // 14/12: seta centrada na altura dos círculos (44)
  catCirculoItem: { width: 70, alignItems: 'center', gap: 5 }, // 14/12: Home nova
  catCirculo: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  catRotulo: { fontSize: 11, lineHeight: 13, fontWeight: '600', color: COLORS.textPrimary, textAlign: 'center', paddingHorizontal: 0 }, // 03/12: 2 linhas ("Membros Fundadores")
  emBreveLinha: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginTop: 14, minHeight: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.05)' },
  emBreveLinhaTxt: { flex: 1, fontSize: 13, color: '#B8B0C8', fontWeight: '500' },
  folhaFundo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  folha: { backgroundColor: '#161520', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 16, paddingTop: 8 },
  folhaAlca: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: '#3A3950', marginBottom: 10 },
  folhaTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  folhaTitulo: { fontSize: 20, fontWeight: '800', color: COLORS.textPrimary },
  folhaFechar: { width: 44, height: 44, alignItems: 'flex-end', justifyContent: 'center' },
  folhaSub: { fontSize: 13, color: '#B8B0C8', marginBottom: 8 },
  folhaLinha: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderBottomWidth: 1, borderBottomColor: '#232230' },
  folhaIcone: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  folhaNome: { flex: 1, fontSize: 16, fontWeight: '600', color: COLORS.textPrimary },
  aviseMe: { height: 34, paddingHorizontal: 14, borderRadius: 17, borderWidth: 1, borderColor: '#FF4FA3', justifyContent: 'center' },
  aviseMeTxt: { fontSize: 13, fontWeight: '700', color: '#FF4FA3' },
  categoriaCircleDestaque: { borderColor: 'rgba(255,213,79,0.7)', backgroundColor: 'rgba(255,213,79,0.12)' },
  categoriaMais: { position: 'absolute', right: 4, top: 12, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(225,48,108,0.9)', alignItems: 'center', justifyContent: 'center' },
  categoriaCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.card,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 0,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  categoriaDisabled: { opacity: 0.5 },
  emBreveBadge: { position: 'absolute', bottom: -4, backgroundColor: COLORS.purple, paddingHorizontal: 4, paddingVertical: 1, borderRadius: 4 },
  emBreveTexto: { fontSize: 7, fontWeight: '800', color: '#FFF' },
  // Nomes de 2 palavras ("Bares & Vida Noturna") quebram em até 2 linhas.
  // Caixa da legenda com altura de 2 linhas e texto centralizado na vertical: nomes de uma linha
  // (Gastronomia, Cultura) ficam alinhados ao centro dos de duas (Festas & Eventos).
  categoriaLabelBox: { height: 30, marginTop: 8, alignSelf: 'stretch', justifyContent: 'center', alignItems: 'center' },
  categoriaLabel: { fontSize: 10, lineHeight: 12, fontWeight: '600', color: COLORS.textPrimary, textAlign: 'center' },

  carrosselPadding: { paddingHorizontal: 16, gap: 12 },

  emAltaCard: {
    // Rodada 47 tinha aumentado pra width 220/minHeight 260 ("deixar a
    // opção da foto um pouco maior") — Rodada 56 reduziu pra 172/188
    // (ainda grande demais pra Andrea) — Rodada 56 (2ª rodada de ajuste,
    // "vamos agora reduzir um pouco o tamanho") reduz mais uma vez.
    // Rodada 56 (4ª rodada) — card deixou de ser um único bloco com
    // padding uniforme (foto de fundo cobrindo tudo) e virou duas
    // metades empilhadas (emAltaCardFotoWrap + emAltaCardConteudo, ver
    // comentário no JSX) — por isso sem padding/gap aqui, cada metade
    // cuida do próprio espaçamento.
    width: 148,
    minHeight: 190,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  // Rodada 56 (4ª rodada) — metade de cima do card, só a foto (altura
  // fixa). backgroundColor é o fallback pra quando o local não tem foto
  // (CardContainer vira <View> nesse caso — ver fotoDestaqueUrl/CardContainer
  // no JSX) — mesmo sem foto, o cabeçalho (categoria/patrocinado/coração)
  // continua legível porque não depende mais de contraste em cima de
  // imagem.
  emAltaCardFotoWrap: {
    height: 84,
    backgroundColor: COLORS.border,
    padding: 8,
  },
  // Botão de favorito circular com fundo semi-transparente — antes o
  // coração ficava solto em cima do overlay escuro do card inteiro; sem
  // esse overlay (foto só ocupa a metade de cima agora), o próprio botão
  // precisa do fundo pra continuar legível em qualquer foto.
  emAltaFavBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(11, 11, 14, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Metade de baixo — fundo sólido (COLORS.card, nada de foto/overlay),
  // é o "deixar com fundo pra aparecer melhor" que a Andrea pediu pro
  // bairro/Instagram.
  emAltaCardConteudo: {
    flex: 1,
    padding: 10,
    gap: 4,
    justifyContent: 'space-between',
  },
  // Rodada 47 — troca do overlay único e escuro (0.55 uniforme, "afogava"
  // a cor da foto) por dois blocos empilhados simulando um gradiente sem
  // precisar de lib nova (expo-linear-gradient não está instalada e a
  // prática já estabelecida aqui é não adicionar dependência nova pra
  // isso — ver comentário de emAltaCardDestacado): o topo fica quase
  // transparente (foto respira, mais colorida) e só o rodapé escurece o
  // suficiente pra manter nome/meta legíveis por cima.
  emAltaOverlayTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '45%',
    backgroundColor: 'rgba(11, 11, 14, 0.08)',
  },
  emAltaOverlayBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '62%',
    backgroundColor: 'rgba(11, 11, 14, 0.75)',
  },
  // Rodada 43 — "tela brilhante" pedida pela Andrea pra locais que não
  // são freemium (pagam de verdade, ou ela marcou "destaque" manual no
  // /admin). RN não tem borda com gradiente nativo sem lib nova, então
  // usamos borda dourada + sombra pra ler como "brilho" sem adicionar
  // dependência nenhuma ao app.
  emAltaCardDestacado: {
    borderColor: COLORS.gold,
    borderWidth: 1.5,
    shadowColor: COLORS.gold,
    shadowOpacity: 0.45,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
  emAltaHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  emAltaHeaderLeftRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  emAltaLogoAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  emAltaDestaqueBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    alignSelf: 'flex-start',
    backgroundColor: COLORS.gold,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 4,
  },
  emAltaDestaqueBadgeText: { fontSize: 8, fontWeight: '800', color: '#000' },
  // Rodada 56 (4ª rodada) — variante âmbar de emAltaCardDestacado/
  // emAltaDestaqueBadge, só pra "Destaque da Semana" (ver comentário do
  // COLORS.amber lá em cima): mesmo visual de "brilho" do Em Alta, mas
  // com cor própria pra não parecer o mesmo selo "DESTAQUE" duas vezes.
  destaqueSemanaCardDestacado: {
    borderColor: COLORS.amber,
    borderWidth: 1.5,
    shadowColor: COLORS.amber,
    shadowOpacity: 0.45,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
  destaqueSemanaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    alignSelf: 'flex-start',
    backgroundColor: COLORS.amber,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 4,
  },
  // Rodada 57 (2ª rodada) — Andrea: "como melhorar as cores do início pra
  // não atrapalhar com a foto? [...] colocar fundo [...] na descrição bar?"
  // Fundo era rgba(255,213,79,0.15) — quase transparente, some em cima de
  // foto clara/colorida. Trocado pelo mesmo fundo escuro semi-transparente
  // do emAltaFavBtn (coração), pra ficar consistente e legível em
  // qualquer foto, mantendo o texto dourado por cima.
  emAltaCategoryBadge: { backgroundColor: 'rgba(11, 11, 14, 0.55)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  emAltaCategoryText: { fontSize: 10, fontWeight: '800', color: COLORS.gold },
  // Rodada 57 (2ª rodada) — mesmo ajuste do emAltaCategoryBadge acima (era
  // rgba(126,87,194,0.18), pouco contraste em cima de foto); texto roxo
  // continua legível sobre o fundo escuro.
  patrocinadoBadge: { backgroundColor: 'rgba(11, 11, 14, 0.55)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginLeft: 6 },
  patrocinadoBadgeText: { fontSize: 10, fontWeight: '800', color: COLORS.purple },
  // Rodada 47 — estilo criado pro Selo Dicas LGBT+ (borda/selo rosa,
  // "escolha editorial", nunca "espaço pago"). Rodada 56 (3ª rodada) —
  // o carrossel do Selo Dicas saiu da Home (virou banner + tela própria),
  // então seloDicasCard/seloDicasBadge/seloDicasBadgeText ficaram sem uso
  // aqui — deixados no styles por segurança (risco zero, é só CSS não
  // referenciado), não removidos. seloDicasSubtitulo continua em uso
  // (reaproveitado pelo subtítulo de "Destaque da Semana" — nome ficou
  // desatualizado, mas é só um estilo genérico de texto pequeno).
  seloDicasSubtitulo: { fontSize: 11, color: COLORS.textSecondary, paddingHorizontal: 16, marginTop: -6, marginBottom: 12 },
  seloDicasCard: {
    borderColor: COLORS.pink,
    borderWidth: 1.5,
    shadowColor: COLORS.pink,
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
  seloDicasBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.pink,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  seloDicasBadgeText: { fontSize: 10, fontWeight: '800', color: '#FFF' },
  // Rodada 56 (3ª rodada) — "talvez com um layout menor", pedido da
  // Andrea pro carrossel "Destaque da Semana" (que ocupou o lugar do
  // Selo Dicas). Só sobrescreve tamanho/padding em cima de emAltaCard —
  // resto do visual (cor dourada, badge, overlay) vem de
  // emAltaCardDestacado/emAltaDestaqueBadge, reaproveitados como estão.
  destaqueSemanaCard: {
    // Rodada 56 (4ª rodada) — card deitado (paisagem), tamanho FIXO
    // (não usa emAltaCard como base mais — self-contained), pra ficar
    // visualmente diferente dos cards em pé de "Em Alta" logo abaixo.
    // Reduzido de 260x104 pra 220x88 a pedido da Andrea ("reduzir um
    // pouco o tamanho") — texto continua com 1 linha (numberOfLines),
    // então cabe sem cortar nome/meta.
    width: 220,
    height: 88,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  emAltaTitle: { fontSize: 13, fontWeight: '800', color: COLORS.textPrimary, marginTop: 4 },
  emAltaMeta: { fontSize: 11, color: COLORS.textSecondary },
  emAltaFooterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  instaBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#232230', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  instaBtnText: { fontSize: 10, color: COLORS.textPrimary, fontWeight: '600' },

  agendaCard: { width: 150, borderRadius: 14, backgroundColor: COLORS.card, overflow: 'hidden', borderWidth: 1, borderColor: COLORS.border },
  agendaImageArea: { height: 64, backgroundColor: '#1A1926', justifyContent: 'center', alignItems: 'center', position: 'relative' },
  agendaContent: { padding: 8 },
  agendaHorario: { fontSize: 11, fontWeight: '700', color: COLORS.pink, marginBottom: 2 },
  agendaTitulo: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary },
  agendaDiferencial: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },

  turismoPropagandaCard: {
    width: 200,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'space-between',
    gap: 6,
  },
  turismoHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardHeaderRightRow: { flexDirection: 'row', alignItems: 'center' },
  turismoCategoryBadge: { fontSize: 10, fontWeight: '700', color: COLORS.safeSpace },
  turismoPromoBadge: { backgroundColor: 'rgba(76, 175, 125, 0.2)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  turismoPromoText: { fontSize: 9, fontWeight: '800', color: COLORS.safeSpace },
  turismoTitle: { fontSize: 12, fontWeight: '800', color: COLORS.textPrimary, marginTop: 4 },
  turismoDesc: { fontSize: 11, color: COLORS.textSecondary, lineHeight: 15 },
  turismoFooterRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  turismoBtnText: { fontSize: 11, fontWeight: '700', color: COLORS.safeSpace },

  experienciasGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16 },
  expChip: { backgroundColor: COLORS.card, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border },
  expChipText: { fontSize: 12, fontWeight: '600', color: COLORS.purple },

  carnavalCard: { marginHorizontal: 16, padding: 16, borderRadius: 16, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border },
  carnavalBadge: { alignSelf: 'flex-start', backgroundColor: 'rgba(126, 87, 194, 0.2)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginBottom: 8 },
  carnavalBadgeText: { fontSize: 9, fontWeight: '800', color: COLORS.purple },
  carnavalTitle: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 4 },
  carnavalSub: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 12 },
  carnavalBtn: { height: 40, backgroundColor: COLORS.purple, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  carnavalBtnText: { fontSize: 12, fontWeight: '700', color: '#FFF' },
});
