// 23/11 — guia rápido ("aprenda a usar o app"), estilo coach marks: escurece a tela, recorta a parte que a dica
// explica e mostra um balão com seta. Aparece só na primeira visita à Home; Conta › "Como usar o app" reabre.
// Partes da Home se registram com useAlvoTour (src/lib/tourAlvos.ts); as abas de baixo têm posição calculada.
import { Feather } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Modal, Platform, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../lib/i18n';
import { posicaoDoAlvo, Retangulo } from '../lib/tourAlvos';

export const CHAVE_TOUR = 'dicas_tour_v2';
// Ordem das abas visíveis no menu de baixo (src/app/(tabs)/_layout.tsx).
const ABAS = ['index', 'events', 'explore', 'tourism', 'profile'];

type Passo = { alvo: string; icone: React.ComponentProps<typeof Feather>['name']; cor: string; titulo: string; texto: string };
const TXT: Record<string, { passos: Passo[]; proximo: string; pular: string; fim: string; de: string }> = {
  pt: {
    proximo: 'Próximo', pular: 'Pular', fim: 'Bora!', de: 'de',
    passos: [
      { alvo: 'busca', icone: 'search', cor: '#F472B6', titulo: 'Procure aqui', texto: 'Lugares, festas, roteiros e serviços: digite o que quiser.' },
      { alvo: 'categorias', icone: 'grid', cor: '#E879F9', titulo: 'Escolha uma categoria', texto: 'Aparecem todos os lugares. Use as subcategorias e os filtros (bairro, público, aberto agora).' },
      { alvo: 'aba:events', icone: 'calendar', cor: '#38BDF8', titulo: 'Aqui você encontra os eventos', texto: 'Festas e a agenda dos bares por dia. Entre na Lista VIP, compre ingresso ou marque "Eu vou".' },
      { alvo: 'aba:explore', icone: 'map', cor: '#34D399', titulo: 'O que está perto de você', texto: 'No mapa, veja os lugares ao redor e o que está aberto agora.' },
      { alvo: 'aba:tourism', icone: 'briefcase', cor: '#FACC15', titulo: 'Dicas Trip', texto: 'Destinos, roteiros e agências com olhar LGBT+ para a sua próxima viagem.' },
      { alvo: 'aba:profile', icone: 'heart', cor: '#FB7185', titulo: 'Aqui ficam os seus salvos', texto: 'Toque no ❤️ de um lugar para salvar. Na Conta ficam favoritos, cupons, seus rolês e a denúncia.' },
    ],
  },
  en: {
    proximo: 'Next', pular: 'Skip', fim: 'Let’s go!', de: 'of',
    passos: [
      { alvo: 'busca', icone: 'search', cor: '#F472B6', titulo: 'Search here', texto: 'Places, parties, itineraries and services: type anything.' },
      { alvo: 'categorias', icone: 'grid', cor: '#E879F9', titulo: 'Pick a category', texto: 'All places show up. Use subcategories and filters (neighborhood, crowd, open now).' },
      { alvo: 'aba:events', icone: 'calendar', cor: '#38BDF8', titulo: 'Events are here', texto: 'Parties and bar schedules by day. Join the VIP list, buy tickets or tap "I’m going".' },
      { alvo: 'aba:explore', icone: 'map', cor: '#34D399', titulo: 'What’s near you', texto: 'On the map, see places around you and what’s open now.' },
      { alvo: 'aba:tourism', icone: 'briefcase', cor: '#FACC15', titulo: 'Dicas Trip', texto: 'Destinations, itineraries and agencies with an LGBT+ eye for your next trip.' },
      { alvo: 'aba:profile', icone: 'heart', cor: '#FB7185', titulo: 'Your saved places', texto: 'Tap the ❤️ on a place to save it. Your account has favorites, coupons, outings and reporting.' },
    ],
  },
  es: {
    proximo: 'Siguiente', pular: 'Saltar', fim: '¡Vamos!', de: 'de',
    passos: [
      { alvo: 'busca', icone: 'search', cor: '#F472B6', titulo: 'Busca aquí', texto: 'Lugares, fiestas, rutas y servicios: escribe lo que quieras.' },
      { alvo: 'categorias', icone: 'grid', cor: '#E879F9', titulo: 'Elige una categoría', texto: 'Aparecen todos los lugares. Usa subcategorías y filtros (barrio, público, abierto ahora).' },
      { alvo: 'aba:events', icone: 'calendar', cor: '#38BDF8', titulo: 'Aquí están los eventos', texto: 'Fiestas y la agenda de los bares por día. Entra en la Lista VIP, compra entradas o marca "Voy".' },
      { alvo: 'aba:explore', icone: 'map', cor: '#34D399', titulo: 'Lo que está cerca', texto: 'En el mapa, mira los lugares a tu alrededor y lo que está abierto ahora.' },
      { alvo: 'aba:tourism', icone: 'briefcase', cor: '#FACC15', titulo: 'Dicas Trip', texto: 'Destinos, rutas y agencias con mirada LGBT+ para tu próximo viaje.' },
      { alvo: 'aba:profile', icone: 'heart', cor: '#FB7185', titulo: 'Tus guardados', texto: 'Toca el ❤️ de un lugar para guardarlo. En tu cuenta: favoritos, cupones, tus planes y denuncias.' },
    ],
  },
};

export default function TourInicial({ forcar }: { forcar?: boolean }) {
  const { idioma } = useI18n();
  const tx = TXT[idioma] ?? TXT.pt;
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [visivel, setVisivel] = useState(false);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (forcar) { setI(0); const t = setTimeout(() => setVisivel(true), 400); return () => clearTimeout(t); }
    let t: any;
    AsyncStorage.getItem(CHAVE_TOUR).then((v) => { if (!v) t = setTimeout(() => setVisivel(true), 900); }).catch(() => {});
    return () => clearTimeout(t);
  }, [forcar]);
  const fechar = () => { setVisivel(false); AsyncStorage.setItem(CHAVE_TOUR, '1').catch(() => {}); };
  if (!visivel) return null;

  const p = tx.passos[i];
  const ultimo = i === tx.passos.length - 1;
  // posição do alvo: aba do menu de baixo (calculada) ou parte da Home (medida)
  const alturaAbas = (Platform.OS === 'ios' ? 49 : 56) + insets.bottom;
  const rect: Retangulo | null = p.alvo.startsWith('aba:')
    ? (() => { const k = ABAS.indexOf(p.alvo.slice(4)); const w = W / ABAS.length; return { x: k * w, y: H - alturaAbas, w, h: alturaAbas - insets.bottom }; })()
    : posicaoDoAlvo(p.alvo);
  const pad = 6;
  const buraco = rect ? { x: Math.max(0, rect.x - pad), y: Math.max(0, rect.y - pad), w: Math.min(W, rect.w + pad * 2), h: rect.h + pad * 2 } : null;
  const embaixo = !buraco || buraco.y + buraco.h / 2 < H / 2; // balão abaixo do alvo quando o alvo está na metade de cima
  const MASCARA = 'rgba(6,5,10,0.78)';

  return (
    <Modal transparent animationType="fade" visible statusBarTranslucent onRequestClose={fechar}>
      <View style={StyleSheet.absoluteFill}>
        {buraco ? (
          <>
            <View style={[s.mascara, { backgroundColor: MASCARA, left: 0, top: 0, width: W, height: buraco.y }]} />
            <View style={[s.mascara, { backgroundColor: MASCARA, left: 0, top: buraco.y + buraco.h, width: W, height: H - buraco.y - buraco.h }]} />
            <View style={[s.mascara, { backgroundColor: MASCARA, left: 0, top: buraco.y, width: buraco.x, height: buraco.h }]} />
            <View style={[s.mascara, { backgroundColor: MASCARA, left: buraco.x + buraco.w, top: buraco.y, width: W - buraco.x - buraco.w, height: buraco.h }]} />
            <View pointerEvents="none" style={[s.borda, { left: buraco.x, top: buraco.y, width: buraco.w, height: buraco.h, borderColor: p.cor }]} />
          </>
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: MASCARA }]} />
        )}

        <View style={[s.balaoArea, buraco
          ? (embaixo ? { top: buraco.y + buraco.h + 14 } : { bottom: H - buraco.y + 14 })
          : { bottom: 120 }]}>
          {buraco && embaixo && <View style={[s.seta, s.setaCima, { left: Math.min(W - 44, Math.max(20, buraco.x + buraco.w / 2 - 8)) - 16 }]} />}
          <View style={s.balao}>
            <View style={s.linhaTopo}>
              <View style={[s.icone, { backgroundColor: p.cor + '26' }]}><Feather name={p.icone} size={18} color={p.cor} /></View>
              <Text style={s.contador}>{i + 1} {tx.de} {tx.passos.length}</Text>
            </View>
            <Text style={s.titulo}>{p.titulo}</Text>
            <Text style={s.texto}>{p.texto}</Text>
            <View style={s.botoes}>
              {!ultimo && <TouchableOpacity onPress={fechar} style={s.pular} accessibilityRole="button"><Text style={s.pularTxt}>{tx.pular}</Text></TouchableOpacity>}
              <TouchableOpacity onPress={() => (ultimo ? fechar() : setI(i + 1))} style={[s.btn, { backgroundColor: '#EC4899' }]} accessibilityRole="button">
                <Text style={s.btnTxt}>{ultimo ? tx.fim : tx.proximo}</Text>
                {!ultimo && <Feather name="arrow-right" size={15} color="#FFFFFF" />}
              </TouchableOpacity>
            </View>
          </View>
          {buraco && !embaixo && <View style={[s.seta, s.setaBaixo, { left: Math.min(W - 44, Math.max(20, buraco.x + buraco.w / 2 - 8)) - 16 }]} />}
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  mascara: { position: 'absolute' },
  borda: { position: 'absolute', borderWidth: 2, borderRadius: 16 },
  balaoArea: { position: 'absolute', left: 16, right: 16 },
  balao: { backgroundColor: '#161520', borderColor: '#2A2838', borderWidth: 1, borderRadius: 20, padding: 16 },
  seta: { position: 'absolute', width: 0, height: 0, borderLeftWidth: 9, borderRightWidth: 9, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  setaCima: { top: -9, borderBottomWidth: 9, borderBottomColor: '#161520' },
  setaBaixo: { bottom: -9, borderTopWidth: 9, borderTopColor: '#161520' },
  linhaTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  icone: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  contador: { color: '#7A7790', fontSize: 11, fontWeight: '700' },
  titulo: { color: '#FFFFFF', fontSize: 17, fontWeight: '800', marginTop: 10 },
  texto: { color: '#D8D4E6', fontSize: 14, lineHeight: 20, marginTop: 4 },
  botoes: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  pular: { paddingVertical: 10, paddingHorizontal: 12 },
  pularTxt: { color: '#A0A0B2', fontSize: 14, fontWeight: '700' },
  btn: { flex: 1, height: 44, borderRadius: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  btnTxt: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
