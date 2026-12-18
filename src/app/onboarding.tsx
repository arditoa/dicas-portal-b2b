// Abertura do app (primeira vez): 4 telas com foto grande da equipe (fade para o fundo escuro), logo no topo,
// a missão e o objetivo do Dicas LGBT+ e um resumo do que dá para fazer.
// Idioma PT/EN/ES num botão só no topo (igual à Home). Quem já viu não vê de novo
// (chave em AsyncStorage); a Conta tem um atalho para rever.
import { Feather } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, NativeScrollEvent, NativeSyntheticEvent, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import FundoDegrade from '../components/FundoDegrade';
import BolinhaDegrade from '../components/publico/BolinhaDegrade';
import { CATEGORIAS } from '../lib/categorias';

// Mesma ordem das listas "icones" do 1º slide (pt, en, es)
const SLUGS_ONBOARDING = ['bares', 'gastronomia', 'festas', 'artistas', 'cultura', 'turismo', 'beleza', 'produtos', 'lojas', 'servicos', 'saude', 'lazer', 'educacao', 'comunidade', 'mais18'];
// mesma regra da Home: ícone escuro em cor clara, branco no resto
const corIconeChip = (cor: string) => {
  if (!/^#[0-9a-f]{6}$/i.test(cor)) return '#FFFFFF';
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.55 ? '#1A0B2E' : '#FFFFFF';
};
import MarcaApp from '../components/MarcaApp';
import { IDIOMAS, Idioma, useI18n } from '../lib/i18n';

export const CHAVE_ONBOARDING = 'dicas_onboarding_v1';

type Slide = { tag: string; titulo: string; itens: string[]; icones: string[] };
type Textos = { lead: string; missaoRot: string; missao: string; encontreRot: string; slogan: [string, string]; botoes: string[]; voltar: string; slides: Slide[] };

// 23/11 — textos novos da abertura (Andrea). Tela 1 enxuta: título + linha, missão, categorias e o lema.
const TEXTOS: Record<Idioma, Textos> = {
  pt: {
    lead: 'Seu próximo rolê começa aqui no Dicas LGBT+ App.',
    missaoRot: 'Nossa missão',
    missao: 'Facilitar a vida das pessoas LGBT+, conectando lugares, eventos, serviços e experiências LGBT+ em um só app!',
    encontreRot: 'Descubra o que combina com você:',
    slogan: ['Menos tempo procurando.', 'Mais tempo vivendo.'],
    botoes: ['Bora descobrir', 'Próximo', 'Próximo', 'Bora explorar'], voltar: 'Voltar',
    slides: [
      { tag: '', titulo: 'Finalmente você encontrou tudo que precisa pra viver o melhor da vida LGBT+!', itens: [], icones: ['Bares', 'Gastronomia', 'Festas', 'Artistas', 'Cultura', 'Trip', 'Beleza', 'Moda', 'Lojas', 'Serviços', 'Saúde', 'Lazer', 'Educação', 'Comunidade', '18+'] },
      { tag: 'Descubra', titulo: 'Qual é a sua vibe de hoje?', itens: ['Bares, festas, gastronomia e cultura pra sair do óbvio', 'Lojas, moda, beleza e serviços pra fazer parte do seu dia', 'Mapa, agenda e filtros pra encontrar o que combina com você'], icones: [] },
      { tag: 'Dicas Trip', titulo: 'Faça sua próxima viagem com Orgulho', itens: ['Descubra destinos e roteiros com um olhar LGBT+', 'Encontre hotéis, pousadas, praias e passeios', 'Explore a cultura, os sabores e a vida LGBT+ de cada destino'], icones: [] },
      { tag: 'Do seu jeito', titulo: 'Você no controle da sua experiência', itens: ['Personalize seu perfil e suas preferências', 'Encontrou algum problema? Use o canal de denúncia', 'Aplicativo exclusivo para maiores de 18 anos', 'Disponível em Português (BR), Inglês e Espanhol'], icones: [] },
    ],
  },
  en: {
    lead: 'Your next night out starts here on the Dicas LGBT+ App.',
    missaoRot: 'Our mission',
    missao: 'To make life easier for LGBT+ people, connecting LGBT+ places, events, services and experiences in one app!',
    encontreRot: 'Discover what fits you:',
    slogan: ['Less time searching.', 'More time living.'],
    botoes: ['Let’s discover', 'Next', 'Next', 'Let’s explore'], voltar: 'Back',
    slides: [
      { tag: '', titulo: 'You finally found everything you need to live your best LGBT+ life!', itens: [], icones: ['Bars', 'Food', 'Parties', 'Artists', 'Culture', 'Trip', 'Beauty', 'Fashion', 'Shops', 'Services', 'Health', 'Leisure', 'Education', 'Community', '18+'] },
      { tag: 'Discover', titulo: 'What’s your vibe today?', itens: ['Bars, parties, food and culture to get off the beaten path', 'Shops, fashion, beauty and services for your everyday life', 'Map, agenda and filters to find what fits you'], icones: [] },
      { tag: 'Dicas Trip', titulo: 'Take your next trip with Pride', itens: ['Discover destinations and itineraries with an LGBT+ eye', 'Find hotels, inns, beaches and tours', 'Explore the culture, flavors and LGBT+ life of each destination'], icones: [] },
      { tag: 'Your way', titulo: 'You’re in control of your experience', itens: ['Personalize your profile and preferences', 'Found a problem? Use the report channel', 'Only for people aged 18 or over', 'Available in Portuguese (BR), English and Spanish'], icones: [] },
    ],
  },
  es: {
    lead: 'Tu próximo plan empieza aquí en la app Dicas LGBT+.',
    missaoRot: 'Nuestra misión',
    missao: 'Facilitar la vida de las personas LGBT+, conectando lugares, eventos, servicios y experiencias LGBT+ en una sola app.',
    encontreRot: 'Descubre lo que va contigo:',
    slogan: ['Menos tiempo buscando.', 'Más tiempo viviendo.'],
    botoes: ['A descubrir', 'Siguiente', 'Siguiente', 'A explorar'], voltar: 'Volver',
    slides: [
      { tag: '', titulo: '¡Por fin encontraste todo lo que necesitas para vivir lo mejor de la vida LGBT+!', itens: [], icones: ['Bares', 'Gastronomía', 'Fiestas', 'Artistas', 'Cultura', 'Trip', 'Belleza', 'Moda', 'Tiendas', 'Servicios', 'Salud', 'Ocio', 'Educación', 'Comunidad', '18+'] },
      { tag: 'Descubre', titulo: '¿Cuál es tu vibe hoy?', itens: ['Bares, fiestas, gastronomía y cultura para salir de lo de siempre', 'Tiendas, moda, belleza y servicios para tu día a día', 'Mapa, agenda y filtros para encontrar lo que va contigo'], icones: [] },
      { tag: 'Dicas Trip', titulo: 'Haz tu próximo viaje con Orgullo', itens: ['Descubre destinos y rutas con una mirada LGBT+', 'Encuentra hoteles, posadas, playas y paseos', 'Explora la cultura, los sabores y la vida LGBT+ de cada destino'], icones: [] },
      { tag: 'A tu manera', titulo: 'Tú tienes el control de tu experiencia', itens: ['Personaliza tu perfil y tus preferencias', '¿Algún problema? Usa el canal de denuncias', 'App exclusiva para mayores de 18 años', 'Disponible en portugués (BR), inglés y español'], icones: [] },
    ],
  },
};

// Foto, cor de destaque e ícones de cada tela. As fotos ficam em src/assets/images/onboarding.
const META: { foto: any; cor: string; itens: string[] }[] = [
  // 18/11 — visual mais "fofo": bolhas com emoji no lugar dos ícones de linha.
  { foto: require('../assets/images/onboarding/ob-1-boas-vindas.jpg'), cor: '#F472B6', itens: [] },
  // 18/12/2026 (Andrea): ícones do app (Feather, os mesmos das listas) no lugar dos emojis. '18+' = selo de texto.
  { foto: require('../assets/images/onboarding/ob-2-descubra.jpg'), cor: '#E879F9', itens: ['moon', 'shopping-bag', 'map'] },
  { foto: require('../assets/images/onboarding/ob-3-viaje.jpg'), cor: '#38BDF8', itens: ['compass', 'sun', 'globe'] },
  // Segurança: verde (cor de "espaço seguro").
  { foto: require('../assets/images/onboarding/ob-4-seguranca.jpg'), cor: '#34D399', itens: ['user', 'flag', '18+', 'globe'] },
];
// Emoji e cor pastel de cada categoria da 1ª tela (mesma ordem nos 3 idiomas).
const EMOJI_CAT = ['🍹', '🍽️', '🎉', '🎤', '🎭', '✈️', '💅', '👗', '🛍️', '🧰', '🩺', '🎡', '📚', '🤝', '🔞'];
const PASTEIS = ['#F472B6', '#FB923C', '#FACC15', '#4ADE80', '#38BDF8', '#A78BFA'];
const ICONE_TAG = ['', 'star', 'briefcase', 'heart'];

const FUNDO = '#0B0B0E';

// Fade vertical (SVG, sem biblioteca extra): transparente no alto, fundo escuro embaixo.
function Fade({ w, h, de, ate, op0, op1 }: { w: number; h: number; de: string; ate?: string; op0: number; op1: number }) {
  const id = `f-${de}-${op0}-${op1}-${h}`.replace(/[^a-zA-Z0-9-]/g, '');
  return (
    <Svg width={w} height={h} style={{ position: 'absolute', left: 0, right: 0 }} pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={de} stopOpacity={op0} />
          <Stop offset="1" stopColor={ate || de} stopOpacity={op1} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width={w} height={h} fill={`url(#${id})`} />
    </Svg>
  );
}

export default function Onboarding() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { idioma, proximoIdioma, t } = useI18n();
  const idiomaAtual = IDIOMAS.find((i) => i.code === idioma) || IDIOMAS[0];
  const tx = TEXTOS[idioma] ?? TEXTOS.pt;
  const ref = useRef<any>(null); // RN 0.88: ScrollView deixou de ser classe
  const [atual, setAtual] = useState(0);
  // 03/12/2026 (Apple): o cartão da 1ª tela (etiquetas Artistas, Trip…) não pode ficar atrás dos pontinhos e do botão.
  // A rolagem reserva a altura real do rodapé + 24 de respiro (antes 150 fixos).
  const [alturaRodape, setAlturaRodape] = useState(170);
  const ultimo = tx.slides.length - 1;
  const cor = META[atual].cor;
  // Bloco da foto: altura proporcional à largura; o texto começa sobre o fade.
  const alturaFoto = Math.round(width * 1.18);
  const alturaImg = Math.round(width * 1.34);

  const concluir = () => {
    AsyncStorage.setItem(CHAVE_ONBOARDING, '1').catch(() => {});
    router.replace('/(tabs)' as any);
  };
  const ir = (i: number) => {
    const n = Math.max(0, Math.min(ultimo, i));
    ref.current?.scrollTo({ x: n * width, animated: true });
    setAtual(n);
  };
  const aoParar = (e: NativeSyntheticEvent<NativeScrollEvent>) => setAtual(Math.round(e.nativeEvent.contentOffset.x / width));

  return (
    <View style={styles.tela}>
      <FundoDegrade />
      {/* topo igual ao da Home: logo + frase à esquerda; idioma (um botão só) à direita */}
      <View style={[styles.topo, { paddingTop: insets.top + 8 }]}>
        <MarcaApp semFrase />
        <TouchableOpacity
          style={styles.idiomaBtn}
          onPress={proximoIdioma}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={`${t('conta.idioma')}: ${idiomaAtual.nome}`}
        >
          <Feather name="globe" size={14} color="#FFFFFF" />
          <Text style={styles.idiomaTxt}>{idiomaAtual.sigla}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView ref={ref} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={aoParar} style={{ flex: 1 }}>
        {tx.slides.map((s, n) => (
          <ScrollView key={n} style={{ width }} contentContainerStyle={{ paddingBottom: alturaRodape + 24 }} showsVerticalScrollIndicator={false}>
            {/* foto da equipe, com fade para o fundo escuro (em cima e embaixo) */}
            <View style={{ width, height: alturaFoto, overflow: 'hidden', position: 'absolute', top: 0, left: 0 }} pointerEvents="none">
              <Image source={META[n].foto} style={{ width, height: alturaImg, marginTop: -Math.round(width * 0.04) }} resizeMode="cover" />
              <Fade w={width} h={46} de={FUNDO} op0={1} op1={0} />
              <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: Math.round(alturaFoto * 0.62) }}>
                <Fade w={width} h={Math.round(alturaFoto * 0.62)} de={FUNDO} op0={0} op1={1} />
              </View>
              {/* um toque da cor da tela no fundo da foto */}
              <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: Math.round(alturaFoto * 0.35), opacity: 0.22 }}>
                <Fade w={width} h={Math.round(alturaFoto * 0.35)} de={META[n].cor} op0={0} op1={1} />
              </View>
            </View>

            <View style={[styles.conteudo, { paddingTop: Math.round(alturaFoto * 0.58) }]}>
              {/* Rodada 141 — sem a etiqueta "Bem-vinde" na 1ª tela (pedido da Andrea); as demais mantêm. */}
              {n > 0 && (
                <View style={[styles.pilula, { backgroundColor: `${META[n].cor}33` }]}>
                  {!!ICONE_TAG[n] && <Feather name={ICONE_TAG[n] as any} size={13} color={META[n].cor} />}
                  <Text style={[styles.pilulaTxt, { color: META[n].cor }]}>{s.tag}</Text>
                </View>
              )}
              <Text style={[styles.titulo, n === 0 && { marginBottom: 6 }]}>{s.titulo}</Text>
              {n === 0 && <Text style={styles.lead}>{tx.lead}</Text>}

              {n === 0 ? (
                <View style={[styles.cartao, { backgroundColor: 'rgba(36,26,44,0.9)' }]}>
                  <Text style={[styles.rotulo, { color: META[0].cor }]}>{tx.missaoRot}</Text>
                  <Text style={styles.missao}>{tx.missao}</Text>
                  <View style={styles.divisor} />
                  <Text style={styles.corpo}>{tx.encontreRot}</Text>
                  <View style={styles.catChips}>
                    {s.icones.map((c, k) => {
                      // 03/12/2026 (Andrea: "ícones não batem com o app") — mesmo ícone e mesma cor da categoria na Home
                      // (bolinha com degradê), no lugar dos emojis.
                      const cat = CATEGORIAS[SLUGS_ONBOARDING[k] as keyof typeof CATEGORIAS];
                      const cor = cat?.color || '#E1306C';
                      return (
                        <View key={c} style={[styles.catChip, { backgroundColor: `${cor}1A`, borderColor: `${cor}55` }]}>
                          <BolinhaDegrade cor={cor} tamanho={20}><Feather name={(cat?.icon || 'star') as any} size={11} color={corIconeChip(cor)} /></BolinhaDegrade>
                          <Text style={styles.catChipTxt}>{c}</Text>
                        </View>
                      );
                    })}
                  </View>
                  <View style={styles.divisor} />
                  <Text style={styles.slogan}>{tx.slogan[0]}</Text>
                  <Text style={[styles.slogan, { color: META[0].cor }]}>{tx.slogan[1]}</Text>
                </View>
              ) : (
                // 03/12/2026 — itens num bloco só (como as listas do app), fundo quase sólido para não marcar a borda da foto,
                // ícone em quadrado com a cor da tela e texto um pouco menor. Antes: 3 cartões soltos e transparentes.
                <View style={styles.grupo}>
                  {s.itens.map((txt, k) => (
                    <View key={k} style={styles.item}>
                      <View style={[styles.itemCirculo, { backgroundColor: META[n].cor }]}>
                        {META[n].itens[k] === '18+'
                          ? <Text style={styles.item18}>18+</Text>
                          : <Feather name={META[n].itens[k] as any} size={19} color="#FFFFFF" />}
                      </View>
                      <View style={[styles.itemMiolo, k < s.itens.length - 1 && styles.itemBorda]}>
                        <Text style={styles.itemTxt}>{txt}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </ScrollView>
        ))}
      </ScrollView>

      <View style={[styles.rodape, { paddingBottom: insets.bottom + 14 }]} onLayout={(e) => setAlturaRodape(Math.ceil(e.nativeEvent.layout.height))}>
        <View style={styles.pontos}>
          {tx.slides.map((_, i) => (
            <View key={i} style={[styles.ponto, i === atual && [styles.pontoAtivo, { backgroundColor: cor }]]} />
          ))}
        </View>
        <View style={styles.botoes}>
          {atual > 0 && (
            <TouchableOpacity style={styles.btnVoltar} onPress={() => ir(atual - 1)} accessibilityRole="button" accessibilityLabel={tx.voltar}>
              <Feather name="chevron-left" size={24} color="#FFFFFF" />
            </TouchableOpacity>
          )}
          {/* 03/12/2026 (Andrea) — mesmo modelo do botão "Fazer check-in": fundo escuro com toque de rosa, contorno rosa,
              ícone numa bolinha rosa. Antes: botão rosa chapado com sombra. */}
          <TouchableOpacity style={styles.btnPrincipal} onPress={() => (atual < ultimo ? ir(atual + 1) : concluir())} activeOpacity={0.85} accessibilityRole="button">
            <View style={styles.btnBola}><Feather name={atual < ultimo ? 'arrow-right' : 'compass'} size={17} color="#FFFFFF" /></View>
            <Text style={styles.btnTxt} numberOfLines={1}>{tx.botoes[atual] || tx.botoes[tx.botoes.length - 1]}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: FUNDO },
  topo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8, backgroundColor: FUNDO, zIndex: 2 },
  idiomaBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: '#161520', borderWidth: 1, borderColor: '#232230' },
  idiomaTxt: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  conteudo: { paddingHorizontal: 16 },
  pilula: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, marginBottom: 10 },
  pilulaPonto: { width: 7, height: 7, borderRadius: 4 },
  pilulaTxt: { fontSize: 12, fontWeight: '800', letterSpacing: 0.2 },
  titulo: { color: '#FFFFFF', fontSize: 22, fontWeight: '800', lineHeight: 28, letterSpacing: -0.2, marginBottom: 16, textShadowColor: 'rgba(0,0,0,0.45)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 },
  cartao: { borderRadius: 26, padding: 18 },
  lead: { color: '#EDE9F6', fontSize: 15, lineHeight: 21, fontWeight: '600', marginBottom: 16 },
  slogan: { color: '#FFFFFF', fontSize: 18, lineHeight: 24, fontWeight: '800' },
  rotulo: { fontSize: 12, fontWeight: '800', letterSpacing: 0.3, marginBottom: 4 },
  missao: { color: '#FFFFFF', fontSize: 17, lineHeight: 24, fontWeight: '700' },
  divisor: { height: 1, backgroundColor: 'rgba(255,255,255,0.08)', marginVertical: 14 },
  corpo: { color: '#EDE9F6', fontSize: 14.5, lineHeight: 21, fontWeight: '500' },
  catChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 8 },
  catChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 5, paddingRight: 11, paddingVertical: 5, borderRadius: 999, borderWidth: 1 },
  catChipEmoji: { fontSize: 12 },
  catChipTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '600' },
  grupo: { backgroundColor: 'rgba(28,21,48,0.94)', borderRadius: 20, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 14 },
  itemMiolo: { flex: 1, paddingVertical: 14, paddingRight: 14 },
  itemBorda: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.08)' },
  itemCirculo: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  item18: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  itemTxt: { color: '#FFFFFF', fontSize: 14.5, lineHeight: 20, fontWeight: '600' },
  rodape: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: 'rgba(11,11,14,0.94)' },
  pontos: { flexDirection: 'row', justifyContent: 'center', gap: 7, marginBottom: 14 },
  ponto: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#3A3550' },
  pontoAtivo: { width: 22 },
  botoes: { flexDirection: 'row', gap: 10 },
  btnVoltar: { width: 48, height: 48, borderRadius: 12, backgroundColor: '#1C1530', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  btnPrincipal: { flex: 1, height: 48, borderRadius: 12, backgroundColor: '#E1306C2E', borderWidth: 1, borderColor: '#E1306C99', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12 },
  btnBola: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#E1306C', alignItems: 'center', justifyContent: 'center' },
  btnTxt: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', flexShrink: 1 },
});
