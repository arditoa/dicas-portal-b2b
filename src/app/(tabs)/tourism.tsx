// Aba "Trip" — Dicas Trip (modo viagem) da nova versão estilo Uber.
//
// Antes esta rota só redirecionava pra /category/turismo. Agora é a aba
// própria do turismo, com dados reais:
//   • locais aprovados de categoria 'turismo' (atalhos de Hospedagem,
//     Agências, Passeios, Roteiros filtram /category/turismo por subcategoria)
//   • pacotes_turismo (migration 034) dos parceiros aprovados
//   • "Dicas úteis sobre o Brasil" (tela /dicas-brasil, conteúdo editorial)
//
// App Store: nada é vendido aqui dentro. Pacote/reserva é feito direto com
// o parceiro (serviço consumido fora do app — 3.1.3(e)), por isso não há
// checkout nem compra in-app. E nada de marca "Copa do Mundo" (FIFA, 5.2).
import { Feather } from '@expo/vector-icons';
import VitrineCategoria, { LocalVitrine } from '../../components/VitrineCategoria';
import FundoCaixaDegrade from '../../components/FundoCaixaDegrade';
import TopoApp from '../../components/TopoApp';
import BannerMaster from '../../components/BannerMaster';
import CartaoDestino from '../../components/CartaoDestino';
import AgenciasParceiras from '../../components/trip/AgenciasParceiras';
import DestinosTrip from '../../components/trip/DestinosTrip';
import CarrosselAnuncios from '../../components/CarrosselAnuncios';
import { TituloSecao as TituloSecaoPublico } from '../../components/publico/TituloSecao';
import { useAnunciosApp } from '../../lib/banners';
import SubcategoriaBanners from '../../components/SubcategoriaBanners';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import FundoCidadeHome from '../../components/FundoCidadeHome';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSlotHora } from '../../hooks/useSlotHora';
import { useAuth } from '../../lib/authContext';
import { registrarAviso } from '../../lib/avisos';
import { CATEGORIAS } from '../../lib/categorias';
import { IDIOMAS, useI18n } from '../../lib/i18n';
import { supabase } from '../../lib/supabase';
import { buscarExtrasTurismo, carregarDestinos, Destino, DESTINOS_PADRAO, ehCasaDeViagem, estaAberto, ordenarDestinos } from '../../lib/destinos';
import { useRastrearTela } from '../../lib/usoTelas';
import { carregarSubcategorias, useSubcategorias } from '../../lib/subcategorias';
import { buscarEstadoSubcategorias, buscarSubcategoriasDesligadas, EstadoSubcategorias } from '../../lib/vitrine';
import { TITULO_SECAO } from '../../constants/theme';

// dez/2026 (B13) — cores do app do público
const C = {
  bg: '#0F0A1A',
  card: '#1C1530',
  border: '#2E2545',
  text: '#FFFFFF',
  dim: '#B8B0C8',
  pink: '#E1306C',
  purple: '#7E57C2',
  tile: '#E8E0F6',
  tileText: '#0B0B0E',
  tileDim: '#55546A',
};

const CIDADES_SEDE = ['Rio de Janeiro', 'São Paulo', 'Belo Horizonte', 'Brasília', 'Salvador', 'Recife', 'Fortaleza', 'Porto Alegre'];

// Destinos em destaque = cidades já catalogadas (tabela `destinos`, com
// padrão em src/lib/destinos.ts). Cada card abre /destino/[slug].


// Atalhos → listagem real de turismo filtrada pela subcategoria (texto livre
// cadastrado pelo parceiro), via parâmetro `tipo` de /category/[id].
// Ordem (nov/2026): Roteiros e Agências abertos; depois, em breve: Passeios, Pacotes e Hospedagem. `breve` = ainda não abriu (toque = "avise-me").
type Servico = { chave: string; sub?: string; rotulo?: string; icone: string; tipo: string; degrade?: [string, string]; breve?: boolean };
// Padrão (sem banco). Nov/2026: a lista real vem das subcategorias 'turismo' (Modo equipe › Vitrine › Dicas Trip).
const SERVICOS_PADRAO: readonly Servico[] = [
  { chave: 'trip.roteiros', icone: 'map', tipo: 'roteiro|tour|guia', degrade: ['#E1306C', '#9B3CFF'] },
  { chave: 'trip.agencias', icone: 'briefcase', tipo: 'agência|agencia|operadora', degrade: ['#E8A317', '#B45309'] },
  { chave: 'trip.passeios', icone: 'compass', tipo: 'passeio|ponto|atração|atracao|museu', degrade: ['#10B981', '#0E7490'], breve: true },
  { chave: 'trip.pacotes', icone: 'package', tipo: 'pacote|agência|agencia', degrade: ['#FF8A3D', '#E1306C'], breve: true },
  { chave: 'trip.hospedagem', icone: 'home', tipo: 'hotel|pousada|hostel|hosped', degrade: ['#7E57C2', '#3B82F6'], breve: true },
];

const DEGRADES_DESTINO: [string, string][] = [
  ['#0E9F6E', '#0E7490'],
  ['#2563EB', '#7E57C2'],
  ['#F59E0B', '#E1306C'],
  ['#E1306C', '#7E57C2'],
  ['#6366F1', '#EC4899'],
  ['#0EA5E9', '#4338CA'],
];

// Cores da bandeira do Brasil: verde, amarelo e azul. No amarelo o texto é escuro (leitura).
const DICAS: readonly { secao: string; icone: string; degrade: [string, string]; texto: string }[] = [
  { secao: 'seguranca', icone: 'shield', degrade: ['#00A63F', '#007A33'], texto: '#FFFFFF' },
  { secao: 'direitos', icone: 'heart', degrade: ['#FFE23A', '#F5B800'], texto: '#1A1405' },
  { secao: 'transporte', icone: 'navigation', degrade: ['#1D4FBF', '#002776'], texto: '#FFFFFF' },
  { secao: 'pagamentos', icone: 'credit-card', degrade: ['#009C3B', '#12337F'], texto: '#FFFFFF' },
];

// Rodada 147 — linha de apoio de cada dica (lista no mesmo estilo da Conta › Comunidade).
const SUB_DICA: Record<string, Record<string, string>> = {
  seguranca: { pt: 'Telefones de emergência e onde pedir ajuda', en: 'Emergency numbers and where to get help', es: 'Teléfonos de emergencia y dónde pedir ayuda' },
  direitos: { pt: 'O que a lei garante para você no Brasil', en: 'What the law guarantees you in Brazil', es: 'Lo que la ley te garantiza en Brasil' },
  transporte: { pt: 'Apps, metrô, ônibus e táxi', en: 'Apps, subway, buses and taxis', es: 'Apps, metro, autobús y taxi' },
  pagamentos: { pt: 'Como pagar com Pix, cartão e dinheiro', en: 'How to pay with Pix, card and cash', es: 'Cómo pagar con Pix, tarjeta y efectivo' },
};

const TITULO_DICA: Record<string, Record<string, string>> = {
  seguranca: { pt: 'Segurança e ajuda', en: 'Safety & help', es: 'Seguridad y ayuda' },
  direitos: { pt: 'Seus direitos LGBT+', en: 'Your LGBTQ+ rights', es: 'Tus derechos LGBT+' },
  transporte: { pt: 'Como se locomover', en: 'Getting around', es: 'Cómo moverse' },
  pagamentos: { pt: 'Pix e pagamentos', en: 'Pix & payments', es: 'Pix y pagos' },
};

interface Pacote {
  id: string;
  local_id: string;
  nome: string;
  descricao: string | null;
  preco_de: number | null;
  foto_url: string | null;
  locais: { nome: string; cidade: string | null; status: string } | null;
}

export default function TripScreen() {
  useRastrearTela('trip');
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scrollYTela = useRef(new Animated.Value(0)).current; // 12/12/2026: degradê roxo do topo rola junto
  const { user } = useAuth();
  const { t, idioma, proximoIdioma } = useI18n();
  // Topo 2 da aba Trip: casas de viagem Fundador/Premium de todas as cidades (mesmo banner da categoria e do destino)
  // + banners de campanha marcados em 'Trip'. Mesma regra de rodízio das categorias (4 por vez, troca a cada hora).
  const [casasViagem, setCasasViagem] = useState<LocalVitrine[]>([]);
  useEffect(() => {
    (async () => {
      const campos = 'id, nome, categoria, subcategoria, bairro, bairro_exibicao, cidade, foto_capa_url, logo_url, galeria_fotos, plano_destaque, plano_comercial, plano_comercial_status, destaque_secao_fixada, destaque_secoes, destaque_ate';
      const [ls, ex] = await Promise.all([
        supabase.from('locais').select(`${campos}, tipo_hospedagem`).eq('status', 'aprovado').in('plano_comercial', ['fundador', 'premium']).limit(500),
        buscarExtrasTurismo(),
      ]);
      let dados: any[] = (ls.data as any[]) || [];
      if (ls.error) dados = (((await supabase.from('locais').select(campos).eq('status', 'aprovado').in('plano_comercial', ['fundador', 'premium']).limit(500)).data) as any[]) || [];
      setCasasViagem(dados.filter((l) => ehCasaDeViagem(l, ex)));
    })();
  }, []);
  const idiomaAtual = IDIOMAS.find((i) => i.code === idioma) || IDIOMAS[0];
  const [busca, setBusca] = useState('');
  // 02/12/2026 — "É gringo? Confira sobre o Brasil": a lista de dicas abre só ao tocar.
  const [dicasAbertas, setDicasAbertas] = useState(false);
  const [destinos, setDestinos] = useState<Destino[]>(DESTINOS_PADRAO);
  // Com 3 estados ou mais, aparece o filtro por estado acima dos destinos.
  const slotDestino = useSlotHora(360);

  useEffect(() => {
    carregarDestinos().then(setDestinos);
  }, []);

  // Janela de até 6 destinos; avança de 6 em 6 a cada 6 horas.
  const destinosHora = useMemo(() => {
    if (destinos.length === 0) return [];
    const ord = destinos.slice().sort((a, b) => Number(estaAberto(b)) - Number(estaAberto(a)) || a.slug.localeCompare(b.slug));
    const inicio = (((slotDestino * 6) % ord.length) + ord.length) % ord.length;
    return [...ord.slice(inicio), ...ord.slice(0, inicio)].slice(0, 6);
  }, [destinos, slotDestino]);

  // "Em breve": em vez de um toque que não faz nada, registra o "avise-me" de verdade.
  const avisarBreve = (alvo: string, alvoLabel: string) =>
    registrarAviso({ userId: user?.id, alvo, alvoLabel, t, irParaLogin: () => router.push('/(tabs)/profile') });

  // Ícones da Trip = subcategorias 'turismo' (nome, ícone, ordem, esconder e Em breve pelo Modo equipe).
  const defsHook = useSubcategorias('turismo');
  const [defsDb, setDefsDb] = useState<typeof defsHook>(undefined);
  const defsTrip = defsDb && defsDb.length ? defsDb : defsHook;
  const [tripOff, setTripOff] = useState<Set<string>>(new Set());
  const [tripEstado, setTripEstado] = useState<EstadoSubcategorias>({ breve: new Set(), ativas: new Set() });
  // 03/12/2026 — "Roteiros pisca e some": a lista padrão aparecia antes da do banco. Agora as bolinhas só
  // aparecem depois de ler as três coisas (lista, desligadas e "em breve"); se a leitura falhar, usa o padrão.
  const [tripPronto, setTripPronto] = useState(false);
  useFocusEffect(useCallback(() => {
    void Promise.all([
      buscarSubcategoriasDesligadas('turismo').then(setTripOff),
      buscarEstadoSubcategorias('turismo').then(setTripEstado),
      carregarSubcategorias('turismo').then(setDefsDb),
    ]).catch(() => {}).finally(() => setTripPronto(true));
  }, []));
  const I18N_TRIP: Record<string, string> = { roteiros: 'trip.roteiros', agencias: 'trip.agencias', passeios: 'trip.passeios', pacotes: 'trip.pacotes', hospedagem: 'trip.hospedagem' };
  const SERVICOS: Servico[] = defsTrip && defsTrip.length
    ? defsTrip.filter((d) => !tripOff.has(d.chave)).map((d) => ({
        chave: I18N_TRIP[d.chave] || d.chave,
        sub: d.chave,
        rotulo: I18N_TRIP[d.chave] ? undefined : d.curto || d.rotulo,
        icone: d.icone,
        tipo: d.palavras.join('|') || d.chave,
        breve: tripEstado.breve.has(d.chave) ? true : tripEstado.ativas.has(d.chave) ? false : !!d.breve,
      }))
    : [...SERVICOS_PADRAO];
  const nomeServico = (s: Servico) => s.rotulo || t(s.chave);

  const abrirServico = (s: Servico) => {
    if (s.breve) return avisarBreve(s.chave.replace('.', '-'), nomeServico(s));
    // Nov/2026: cada ícone abre a página da subcategoria com as casas cadastradas nela (Turismo › <sub>).
    // Com "Página própria" ligada no Modo equipe, a página ganha banners e patrocinador próprios.
    // Nov/2026 (18/11): Roteiros abre a grade de destinos e eventos especiais; os demais, as casas cadastradas na subcategoria.
    if (s.sub === 'roteiros') router.push('/destinos' as any);
    // Agências: todas as casas de viagem cadastradas (categoria Turismo), na hierarquia dos planos.
    else if (s.sub === 'agencias') router.push({ pathname: '/category/[id]' as any, params: { id: 'turismo', title: encodeURIComponent('Agências e viagens') } });
    else if (s.sub) router.push({ pathname: '/category/[id]' as any, params: { id: 'turismo', sub: s.sub } });
    else if (s.chave === 'trip.roteiros') router.push('/roteiros' as any);
    else abrirTurismo({ title: nomeServico(s), tipo: s.tipo });
  };

  const abrirTurismo = (params: { title: string; search?: string; tipo?: string }) => {
    router.push({
      pathname: '/category/turismo' as any,
      params: {
        title: encodeURIComponent(params.title),
        ...(params.search ? { search: encodeURIComponent(params.search) } : {}),
        ...(params.tipo ? { tipo: encodeURIComponent(params.tipo) } : {}),
      },
    });
  };

  // Cartão da Copa (com as cidades-sede) usado dentro do carrossel de banners.
  const heroCopa = (
    <View style={[styles.hero, { marginHorizontal: 0 }]}>
          <Text style={styles.heroTag}>JUN–JUL 2027</Text>
          <Text style={styles.heroTitulo}>{t('trip.brasilTitulo')}</Text>
          <Text style={styles.heroSub}>{t('trip.brasilSub')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 8 }}>
            {CIDADES_SEDE.map((cidade) => (
              <TouchableOpacity key={cidade} style={styles.cidadeChip} onPress={() => abrirTurismo({ title: cidade, search: cidade })}>
                <Text style={styles.cidadeChipTxt}>{cidade}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <TouchableOpacity
            style={styles.heroBtn}
            activeOpacity={0.85}
            onPress={() =>
              registrarAviso({
                userId: user?.id,
                alvo: 'brasil2027',
                alvoLabel: 'Brasil 2027',
                t,
                irParaLogin: () => router.push('/(tabs)/profile'),
              })
            }
          >
            <Text style={styles.heroBtnTxt}>{t('home.brasil2027Cta')}</Text>
          </TouchableOpacity>
        </View>
  );

  const buscar = () => {
    if (!busca.trim()) return;
    abrirTurismo({ title: busca.trim(), search: busca.trim() });
  };

  // dez/2026 (B13) — Patrocínio Master da Trip: campanhas de banners_app com tela 'trip' (medição de sempre, aoExibir).
  // Sem campanha no ar, fica o banner padrão atual (BannerMaster 'trip': categoria_patrocinio ou o convite da vaga).
  const { anuncios: mastersTrip, aoExibir: aoExibirMaster } = useAnunciosApp('trip');
  const temMaster = !!mastersTrip && mastersTrip.length > 0;
  const abertos = SERVICOS.filter((s) => !s.breve);
  const COR_SERVICO: Record<string, string> = { 'trip.roteiros': '#34D399', 'trip.agencias': '#FACC15' };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <FundoCidadeHome scrollY={scrollYTela} />
      <Animated.ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollYTela } } }], { useNativeDriver: true })}
      >
        {/* 02/12/2026 — mesmo topo das categorias e de Eventos: voltar + busca na mesma linha */}
        <View style={styles.topoBusca}>
          <TouchableOpacity
            style={styles.topoVoltar}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)' as any))}
            accessibilityRole="button"
            accessibilityLabel="Voltar"
          >
            <Feather name="chevron-left" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={styles.topoCampo}>
            <Feather name="search" size={18} color="#B8B0C8" />
            <TextInput
              value={busca}
              onChangeText={setBusca}
              onSubmitEditing={buscar}
              returnKeyType="search"
              placeholder="Pra qual cidade você vai?"
              placeholderTextColor="#B8B0C8"
              style={styles.buscaInput}
              accessibilityLabel={t('trip.busca')}
              keyboardAppearance="dark"
            />
          </View>
        </View>

        {/* 09/12/2026 — Brasil 2027 como "destino especial", primeiro item da Trip. Por enquanto só a equipe vê. */}
        {/* 09/12/2026 — cartão Brasil 2027 tirado da Trip (prints da proposta já feitos). Volta no lançamento: <CartaoBrasil2027 /> */}

        {/* Patrocínio Master da Trip */}
        <View style={{ marginTop: 14 }}>
          {temMaster ? (
            <CarrosselAnuncios anuncios={mastersTrip!} onExibir={aoExibirMaster} />
          ) : (
            <View style={{ paddingHorizontal: 16 }}><BannerMaster slug="trip" /></View>
          )}
        </View>

        {/* 02/12/2026 — banners sempre primeiro: depois do patrocínio master, o rotativo das casas de viagem (Fundador/Premium) */}
        <View style={{ paddingHorizontal: 16 }}>
          <VitrineCategoria slug="trip" titulo="Dicas Trip" locais={casasViagem} telaBanners="trip:casas" semPatrocinio semOfertas tituloLista={null} />
        </View>

        {/* 09/12/2026 (Andrea): bolinhas abaixo dos banners, igual à Home */}
        {/* 02/12/2026 — Roteiros, Agências… como bolinhas (mesmo padrão das categorias); "em breve" não aparece */}
        {/* 09/12/2026 — com uma bolinha só (ex.: só Agências) a linha parecia faltando coisa; Agências já tem seção própria abaixo. */}
        {tripPronto && abertos.length > 1 && (
          <View style={{ marginTop: 14, marginBottom: 4 }}>
            <SubcategoriaBanners
              grupos={abertos.map((sv) => ({ chave: sv.chave, rotulo: nomeServico(sv), qtd: 1, foto: null }))}
              defs={abertos.map((sv) => ({ chave: sv.chave, rotulo: nomeServico(sv), curto: nomeServico(sv), icone: sv.icone, palavras: [] })) as any}
              selecionada={null}
              cor={CATEGORIAS.turismo.color}
              onAbrir={(chave) => { const sv = abertos.find((x) => x.chave === chave); if (sv) abrirServico(sv); }}
            />
          </View>
        )}

        {/* Destinos em cartões verticais (cidade + N lugares parceiros) */}
        <DestinosTrip destinos={destinos} emBreveTxt={t('home.emBreve')} />

        {/* Agências parceiras (Premium/Fundador primeiro) com "Falar" — sem compra no app */}
        <AgenciasParceiras />

        {/* 02/12/2026 — Dicas sobre o Brasil recolhidas num cartão só ("É gringo? Confira sobre o Brasil");
            ao tocar, a lista abre logo abaixo. "Segurança e ajuda" saiu: "Viajar com segurança" já leva para lá. */}
        <TouchableOpacity style={styles.gringoCard} onPress={() => setDicasAbertas((v) => !v)} activeOpacity={0.8} accessibilityRole="button" accessibilityState={{ expanded: dicasAbertas }}>
          <View style={styles.gringoIcone}><Feather name="globe" size={20} color="#FFFFFF" /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.gringoTitulo}>{idioma === 'en' ? 'Visiting from abroad?' : idioma === 'es' ? '¿Vienes de afuera?' : 'É gringo?'}</Text>
            <Text style={styles.gringoSub}>{idioma === 'en' ? 'Read about Brazil: rights, safety, transport and Pix' : idioma === 'es' ? 'Lee sobre Brasil: derechos, seguridad, transporte y Pix' : 'Confira sobre o Brasil: direitos, segurança, transporte e Pix'}</Text>
          </View>
          <Feather name={dicasAbertas ? 'chevron-up' : 'chevron-down'} size={20} color="#C9C1D9" />
        </TouchableOpacity>
        {dicasAbertas && (
        <View style={[styles.grupoCard, { marginTop: 8 }]}>
          {[
            ...DICAS.filter((d) => d.secao === 'direitos'),
            null, // "Viajar com segurança" → /seguranca
            ...DICAS.filter((d) => d.secao !== 'direitos' && d.secao !== 'seguranca'),
          ].map((d, i, arr) => {
            if (!d) {
              return (
                <TouchableOpacity
                  key="viajar-seguro"
                  style={[styles.linhaDica, i < arr.length - 1 && styles.linhaDicaBorda]}
                  onPress={() => router.push('/seguranca' as any)}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                >
                  <View style={[styles.dicaIcone, { backgroundColor: '#34D39926' }]}>
                    <Feather name="shield" size={16} color="#34D399" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.dicaTitulo}>{idioma === 'en' ? 'Travel safely' : idioma === 'es' ? 'Viajar con seguridad' : 'Viajar com segurança'}</Text>
                    <Text style={styles.dicaSub} numberOfLines={1}>{idioma === 'en' ? 'Got home safe, emergency and help' : idioma === 'es' ? 'Llegué bien, emergencia y ayuda' : 'Cheguei bem, emergência e ajuda'}</Text>
                  </View>
                  <Feather name="chevron-right" size={16} color="#8E8BA3" />
                </TouchableOpacity>
              );
            }
            const cor = d.secao === 'direitos' ? '#F5B800' : d.secao === 'transporte' ? '#5B8DEF' : d.degrade[0];
            return (
              <TouchableOpacity
                key={d.secao}
                style={[styles.linhaDica, i < arr.length - 1 && styles.linhaDicaBorda]}
                onPress={() => router.push({ pathname: '/dicas-brasil' as any, params: { secao: d.secao } })}
                activeOpacity={0.7}
                accessibilityRole="button"
              >
                <View style={[styles.dicaIcone, { backgroundColor: `${cor}26` }]}>
                  <Feather name={d.icone as any} size={16} color={cor} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.dicaTitulo}>{TITULO_DICA[d.secao][idioma]}</Text>
                  <Text style={styles.dicaSub} numberOfLines={1}>{SUB_DICA[d.secao][idioma]}</Text>
                </View>
                <Feather name="chevron-right" size={16} color="#8E8BA3" />
              </TouchableOpacity>
            );
          })}
        </View>
        )}
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  gringoCard: { flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: 16, marginTop: 28, padding: 16, borderRadius: 18, backgroundColor: '#1C1530' },
  gringoIcone: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#009C3B', alignItems: 'center', justifyContent: 'center' },
  gringoTitulo: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  gringoSub: { color: '#C9C1D9', fontSize: 13.5, lineHeight: 18, marginTop: 2 },
  // dez/2026 (B13) — Dicas Trip no padrão do app do público
  cabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 },
  tituloTrip: { color: '#FFFFFF', fontSize: 32, lineHeight: 38, fontWeight: '800' },
  logoTrip: { height: 34, width: Math.round((34 * 1400) / 611) },
  idioma: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 44, paddingHorizontal: 10, borderRadius: 22, backgroundColor: '#1C1530' },
  idiomaSigla: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  fraseTrip: { color: '#B8B0C8', fontSize: 15, marginTop: 4, marginHorizontal: 18 },
  cartoesServico: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 16, marginTop: 16 },
  cartaoServico: { flexGrow: 1, flexBasis: '45%', height: 76, borderRadius: 16, backgroundColor: '#1C1530', padding: 12, justifyContent: 'space-between' },
  cartaoServicoTxt: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  pilulasBreve: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginTop: 10 },
  pilulaBreve: { flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: '#3B2F58', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  pilulaBreveTxt: { color: '#B8B0C8', fontSize: 12 },
  container: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, marginBottom: 18 },
  logo: { width: 140, height: 34 },
  appSub: { fontSize: 11, fontWeight: '500', color: C.dim, marginTop: 2 },
  tituloArea: { paddingHorizontal: 16, marginTop: 0, marginBottom: 12 },
  titulo: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5, lineHeight: 32, color: C.text },
  sub: { fontSize: 13, color: '#8A8A9E', marginTop: 6, lineHeight: 18 },
  idiomaBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  idiomaTxt: { fontSize: 12, fontWeight: '800', color: C.text },
  busca: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 16,
    marginTop: 14,
    marginBottom: 0,
    paddingHorizontal: 16,
    height: 50,
    borderRadius: 25,
    backgroundColor: C.card,
  },
  buscaInput: { flex: 1, color: C.text, fontSize: 14, fontWeight: '600' },
  topoBusca: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 6, marginBottom: 4 },
  topoVoltar: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#1C1B26', alignItems: 'center', justifyContent: 'center' },
  topoCampo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, height: 44, borderRadius: 22, paddingHorizontal: 16, backgroundColor: '#1C1B26' },
  hero: { marginHorizontal: 16, borderRadius: 18, padding: 16, backgroundColor: C.tile, gap: 6 },
  heroTag: { fontSize: 11, fontWeight: '800', color: C.purple, letterSpacing: 0.6 },
  heroTitulo: { fontSize: 18, fontWeight: '800', color: C.tileText, lineHeight: 21 },
  heroSub: { fontSize: 13, color: C.tileDim },
  cidadeChip: { backgroundColor: '#F4F0FA', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 },
  cidadeChipTxt: { fontSize: 12, fontWeight: '700', color: C.tileText },
  heroBtn: { alignSelf: 'flex-start', marginTop: 10, backgroundColor: C.pink, borderRadius: 20, paddingHorizontal: 16, minHeight: 40, justifyContent: 'center' },
  heroBtnTxt: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  // Título de seção no mesmo padrão de todas as telas (17/800).
  secao: { ...TITULO_SECAO, marginTop: 28, marginBottom: 12, paddingHorizontal: 16 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16 },
  tile: { width: '31.5%', height: 92, borderRadius: 14, backgroundColor: C.card, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', gap: 8 },
  proxCab: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 10 },
  proxTitulo: { ...TITULO_SECAO },
  proxVer: { color: '#E1306C', fontSize: 13, fontWeight: '700' },
  gradeDestinos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, marginTop: 20 },
  destinoTile: { width: '31.5%', height: 92, borderRadius: 14, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 6, backgroundColor: C.card },
  destinoTileTxt: { fontSize: 12, fontWeight: '700', color: '#FFFFFF', textAlign: 'center' },
  destinoTileUf: { fontSize: 10, fontWeight: '800', color: 'rgba(255,255,255,0.8)' },
  iconesLinha: { flexDirection: 'row', paddingHorizontal: 16, gap: 4 },
  iconeItem: { width: '20%', alignItems: 'center', gap: 5 }, // 18/11: alinhados à esquerda (com 1 ícone não fica no meio)
  emBreveBadge: { position: 'absolute', bottom: -4, backgroundColor: C.purple, paddingHorizontal: 4, paddingVertical: 1, borderRadius: 4 },
  emBreveTexto: { fontSize: 7, fontWeight: '800', color: '#FFF' },
  destinoBreve: { position: 'absolute', bottom: 6, backgroundColor: C.purple, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  iconeCirculo: { width: 46, height: 46, borderRadius: 23, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  iconeTxt: { fontSize: 10, lineHeight: 12, fontWeight: '600', color: '#FFFFFF', textAlign: 'center', alignSelf: 'stretch' },
  tileTxt: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  aviso: { fontSize: 12, color: C.dim, paddingHorizontal: 16, marginTop: 10 },
  ufChip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: C.border, backgroundColor: C.card },
  ufChipAtivo: { backgroundColor: C.purple, borderColor: C.purple },
  ufChipTxt: { color: C.dim, fontSize: 12, fontWeight: '800' },
  destino: { width: 168, height: 200, borderRadius: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, padding: 12, justifyContent: 'space-between', overflow: 'hidden' },
  destinoTopo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  destinoUf: { fontSize: 11, fontWeight: '800', color: C.dim },
  destinoTag: { alignSelf: 'flex-start', backgroundColor: 'rgba(126,87,194,0.25)', borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2 },
  destinoTagTxt: { fontSize: 9, fontWeight: '800', color: '#B39DDB', letterSpacing: 0.4 },
  destinoCta: { fontSize: 12, fontWeight: '800', color: '#4CAF7D', marginTop: 2 },
  destinoNome: { fontSize: 14, fontWeight: '800', color: C.text },
  destinoVibe: { fontSize: 12, color: C.dim },
  vazio: { fontSize: 13, color: C.dim, lineHeight: 19 },
  pacote: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.border },
  pacoteFoto: { width: 60, height: 60, borderRadius: 12, backgroundColor: C.card },
  pacoteNome: { fontSize: 14, fontWeight: '800', color: C.text },
  pacoteMeta: { fontSize: 12, color: C.dim, marginTop: 2 },
  pacotePreco: { fontSize: 12, fontWeight: '700', color: C.pink, marginTop: 2 },
  gradeDicas: { flexDirection: 'row', gap: 8, paddingHorizontal: 16 },
  grupoTitulo: { ...TITULO_SECAO, marginTop: 28, marginBottom: 10, marginLeft: 16 },
  grupoCard: { backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.border, overflow: 'hidden', marginHorizontal: 16, marginBottom: 18 },
  linhaDica: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 13 },
  linhaDicaBorda: { borderBottomWidth: 1, borderBottomColor: C.border },
  dicaIcone: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  dicaTitulo: { fontSize: 13, fontWeight: '700', color: C.text },
  dicaSub: { fontSize: 11, color: '#8E8BA3', marginTop: 1 },
  dica: { flex: 1, height: 92, borderRadius: 14, backgroundColor: C.card, overflow: 'hidden', paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', gap: 8 },
  dicaTxt: { fontSize: 11, fontWeight: '800', color: C.text, textAlign: 'center' },
});
