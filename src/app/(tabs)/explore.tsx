// dez/2026 (B10) — aba Explorar redesenhada (desenho "Explorar"): mapa na tela inteira.
//   · busca flutuante + botão de filtros (modal de sempre) e pílulas rápidas:
//     Aberto agora · Festas hoje · Lugar seguro · Com cupom · Prove grátis
//   · pins: Fundador e Premium com o logo num círculo branco (borda dourada no Fundador, roxa no Premium);
//     os demais como ponto na cor da categoria. Minha posição: o ponto azul do próprio mapa.
//   · gaveta "Perto de você agora · N lugares": cartões laterais (foto, nome, Nº, tipo · distância · Aberto,
//     agenda de hoje ou cupom). Tocar no pin traz o cartão; tocar no cartão abre a casa.
//   · a legenda virou o botão "Cores".
// Localização (App Store 5.1.1): ao abrir, só usa a posição que o celular JÁ liberou; o pedido do sistema
// só acontece quando a pessoa liga "Perto de mim" (nos filtros), como antes.
// Versão anterior: _to_delete/antes-dez-2026/src__app__(tabs)__explore.tsx
import FotoRedonda from '../../components/publico/FotoRedonda';
import { TITULO_SECAO } from '../../constants/theme';
import { ComSeloFundador } from '../../components/SeloFundador';
import { Feather } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import MapView, { Marker } from '../../components/MapaExplorar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { carregarDadosMapa, DadosMapa } from '../../components/explorar/dadosDoMapa';
import { COR } from '../../components/publico/tema';
import { CATEGORIAS, CATEGORIA_ORDER, CATEGORIA_REAL_LABEL, CategoriaSlugUI } from '../../lib/categorias';
import { abertoAgora } from '../../lib/horario';
import { useLocation } from '../../hooks/useLocation';
import { useMarcasAtivas } from '../../lib/marcas';
import { supabase } from '../../lib/supabase';
import { useRastrearTela } from '../../lib/usoTelas';
import { BOTAO } from '../../components/ui/Botao';

const COLORS = {
  background: COR.fundo,
  card: COR.cartao,
  border: COR.separador,
  textPrimary: COR.texto,
  textSecondary: COR.detalhe,
  textMuted: COR.fraco,
  pink: COR.rosa,
  purple: COR.roxo,
  gold: COR.dourado,
};

// Cor de cada categoria REAL (public.categoria_tipo) derivada da mesma
// fonte usada em Home/Categorias/Turismo (src/lib/categorias.ts), pra não
// duplicar taxonomia — cada valor real do enum aponta pra 1 slug de UI e
// herda a cor dele.
const CATEGORIA_COR_POR_REAL: Record<string, string> = {};
Object.values(CATEGORIAS).forEach((c) => {
  if (c.categoriaReal) CATEGORIA_COR_POR_REAL[c.categoriaReal] = c.color;
});

// Categorias que de fato têm locais reais no mapa (as com categoriaReal
// definido). "Festas" fica de fora do filtro do mapa porque não é uma
// categoria de local — é a aba Eventos.
const CATEGORIAS_COM_LOCAL_REAL = CATEGORIA_ORDER.filter((slug) => CATEGORIAS[slug].categoriaReal);
const CATEGORIAS_LEGENDA = CATEGORIAS_COM_LOCAL_REAL.filter((slug) => !CATEGORIAS[slug].emBreve);

// public.publico_tag real = ['todos','lesbica','gay','trans','bi','ursos'].
// "Safe Space" não é um publico_tag — é a coluna booleana `safe_space` de `locais`.
const PUBLICO_FILTERS: { slug: 'gay' | 'lesbica' | 'trans' | 'bi' | 'ursos'; label: string }[] = [
  { slug: 'gay', label: 'Gay' },
  { slug: 'lesbica', label: 'Lésbica' },
  { slug: 'trans', label: 'Trans & NB' },
  { slug: 'bi', label: 'Bi' },
  { slug: 'ursos', label: 'Bears & Ursos' },
];
let idadeConfirmadaMapa = false;
const SAFE_SPACE_FILTER_SLUG = 'safe_space';

type Rapido = 'aberto' | 'festa' | 'seguro' | 'cupom' | 'prove';
const RAPIDOS: { k: Rapido; t: string }[] = [
  { k: 'aberto', t: 'Aberto agora' },
  { k: 'festa', t: 'Festas hoje' },
  { k: 'seguro', t: 'Lugar seguro' },
  { k: 'cupom', t: 'Com cupom' },
  { k: 'prove', t: 'Prove grátis' },
];

interface LocalMapa {
  id: string;
  nome: string;
  categoria: string;
  subcategoria: string | null;
  bairro: string | null;
  bairro_exibicao?: string | null;
  cidade: string;
  lat: number;
  lng: number;
  instagram: string | null;
  rating_media: number;
  rating_total: number;
  plano_destaque: string;
  safe_space: boolean;
  publico_tags: string[];
  logo_url: string | null;
  foto_capa_url: string | null;
  plano_comercial: string | null;
  plano_comercial_status: string | null;
  horario_funcionamento: any;
  local_badges: { rotulo: string; cor_tag: string; ativo: boolean }[] | null;
}

function distanciaKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
const textoDist = (km: number) => (km < 1 ? `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m` : `${km.toFixed(1).replace('.', ',')} km`);

// Nível do pin: Fundador (plano ativo ou selo real) > Premium (plano ativo) > demais.
function nivelDoPin(l: LocalMapa): 'fundador' | 'premium' | 'ponto' {
  const ativo = (l.plano_comercial_status ?? 'ativo') === 'ativo';
  if ((ativo && l.plano_comercial === 'fundador') || (l.local_badges || []).some((b) => b.ativo && /fundador/i.test(b.rotulo))) return 'fundador';
  if (ativo && l.plano_comercial === 'premium') return 'premium';
  return 'ponto';
}

const LARGURA_CARTAO = 280;
const GAP_CARTAO = 10;

export default function ExploreScreen() {
  useRastrearTela('mapa');
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [locais, setLocais] = useState<LocalMapa[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoriasAtivas, setCategoriasAtivas] = useState<CategoriaSlugUI[]>([]);
  const [publicosAtivos, setPublicosAtivos] = useState<string[]>([]);
  const [pertoDeMim, setPertoDeMim] = useState(false);
  const [modalFiltrosVisivel, setModalFiltrosVisivel] = useState(false);
  const [rapidos, setRapidos] = useState<Rapido[]>([]);
  const [verCores, setVerCores] = useState(false);
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [dados, setDados] = useState<DadosMapa>({ extras: {}, festaHoje: new Set(), comSelo: new Set(), localDoCupom: {} });
  const marcas = useMarcasAtivas();
  const lista = useRef<FlatList<any>>(null);
  const mapa = useRef<any>(null); // 03/12/2026: para levar o mapa até a cidade com lugares

  // "Perto de mim" pede a localização (como antes); sem ele, usa só a posição que o celular já liberou.
  const { coords } = useLocation(pertoDeMim);
  const [posSilenciosa, setPosSilenciosa] = useState<{ latitude: number; longitude: number } | null>(null);
  // 12/12/2026 — o mapa não mostrava a localização real: só lia a "última posição conhecida" (podia vir velha ou vazia)
  // e a câmera nunca se movia até ela. Agora: com permissão já dada, pega a posição atual (cai na última conhecida se demorar)
  // e leva o mapa até lá; sem permissão, aparece o botão "Ativar minha localização" (o pedido do sistema só vem no toque).
  const [semPermissao, setSemPermissao] = useState(false);
  const [buscandoPos, setBuscandoPos] = useState(false);
  const jaCentralizou = useRef(false);
  const irParaMim = useCallback((p: { latitude: number; longitude: number }) => {
    mapa.current?.animateToRegion?.({ latitude: p.latitude, longitude: p.longitude, latitudeDelta: 0.04, longitudeDelta: 0.04 }, 700);
  }, []);
  const lerPosicao = useCallback(async () => {
    const ultima = await Location.getLastKnownPositionAsync().catch(() => null);
    if (ultima) setPosSilenciosa({ latitude: ultima.coords.latitude, longitude: ultima.coords.longitude });
    const atual = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).catch(() => null),
      new Promise<null>((r) => setTimeout(() => r(null), 8000)),
    ]);
    const u = atual || ultima;
    if (u) setPosSilenciosa({ latitude: u.coords.latitude, longitude: u.coords.longitude });
    return u ? { latitude: u.coords.latitude, longitude: u.coords.longitude } : null;
  }, []);
  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const p = await Location.getForegroundPermissionsAsync();
        if (p.status !== 'granted') { if (vivo) setSemPermissao(true); return; }
        await lerPosicao();
      } catch {}
    })();
    return () => { vivo = false; };
  }, [lerPosicao]);
  // Botão "Ativar minha localização" / "Minha localização": pede a permissão só quando a pessoa toca.
  const ativarLocalizacao = async () => {
    if (buscandoPos) return;
    setBuscandoPos(true);
    try {
      const p = await Location.requestForegroundPermissionsAsync();
      if (p.status !== 'granted') {
        Alert.alert('Localização desligada', 'Para ver onde você está no mapa, ative a localização do Dicas LGBT+ nos Ajustes do celular.');
        return;
      }
      setSemPermissao(false);
      const u = await lerPosicao();
      if (u) irParaMim(u);
    } catch {} finally { setBuscandoPos(false); }
  };
  const posicao = coords || posSilenciosa;
  // Primeira posição real que chega: leva a câmera até ela (o mapa já estava aberto numa região de partida).
  useEffect(() => {
    if (!posicao || jaCentralizou.current || loading) return;
    jaCentralizou.current = true;
    const t = setTimeout(() => irParaMim(posicao), 400);
    return () => clearTimeout(t);
  }, [posicao, loading, irParaMim]);

  const carregarLocais = useCallback(async () => {
    setLoading(true);
    const base = 'id, nome, categoria, subcategoria, bairro, bairro_exibicao, cidade, lat, lng, instagram, rating_media, rating_total, plano_destaque, safe_space, publico_tags, local_badges(rotulo, cor_tag, ativo)';
    const consultar = (campos: string) => supabase.from('locais').select(campos).eq('status', 'aprovado').not('lat', 'is', null).not('lng', 'is', null).limit(200);
    let { data, error } = await consultar(`${base}, logo_url, foto_capa_url, plano_comercial, plano_comercial_status, horario_funcionamento`);
    if (error) ({ data, error } = await consultar(base)); // campos novos faltando: segue com os de antes
    if (error) {
      console.error('Erro ao carregar locais do mapa:', error.message);
      setLocais([]);
    } else {
      setLocais((data as any) ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    carregarLocais();
  }, [carregarLocais]);

  // Cupom de hoje, agenda de hoje, Nº, festas hoje e selo Lugar seguro (em lote).
  const idsLocais = locais.map((l) => l.id).join(',');
  useEffect(() => {
    if (!idsLocais) return;
    let vivo = true;
    carregarDadosMapa(idsLocais.split(',')).then((d) => { if (vivo) setDados(d); }).catch(() => {});
    return () => { vivo = false; };
  }, [idsLocais]);

  // Casas com ação de marca no ar (local_ids da ação ou cupom da casa na ação).
  const comProve = useMemo(() => {
    const s = new Set<string>();
    for (const m of marcas) {
      (m.local_ids || []).forEach((id) => s.add(id));
      (m.cupom_ids || []).forEach((c) => { const l = dados.localDoCupom[c]; if (l) s.add(l); });
    }
    return s;
  }, [marcas, dados.localDoCupom]);

  const locaisFiltrados = useMemo(() => {
    const termo = search.trim().toLowerCase();

    const comDistancia = locais.map((local) => ({
      ...local,
      distanceKm:
        posicao && local.lat != null && local.lng != null
          ? distanciaKm(posicao.latitude, posicao.longitude, local.lat, local.lng)
          : null,
    }));

    const filtrados = comDistancia.filter((local) => {
      const atendeCategoria =
        categoriasAtivas.length === 0 ||
        categoriasAtivas.some((slug) => CATEGORIAS[slug].categoriaReal === local.categoria);

      const atendePublico =
        publicosAtivos.length === 0 ||
        publicosAtivos.every((slug) =>
          slug === SAFE_SPACE_FILTER_SLUG ? local.safe_space : (local.publico_tags || []).includes(slug)
        );

      const atendeBusca =
        termo === '' ||
        local.nome.toLowerCase().includes(termo) ||
        (local.bairro || '').toLowerCase().includes(termo) ||
        local.cidade.toLowerCase().includes(termo);

      const atendeRapido = rapidos.every((r) =>
        r === 'aberto' ? abertoAgora(local)
          : r === 'festa' ? dados.festaHoje.has(local.id)
          : r === 'seguro' ? dados.comSelo.has(local.id)
          : r === 'cupom' ? !!dados.extras[local.id]?.cupom
          : comProve.has(local.id)
      );

      return atendeCategoria && atendePublico && atendeBusca && atendeRapido;
    });

    if (posicao) filtrados.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
    return filtrados;
  }, [locais, categoriasAtivas, publicosAtivos, search, posicao, rapidos, dados, comProve]);

  // Gaveta: os mais perto (ou, sem localização, os de plano maior primeiro).
  // 03/12/2026 (Andrea: "melhorar UX") — "Perto de você" só com o que está a até 50 km. Longe de tudo (ex.: Porto Nacional),
  // a gaveta diz isso e oferece a cidade com lugares mais próxima, em vez de listar São Paulo como se fosse perto.
  const RAIO_PERTO_KM = 50;
  const pertoDeVerdade = useMemo(() => (posicao ? locaisFiltrados.filter((l) => l.distanceKm != null && l.distanceKm <= RAIO_PERTO_KM) : locaisFiltrados), [locaisFiltrados, posicao]);
  const cidadeMaisPerto = useMemo(() => {
    if (!posicao || pertoDeVerdade.length > 0) return null;
    // 03/12/2026: cidade vazia no cadastro deixava a frase "O mais perto é , a 1263 km" — usa o mais perto que tem cidade
    const maisPerto = locaisFiltrados.find((l) => l.distanceKm != null && !!(l.cidade || '').trim()) || locaisFiltrados.find((l) => l.distanceKm != null);
    if (!maisPerto) return null;
    const daCidade = locaisFiltrados.filter((l) => l.cidade === maisPerto.cidade && l.lat != null && l.lng != null);
    const lat = daCidade.reduce((n, l) => n + (l.lat as number), 0) / daCidade.length;
    const lng = daCidade.reduce((n, l) => n + (l.lng as number), 0) / daCidade.length;
    return { nome: maisPerto.cidade, km: maisPerto.distanceKm as number, lat, lng, locais: daCidade };
  }, [posicao, pertoDeVerdade, locaisFiltrados]);
  const [vendoCidade, setVendoCidade] = useState(false);
  const irParaCidade = () => {
    if (!cidadeMaisPerto) return;
    setVendoCidade(true);
    mapa.current?.animateToRegion?.({ latitude: cidadeMaisPerto.lat, longitude: cidadeMaisPerto.lng, latitudeDelta: 0.12, longitudeDelta: 0.12 }, 700);
  };
  const perto = useMemo(() => {
    // 02/12/2026: sempre Fundadores primeiro, depois Premium, depois os demais; dentro de cada grupo, o mais perto primeiro.
    const ordem = { fundador: 0, premium: 1, ponto: 2 } as const;
    const fonte = cidadeMaisPerto && vendoCidade ? cidadeMaisPerto.locais : pertoDeVerdade;
    const base = [...fonte].sort((a, b) => ordem[nivelDoPin(a)] - ordem[nivelDoPin(b)] || (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
    return base.slice(0, 30);
  }, [pertoDeVerdade, cidadeMaisPerto, vendoCidade]);

  const handleToggleCategoria = (slug: CategoriaSlugUI) => {
    if (CATEGORIAS[slug].emBreve) return;
    setCategoriasAtivas((prev) => (prev.includes(slug) ? prev.filter((f) => f !== slug) : [...prev, slug]));
  };

  // 18+: mesma confirmação de idade da Home (vale até fechar o app).
  const aoTocarCategoria = (slug: CategoriaSlugUI) => {
    if (slug === 'mais18' && !categoriasAtivas.includes(slug) && !idadeConfirmadaMapa) {
      Alert.alert('Conteúdo para maiores de 18 anos', 'Esta categoria reúne espaços adultos. Você confirma que tem 18 anos ou mais?', [
        { text: 'Voltar', style: 'cancel' },
        { text: 'Tenho 18 anos ou mais', onPress: () => { idadeConfirmadaMapa = true; handleToggleCategoria(slug); } },
      ]);
      return;
    }
    handleToggleCategoria(slug);
  };

  const handleTogglePublico = (slug: string) => {
    setPublicosAtivos((prev) => (prev.includes(slug) ? prev.filter((f) => f !== slug) : [...prev, slug]));
  };

  const limparFiltros = () => {
    setCategoriasAtivas([]);
    setPublicosAtivos([]);
    setPertoDeMim(false);
    setRapidos([]);
  };

  const totalFiltros = categoriasAtivas.length + publicosAtivos.length + (pertoDeMim ? 1 : 0);

  const regiaoInicial = useMemo(() => {
    const comCoord = locais.find((l) => l.lat != null && l.lng != null);
    return {
      latitude: posSilenciosa?.latitude ?? comCoord?.lat ?? -23.5558,
      longitude: posSilenciosa?.longitude ?? comCoord?.lng ?? -46.6396,
      latitudeDelta: 0.08,
      longitudeDelta: 0.08,
    };
  }, [locais, posSilenciosa]);

  // Tocar no pin: traz o cartão da casa para a gaveta (entra na lista se não estava).
  const tocarPin = (id: string) => {
    setSelecionado(id);
    const i = perto.findIndex((l) => l.id === id);
    if (i >= 0) lista.current?.scrollToOffset({ offset: Math.max(0, i * (LARGURA_CARTAO + GAP_CARTAO)), animated: true });
  };
  const cartoes = useMemo(() => {
    if (!selecionado || perto.some((l) => l.id === selecionado)) return perto;
    const extra = locaisFiltrados.find((l) => l.id === selecionado);
    return extra ? [extra, ...perto] : perto;
  }, [perto, selecionado, locaisFiltrados]);
  useEffect(() => {
    if (!selecionado) return;
    const i = cartoes.findIndex((l) => l.id === selecionado);
    if (i >= 0) lista.current?.scrollToOffset({ offset: Math.max(0, i * (LARGURA_CARTAO + GAP_CARTAO)), animated: true });
  }, [selecionado, cartoes]);

  return (
    <View style={styles.container}>
      {/* MAPA NA TELA INTEIRA — na versão web (link de demonstração) fica só de vitrine, sem toque. */}
      <View style={StyleSheet.absoluteFill} pointerEvents={Platform.OS === 'web' ? 'none' : 'auto'}>
        {loading ? (
          <View style={styles.mapLoading}>
            <ActivityIndicator color={COLORS.pink} />
          </View>
        ) : (
          <MapView
            style={StyleSheet.absoluteFill}
            ref={mapa}
            initialRegion={regiaoInicial}
            customMapStyle={darkMapStyle}
            showsUserLocation
            showsMyLocationButton={false}
            showsCompass={false}
          >
            {locaisFiltrados.map((local) => {
              const nivel = nivelDoPin(local);
              const marcado = selecionado === local.id;
              if (nivel !== 'ponto') {
                const logo = local.logo_url || local.foto_capa_url;
                return (
                  <Marker
                    key={local.id}
                    coordinate={{ latitude: local.lat, longitude: local.lng }}
                    onPress={() => tocarPin(local.id)}
                    zIndex={nivel === 'fundador' ? 3 : 2}
                    accessibilityLabel={local.nome}
                  >
                    <View style={[
                      styles.pinLogo,
                      { borderColor: nivel === 'fundador' ? COLORS.gold : COLORS.purple, width: nivel === 'fundador' ? 50 : 42, height: nivel === 'fundador' ? 50 : 42, borderRadius: nivel === 'fundador' ? 25 : 21 },
                      marcado && styles.pinMarcado,
                    ]}>
                      {logo ? (
                        <Image source={{ uri: logo }} style={styles.pinLogoImg} resizeMode="contain" />
                      ) : (
                        <Text style={styles.pinLogoTxt}>{local.nome.trim().slice(0, 2).toUpperCase()}</Text>
                      )}
                    </View>
                  </Marker>
                );
              }
              return (
                <Marker
                  key={local.id}
                  coordinate={{ latitude: local.lat, longitude: local.lng }}
                  onPress={() => tocarPin(local.id)}
                  tracksViewChanges={false}
                  accessibilityLabel={local.nome}
                >
                  <View style={[styles.pinPonto, { backgroundColor: CATEGORIA_COR_POR_REAL[local.categoria] || COLORS.pink }, marcado && styles.pinMarcado]} />
                </Marker>
              );
            })}
          </MapView>
        )}
      </View>

      {/* BUSCA FLUTUANTE + FILTROS + PÍLULAS RÁPIDAS */}
      <View style={[styles.topo, { top: insets.top + 8 }]} pointerEvents="box-none">
        {/* 02/12/2026 — mesmo topo das outras telas: voltar + busca (com o botão de filtros dentro) */}
        <View style={styles.topoLinha}>
        <TouchableOpacity
          style={styles.topoVoltar}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)' as any))}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
        >
          <Feather name="chevron-left" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.searchBar}>
          <Feather name="search" size={18} color="#B8B0C8" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Buscar no mapa"
            placeholderTextColor={COLORS.textSecondary}
            style={styles.searchInput}
            accessibilityLabel="Buscar no mapa"
            keyboardAppearance="dark"
          />
          {search !== '' && (
            <TouchableOpacity onPress={() => setSearch('')} style={styles.limparBusca} accessibilityRole="button" accessibilityLabel="Limpar busca">
              <Feather name="x" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.btnFiltros} onPress={() => setModalFiltrosVisivel(true)} accessibilityRole="button" accessibilityLabel={totalFiltros > 0 ? `Filtros, ${totalFiltros} ligados` : 'Filtros'}>
            <Feather name="sliders" size={17} color={COLORS.textPrimary} />
            {totalFiltros > 0 && (
              <View style={styles.badgeFiltro}>
                <Text style={styles.badgeFiltroText}>{totalFiltros}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
        </View>

        {/* 12/12/2026 — categorias numa fileira que rola para o lado (antes só dava para escolher dentro dos Filtros). */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rapidosLinha} style={{ marginTop: 8 }}>
          <TouchableOpacity
            style={[styles.rapido, categoriasAtivas.length === 0 && styles.rapidoOn]}
            onPress={() => setCategoriasAtivas([])}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityState={{ selected: categoriasAtivas.length === 0 }}
          >
            <Text style={[styles.rapidoTxt, categoriasAtivas.length === 0 && { color: COR.textoSobreRosa }]}>Todas</Text>
          </TouchableOpacity>
          {CATEGORIAS_LEGENDA.map((slug) => {
            const on = categoriasAtivas.includes(slug);
            const cor = CATEGORIAS[slug].color;
            return (
              <TouchableOpacity
                key={slug}
                style={[styles.rapido, styles.catChip, on && { backgroundColor: `${cor}33`, borderColor: cor }]}
                onPress={() => aoTocarCategoria(slug)}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
              >
                <View style={[styles.coresBolinha, { backgroundColor: cor }]} />
                <Text style={[styles.rapidoTxt, on && { color: '#FFF' }]}>{CATEGORIAS[slug].label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rapidosLinha} style={{ marginTop: 6 }}>
          {RAPIDOS.map((r) => {
            const on = rapidos.includes(r.k);
            return (
              <TouchableOpacity
                key={r.k}
                style={[styles.rapido, on && styles.rapidoOn]}
                onPress={() => setRapidos((v) => (on ? v.filter((x) => x !== r.k) : [...v, r.k]))}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.rapidoTxt, on && { color: COR.textoSobreRosa }]}>{r.t}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Legenda: botão pequeno "Cores" */}
        <View style={styles.coresLinha} pointerEvents="box-none">
          <View style={styles.coresTopo} pointerEvents="box-none">
            <TouchableOpacity
              style={[styles.btnCores, semPermissao && styles.btnLocAtivar]}
              onPress={() => (semPermissao || !posicao ? ativarLocalizacao() : irParaMim(posicao))}
              accessibilityRole="button"
              accessibilityLabel={semPermissao ? 'Ativar minha localização' : 'Ir para minha localização'}
            >
              {buscandoPos ? <ActivityIndicator size="small" color={COLORS.textPrimary} /> : <Feather name="navigation" size={13} color={semPermissao ? COR.textoSobreRosa : COLORS.pink} />}
              <Text style={[styles.btnCoresTxt, semPermissao && { color: COR.textoSobreRosa }]}>{semPermissao ? 'Ativar minha localização' : 'Minha localização'}</Text>
            </TouchableOpacity>
          <TouchableOpacity style={styles.btnCores} onPress={() => setVerCores((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: verCores }} accessibilityLabel="Cores das categorias no mapa">
            <View style={styles.coresBolinhas}>
              {CATEGORIAS_LEGENDA.slice(0, 3).map((slug) => <View key={slug} style={[styles.coresBolinha, { backgroundColor: CATEGORIAS[slug].color }]} />)}
            </View>
            <Text style={styles.btnCoresTxt}>Cores</Text>
          </TouchableOpacity>
          </View>
          {verCores && (
            <View style={styles.legenda}>
              {CATEGORIAS_LEGENDA.map((slug) => (
                <View key={slug} style={styles.legendaItem}>
                  <View style={[styles.legendaBolinha, { backgroundColor: CATEGORIAS[slug].color }]} />
                  <Text style={styles.legendaTexto}>{CATEGORIAS[slug].label}</Text>
                </View>
              ))}
              <View style={styles.legendaItem}>
                <View style={[styles.legendaBolinha, { backgroundColor: '#FFF', borderWidth: 2, borderColor: COLORS.gold }]} />
                <Text style={styles.legendaTexto}>Membro Fundador</Text>
              </View>
              <View style={styles.legendaItem}>
                <View style={[styles.legendaBolinha, { backgroundColor: '#FFF', borderWidth: 2, borderColor: COLORS.purple }]} />
                <Text style={styles.legendaTexto}>Premium</Text>
              </View>
            </View>
          )}
        </View>
      </View>

      {/* GAVETA "Perto de você agora" */}
      <View style={styles.gaveta}>
        <View style={styles.gavetaAlca} />
        <View style={styles.gavetaCab}>
          <Text style={styles.gavetaTitulo} numberOfLines={1}>{cidadeMaisPerto && vendoCidade ? `Em ${cidadeMaisPerto.nome}` : posicao ? 'Perto de você agora' : 'Lugares no mapa'}</Text>
          {!loading && perto.length > 0 && <Text style={styles.gavetaQtd}>{perto.length} {perto.length === 1 ? 'lugar' : 'lugares'}</Text>}
        </View>
        {!loading && cidadeMaisPerto && !vendoCidade ? (
          <View style={styles.longe}>
            <View style={styles.longeIcone}><Feather name="compass" size={18} color="#FFF" /></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.longeTit} numberOfLines={1}>Nada por aqui ainda</Text>
              <Text style={styles.longeSub} numberOfLines={2}>{(cidadeMaisPerto.nome || '').trim() ? `Os mais próximos ficam em ${cidadeMaisPerto.nome.trim()}, a ${Math.round(cidadeMaisPerto.km).toLocaleString('pt-BR')} km daqui.` : `O lugar mais próximo fica a ${Math.round(cidadeMaisPerto.km).toLocaleString('pt-BR')} km daqui.`}</Text>
            </View>
            <TouchableOpacity style={styles.longeBtn} onPress={irParaCidade} accessibilityRole="button" accessibilityLabel={`Ver ${cidadeMaisPerto.nome} no mapa`}>
              <Text style={styles.longeBtnTxt}>Ver no mapa</Text>
            </TouchableOpacity>
          </View>
        ) : !loading && cartoes.length === 0 ? (
          <Text style={styles.emptyText}>
            {locais.length === 0 ? 'Ainda não há locais aprovados no mapa.' : 'Nenhum lugar com esses filtros.'}
          </Text>
        ) : (
          <FlatList
            ref={lista}
            horizontal
            data={cartoes}
            keyExtractor={(l) => l.id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, gap: GAP_CARTAO }}
            getItemLayout={(_, i) => ({ length: LARGURA_CARTAO + GAP_CARTAO, offset: i * (LARGURA_CARTAO + GAP_CARTAO), index: i })}
            renderItem={({ item: l }) => {
              const nivel = nivelDoPin(l);
              const ex = dados.extras[l.id] || {};
              const aberto = abertoAgora(l);
              const tipo = l.subcategoria || CATEGORIA_REAL_LABEL[l.categoria] || l.categoria;
              const linha2 = [tipo, l.bairro_exibicao || l.bairro, l.distanceKm != null && l.distanceKm < 200 ? textoDist(l.distanceKm) : null].filter(Boolean).join(' · ');
              const linhaDia = ex.agenda || ex.cupom;
              const marcado = selecionado === l.id;
              return (
                <Pressable
                  style={({ pressed }) => [
                    styles.cartao,
                    marcado && { borderColor: COLORS.pink },
                    pressed && { opacity: 0.85 },
                  ]}
                  onPress={() => router.push(`/business/${l.id}` as any)}
                  accessibilityRole="button"
                  accessibilityLabel={[l.nome, ex.numero ? `Fundador número ${ex.numero}` : null, linha2, aberto ? 'Aberto agora' : null, linhaDia].filter(Boolean).join('. ')}
                >
                  <ComSeloFundador ativo={nivel === 'fundador'} tamanho={20} sobra={0}>
                  <View style={styles.cartaoFoto}>
                    {l.logo_url || l.foto_capa_url ? <FotoRedonda logo={l.logo_url} foto={l.foto_capa_url} /> : <Feather name="map-pin" size={20} color={CATEGORIA_COR_POR_REAL[l.categoria] || COLORS.pink} />}
                  </View>
                  </ComSeloFundador>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={styles.cartaoNome} numberOfLines={1}>{l.nome}</Text>
                      {nivel === 'fundador' && !!ex.numero && <Text style={styles.cartaoNumero}>Nº {String(ex.numero).padStart(2, '0')}</Text>}
                      {nivel === 'premium' && <View style={styles.cartaoDestaque}><Text style={styles.cartaoDestaqueTxt}>Destaque</Text></View>}
                    </View>
                    <Text style={styles.cartaoSub} numberOfLines={1}>
                      {linha2}
                      {aberto ? <Text style={{ color: COR.verde }}>{' · Aberto'}</Text> : null}
                    </Text>
                    {!!linhaDia && <Text style={[styles.cartaoDia, !ex.agenda && { color: '#F7B955' }]} numberOfLines={1}>{linhaDia}</Text>}
                  </View>
                </Pressable>
              );
            }}
          />
        )}
      </View>

      {/* MODAL DE FILTROS (o mesmo de antes, + "Perto de mim") */}
      <Modal visible={modalFiltrosVisivel} transparent animationType="slide" onRequestClose={() => setModalFiltrosVisivel(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Filtros do mapa</Text>
              <TouchableOpacity onPress={() => setModalFiltrosVisivel(false)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Fechar filtros">
                <Feather name="x" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
              <View style={styles.pertoLinha}>
                <Feather name="navigation" size={16} color={COLORS.textPrimary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.pertoTit}>Perto de mim</Text>
                  <Text style={styles.pertoSub}>Usa sua localização para ordenar por distância</Text>
                </View>
                <Switch
                  value={pertoDeMim}
                  onValueChange={setPertoDeMim}
                  trackColor={{ true: COR.verde, false: '#3A3150' }}
                  thumbColor="#FFF"
                  ios_backgroundColor="#3A3150"
                  accessibilityLabel="Perto de mim"
                />
              </View>

              <Text style={[styles.modalSectionTitle, { marginTop: 18 }]}>Público & Perfil</Text>
              <View style={styles.modalGrid}>
                <TouchableOpacity
                  style={[
                    styles.modalChip,
                    publicosAtivos.includes(SAFE_SPACE_FILTER_SLUG) && {
                      borderColor: COLORS.purple,
                      backgroundColor: 'rgba(168, 85, 247, 0.15)',
                    },
                  ]}
                  onPress={() => handleTogglePublico(SAFE_SPACE_FILTER_SLUG)}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityState={{ selected: publicosAtivos.includes(SAFE_SPACE_FILTER_SLUG) }}
                >
                  <Text
                    style={[
                      styles.modalChipText,
                      publicosAtivos.includes(SAFE_SPACE_FILTER_SLUG) && { color: COLORS.purple, fontWeight: '700' },
                    ]}
                  >
                    Safe Space
                  </Text>
                </TouchableOpacity>
                {PUBLICO_FILTERS.map((pub) => {
                  const isSelected = publicosAtivos.includes(pub.slug);
                  return (
                    <TouchableOpacity
                      key={pub.slug}
                      style={[
                        styles.modalChip,
                        isSelected && { borderColor: COLORS.purple, backgroundColor: 'rgba(168, 85, 247, 0.15)' },
                      ]}
                      onPress={() => handleTogglePublico(pub.slug)}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                    >
                      <Text style={[styles.modalChipText, isSelected && { color: COLORS.purple, fontWeight: '700' }]}>
                        {pub.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.modalSectionTitle, { marginTop: 20 }]}>Categorias do Local</Text>
              <View style={styles.modalGrid}>
                {CATEGORIA_ORDER.map((slug) => {
                  const cat = CATEGORIAS[slug];
                  const isSelected = categoriasAtivas.includes(slug);
                  const isEmBreve = !!cat.emBreve;

                  return (
                    <TouchableOpacity
                      key={slug}
                      style={[
                        styles.modalChip,
                        isSelected && { borderColor: cat.color, backgroundColor: `${cat.color}15` },
                        isEmBreve && { opacity: 0.4 },
                      ]}
                      onPress={() => handleToggleCategoria(slug)}
                      activeOpacity={isEmBreve ? 1 : 0.8}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected, disabled: isEmBreve }}
                    >
                      <View style={[styles.modalBolinha, { backgroundColor: cat.color }]} />
                      <Text style={[styles.modalChipText, isSelected && { color: cat.color, fontWeight: '700' }]}>
                        {cat.label}
                      </Text>
                      {isEmBreve && (
                        <View style={styles.badgeEmBreve}>
                          <Text style={styles.badgeEmBreveText}>Em breve</Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.modalFooterActions}>
              <TouchableOpacity style={styles.btnLimpar} onPress={limparFiltros} accessibilityRole="button">
                <Text style={styles.btnLimparText}>Limpar tudo</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.btnAplicar} onPress={() => setModalFiltrosVisivel(false)} accessibilityRole="button">
                <Text style={styles.btnAplicarText}>Aplicar filtros</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const darkMapStyle = [
  { elementType: 'geometry', stylers: [{ color: '#14111F' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#14111F' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8E86A3' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#221C33' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0F0A1A' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#17261F' }] },
];

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#14111F' },
  mapLoading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#14111F' },

  topo: { position: 'absolute', left: 0, right: 0 },
  topoLinha: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 },
  topoVoltar: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#1C1B26', alignItems: 'center', justifyContent: 'center', boxShadow: '0px 6px 20px rgba(0,0,0,0.4)' },
  searchBar: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 16, paddingRight: 4, height: 44, borderRadius: 22,
    backgroundColor: '#1C1B26', boxShadow: '0px 6px 20px rgba(0,0,0,0.4)',
  },
  searchInput: { flex: 1, color: COLORS.textPrimary, fontSize: 14, fontWeight: '600' },
  limparBusca: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  btnFiltros: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#2A2142', alignItems: 'center', justifyContent: 'center' },
  badgeFiltro: { position: 'absolute', top: -2, right: -2, backgroundColor: COLORS.pink, borderRadius: 9, minWidth: 18, height: 18, paddingHorizontal: 4, justifyContent: 'center', alignItems: 'center' },
  badgeFiltroText: { color: COR.textoSobreRosa, fontSize: 10, fontWeight: '800' },

  rapidosLinha: { gap: 6, paddingHorizontal: 16 },
  rapido: { height: 34, paddingHorizontal: 13, borderRadius: 999, backgroundColor: '#161520', borderWidth: 1, borderColor: '#232230', justifyContent: 'center', boxShadow: '0px 4px 12px rgba(0,0,0,0.35)' },
  rapidoOn: { backgroundColor: COLORS.pink, borderColor: COLORS.pink },
  rapidoTxt: { color: COLORS.textPrimary, fontSize: 12.5, fontWeight: '700' },

  coresLinha: { alignItems: 'flex-end', marginTop: 8, marginHorizontal: 16 },
  coresTopo: { flexDirection: 'row', justifyContent: 'space-between', alignSelf: 'stretch', alignItems: 'center' },
  btnLocAtivar: { backgroundColor: COLORS.pink },
  catChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11 },
  btnCores: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 30, paddingHorizontal: 11, borderRadius: 15, backgroundColor: COLORS.card, boxShadow: '0px 4px 12px rgba(0,0,0,0.35)' },
  coresBolinhas: { flexDirection: 'row', gap: 2 },
  coresBolinha: { width: 7, height: 7, borderRadius: 4 },
  btnCoresTxt: { color: COLORS.textPrimary, fontSize: 12, fontWeight: '700' },
  legenda: { marginTop: 8, backgroundColor: COLORS.card, borderRadius: 14, padding: 12, gap: 8, minWidth: 180 },
  legendaItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendaBolinha: { width: 12, height: 12, borderRadius: 6 },
  legendaTexto: { fontSize: 13, color: COLORS.textPrimary },

  pinLogo: { backgroundColor: '#FFFFFF', borderWidth: 3, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', padding: 4 },
  pinLogoImg: { width: '100%', height: '100%' },
  pinLogoTxt: { color: '#1C1530', fontSize: 12, fontWeight: '800' },
  pinPonto: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: '#FFFFFF' },
  pinMarcado: { transform: [{ scale: 1.25 }] },

  gaveta: {
    position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 10, paddingBottom: 14,
    borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: COLORS.background, boxShadow: '0px -10px 30px rgba(0,0,0,0.45)',
  },
  gavetaAlca: { width: 40, height: 5, borderRadius: 3, backgroundColor: '#3A3150', alignSelf: 'center', marginBottom: 10 },
  gavetaCab: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 16, paddingBottom: 10 },
  gavetaTitulo: { ...TITULO_SECAO, color: COLORS.textPrimary },
  gavetaQtd: { color: COLORS.textSecondary, fontSize: 13 },
  cartao: { width: LARGURA_CARTAO, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, backgroundColor: '#1C1530', borderWidth: 1.5, borderColor: 'transparent' },
  cartaoFoto: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#2E2545', borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  cartaoDestaque: { borderWidth: 1, borderColor: '#4A3F66', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 },
  cartaoDestaqueTxt: { color: '#B8B0C8', fontSize: 10.5, fontWeight: '600' },
  cartaoNome: { color: COLORS.textPrimary, fontSize: 15.5, fontWeight: '700', flexShrink: 1 },
  cartaoNumero: { color: COLORS.gold, fontSize: 11, fontWeight: '800' },
  cartaoSub: { color: '#B8B0C8', fontSize: 13, marginTop: 3 },
  cartaoDia: { color: '#FF8AC4', fontSize: 12, fontWeight: '600', marginTop: 4 },
  longe: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, padding: 14, borderRadius: 18, backgroundColor: '#1C1530' },
  longeIcone: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#6D5BD0', alignItems: 'center', justifyContent: 'center' },
  longeTit: { color: '#FFF', fontSize: 15, fontWeight: '800' },
  longeSub: { color: '#B8B0C8', fontSize: 12.5, lineHeight: 17, marginTop: 2 },
  longeBtn: { backgroundColor: '#FF4FA3', borderRadius: 999, paddingHorizontal: 16, minHeight: 36, justifyContent: 'center' },
  longeBtnTxt: { color: '#FFF', fontSize: 14, fontWeight: '800' },
  emptyText: { color: COLORS.textSecondary, fontSize: 13, textAlign: 'center', paddingHorizontal: 16, paddingVertical: 12 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: COLORS.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: COLORS.textPrimary },
  modalSectionTitle: { fontSize: 12, fontWeight: '800', color: COLORS.textSecondary, marginBottom: 12 },
  pertoLinha: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: COLORS.background, borderRadius: 14, paddingHorizontal: 14, minHeight: 56 },
  pertoTit: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '700' },
  pertoSub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 1 },

  modalGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' },
  modalChip: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border,
    paddingHorizontal: 12, minHeight: 42, borderRadius: 12,
    width: '48.5%', position: 'relative',
  },
  modalBolinha: { width: 10, height: 10, borderRadius: 5 },
  modalChipText: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '600' },

  badgeEmBreve: { position: 'absolute', top: -6, right: -6, backgroundColor: COLORS.purple, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8 },
  badgeEmBreveText: { fontSize: 8, fontWeight: '800', color: '#FFF' },

  modalFooterActions: { flexDirection: 'row', gap: 12, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: COLORS.border },
  btnLimpar: { flex: 1, minHeight: 48, justifyContent: 'center', borderRadius: BOTAO.raio, backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center' },
  btnLimparText: { color: COLORS.textSecondary, fontWeight: '600', fontSize: 15 },
  btnAplicar: { flex: 2, minHeight: 48, justifyContent: 'center', borderRadius: BOTAO.raio, backgroundColor: BOTAO.fundo, borderWidth: 1, borderColor: BOTAO.borda, alignItems: 'center' },
  btnAplicarText: { color: '#FFF', fontWeight: '600', fontSize: 15 },
});
