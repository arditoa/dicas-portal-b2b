// 09/12/2026 — Cartão "CARNAVAL 2027 · VEM AÍ" (Home e Trip), no lugar do cartão claro genérico.
//  • Faixa âmbar com contagem regressiva ("59 dias"), que muda sozinha todo dia.
//  • Botão AVISE-ME grava de verdade em avisos_interesse (alvo carnaval2027) e vira "✓ VOCÊ SERÁ AVISADA(O)".
//    Sem conta: pede para entrar (não finge que registrou — App Store 2.1).
//  • Tocar no cartão (ou depois de pedir o aviso) abre a janela "O que vem por aí", com as datas.
// Entra sozinho para qualquer banner com chave 'carnaval2027' (ver lib/banners.ts).
// 09/12 (versão Carnaval): fundo em degradê de festa, confete caindo no cartão inteiro, serpentinas balançando,
// máscara com plumas flutuando, brilhos piscando, selo "faltam X dias" pulsando e blocos passando embaixo.
// Com "Reduzir movimento" ligado no celular, tudo fica parado.
// BLOCOS_FAIXA: hoje só os blocos que já estão no app; quando a tabela de blocos existir (jan), a faixa passa a vir dela.
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { useReduzirMovimento } from '../hooks/useReduzirMovimento';
import TextoDegrade from './TextoDegrade';

import BotaoPrincipal from './publico/BotaoPrincipal';
import { useAuth } from '../lib/authContext';
import { registrarAviso } from '../lib/avisos';
import { useI18n } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { BANNER } from '../constants/banner';

const ALVO = 'carnaval2027';
const AMBAR = '#F59E0B';
const INICIO_CARNAVAL = new Date('2027-02-06T00:00:00-03:00').getTime();
// 09/12/2026 (Andrea): a contagem vai até o pré-Carnaval (30/01), quando os primeiros blocos saem.
const INICIO_PRE = new Date('2027-01-30T00:00:00-03:00').getTime();
const FIM_POS = new Date('2027-02-14T23:59:59-03:00').getTime();

const BLOCOS_FAIXA = ['MINHOQUEENS', 'AGRADA GREGOS'];
const CORES_CONFETE = ['#E0197D', '#8B2FE0', '#2F6BFF', '#FFFFFF', '#3FA772', '#E0197D', '#FFFFFF', '#8B2FE0'];

type Idioma = 'pt' | 'en' | 'es';
const TX: Record<Idioma, Record<string, string>> = {
  pt: {
    tag: 'CARNAVAL 2027 · VEM AÍ', titulo: 'Blocos LGBT+ com trajeto, metrô e aviso de saída e atraso',
    avise: 'AVISE-ME', avisado: 'VOCÊ SERÁ AVISADA(O)', dias: 'dias', dia: 'dia', hoje: 'É hoje!', folia: 'Folia!',
    jTitulo: 'Carnaval LGBT+ 2027', jSub: 'O que vem por aí no app',
    p1t: 'Agora', p1: 'Peça seu aviso. Você recebe uma notificação quando os blocos entrarem.',
    p2t: 'Janeiro', p2: 'Blocos LGBT+ no app, com trajeto, metrô mais perto e qual saída usar.',
    p3t: '30 e 31/01', p3: 'Pré-Carnaval. Monte sua agenda na Minha folia e chame os amigos.',
    p4t: '6 a 9/02', p4: 'Carnaval ao vivo: concentrando, saiu, atrasou e onde está o trio.',
    p5t: '13 e 14/02', p5: 'Pós-Carnaval.',
    bAvise: 'Avise-me', bAviseSub: 'Notificação quando os blocos entrarem',
    bOk: 'Pronto! Você será avisada(o)', bOkSub: 'A gente te chama quando os blocos entrarem',
    fechar: 'Fechar', erro: 'Não foi possível registrar agora. Tente de novo em alguns segundos.',
    faltam: 'Faltam', paraCarnaval: 'para o Carnaval',
    faixa: 'BLOCOS LGBT+ DE SP|TRAJETO E METRÔ|AVISO DE SAÍDA E ATRASO',
  },
  en: {
    tag: 'CARNIVAL 2027 · COMING SOON', titulo: 'LGBTQ+ street parties with routes, metro tips and live start and delay alerts',
    avise: 'NOTIFY ME', avisado: 'YOU WILL BE NOTIFIED', dias: 'days', dia: 'day', hoje: 'Today!', folia: 'Party!',
    jTitulo: 'LGBTQ+ Carnival 2027', jSub: 'What is coming to the app',
    p1t: 'Now', p1: 'Ask to be notified. We will send you a notification when the street parties arrive.',
    p2t: 'January', p2: 'LGBTQ+ street parties in the app, with route, nearest metro and which exit to use.',
    p3t: 'Jan 30–31', p3: 'Pre-Carnival. Build your schedule in My Carnival and invite friends.',
    p4t: 'Feb 6–9', p4: 'Carnival live: gathering, started, delayed and where the float is.',
    p5t: 'Feb 13–14', p5: 'Post-Carnival.',
    bAvise: 'Notify me', bAviseSub: 'A notification when the parties arrive',
    bOk: 'Done! You will be notified', bOkSub: 'We will let you know when the parties arrive',
    fechar: 'Close', erro: 'We could not save it right now. Please try again in a few seconds.',
    faltam: '', paraCarnaval: 'to Carnival',
    faixa: 'LGBTQ+ STREET PARTIES IN SÃO PAULO|ROUTES AND METRO|LIVE START AND DELAY ALERTS',
  },
  es: {
    tag: 'CARNAVAL 2027 · YA VIENE', titulo: 'Bloques LGBT+ con recorrido, metro y aviso de salida y retraso',
    avise: 'AVÍSAME', avisado: 'TE AVISAREMOS', dias: 'días', dia: 'día', hoje: '¡Es hoy!', folia: '¡Fiesta!',
    jTitulo: 'Carnaval LGBT+ 2027', jSub: 'Lo que viene en la app',
    p1t: 'Ahora', p1: 'Pide tu aviso. Recibirás una notificación cuando lleguen los bloques.',
    p2t: 'Enero', p2: 'Bloques LGBT+ en la app, con recorrido, metro más cercano y qué salida usar.',
    p3t: '30 y 31/01', p3: 'Pre-Carnaval. Arma tu agenda en Mi carnaval e invita a tus amigos.',
    p4t: '6 a 9/02', p4: 'Carnaval en vivo: concentración, salida, retraso y dónde está el trío.',
    p5t: '13 y 14/02', p5: 'Post-Carnaval.',
    bAvise: 'Avísame', bAviseSub: 'Notificación cuando lleguen los bloques',
    bOk: '¡Listo! Te avisaremos', bOkSub: 'Te llamamos cuando lleguen los bloques',
    fechar: 'Cerrar', erro: 'No fue posible guardarlo ahora. Inténtalo de nuevo en unos segundos.',
    faltam: 'Faltan', paraCarnaval: 'para el Carnaval',
    faixa: 'BLOQUES LGBT+ DE SP|RECORRIDO Y METRO|AVISO DE SALIDA Y RETRASO',
  },
};

// Dias inteiros até o pré-Carnaval (30/01, no horário de Brasília): é quando a folia começa.
function diasAteCarnaval(agora = Date.now()): number {
  return Math.ceil((INICIO_PRE - agora) / 86400000);
}

// Qual etapa da linha do tempo está valendo agora (0 = Agora … 4 = Pós).
function etapaAtual(agora = Date.now()): number {
  const d = (iso: string) => new Date(iso).getTime();
  if (agora >= d('2027-02-13T00:00:00-03:00')) return 4;
  if (agora >= INICIO_CARNAVAL) return 3;
  if (agora >= d('2027-01-30T00:00:00-03:00')) return 2;
  if (agora >= d('2027-01-01T00:00:00-03:00')) return 1;
  return 0;
}

// Confete caindo pelo cartão inteiro (em loop, cada pedaço com sua coluna, atraso, velocidade e giro).
const N_CONFETE = 18; // 09/12: só do lado direito, para não passar por cima do título
function Confete({ largura, altura, parado }: { largura: number; altura: number; parado: boolean }) {
  const pecas = useMemo(() => Array.from({ length: N_CONFETE }, (_, i) => ({
    cor: CORES_CONFETE[i % CORES_CONFETE.length],
    x: ((i * 53) % 100) / 100, // coluna (0–1 da largura)
    w: i % 3 === 0 ? 4 : i % 3 === 1 ? 7 : 6,
    h: i % 3 === 0 ? 11 : i % 3 === 1 ? 7 : 4,
    redondo: i % 5 === 0,
    gira: i % 2 === 0 ? 1 : -1,
    balanco: 6 + (i % 4) * 4,
    v: new Animated.Value(0), atraso: (i * 230) % 3200, dur: 3200 + (i % 5) * 450,
  })), []);
  useEffect(() => {
    if (parado || altura <= 0) return;
    const loops = pecas.map((p) => Animated.loop(Animated.sequence([
      Animated.delay(p.atraso),
      Animated.timing(p.v, { toValue: 1, duration: p.dur, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(p.v, { toValue: 0, duration: 0, useNativeDriver: true }),
    ])));
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [parado, altura, pecas]);
  if (largura <= 0 || altura <= 0) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {pecas.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute', left: (0.58 + p.x * 0.4) * (largura - 8), top: parado ? ((i * 37) % Math.max(1, altura - 12)) : -14,
            width: p.w, height: p.h, borderRadius: p.redondo ? 4 : 1.5, backgroundColor: p.cor, opacity: 0.95,
            transform: parado ? [{ rotate: `${(i * 47) % 180}deg` }] : [
              { translateY: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, altura + 28] }) },
              { translateX: p.v.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, p.balanco, 0, -p.balanco, 0] }) },
              { rotate: p.v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.gira * 420}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

// Serpentinas penduradas no alto do cartão, balançando de leve.
function Serpentinas({ parado }: { parado: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (parado) return;
    const l = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    l.start();
    return () => l.stop();
  }, [parado, v]);
  const fitas = [
    // 09/12: cartão baixo (128, igual aos banners dos fundadores) — fitas menores e fora da área do texto.
    { right: 122, cor: '#F59E0B', h: 50, ang: 6 },
    { right: 90, cor: '#3FA772', h: 40, ang: -5 },
    { right: 56, cor: '#2F6BFF', h: 56, ang: 4 },
    { right: 18, cor: '#FFFFFF', h: 34, ang: -7 },
  ];
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {fitas.map((f, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute', top: -4, right: f.right, width: 22, height: f.h,
            transform: [
              { translateY: -f.h / 2 }, // gira a partir do alto (onde a fita está presa)
              { rotate: parado ? '0deg' : v.interpolate({ inputRange: [0, 1], outputRange: [`${-f.ang}deg`, `${f.ang}deg`] }) },
              { translateY: f.h / 2 },
            ],
          }}
        >
          <Svg width={22} height={f.h} viewBox={`0 0 22 ${f.h}`}>
            <Path
              d={`M11 0 C 21 ${f.h * 0.12}, 1 ${f.h * 0.25}, 11 ${f.h * 0.37} S 21 ${f.h * 0.62}, 11 ${f.h * 0.74} S 1 ${f.h * 0.95}, 11 ${f.h}`}
              stroke={f.cor} strokeWidth={3} fill="none" strokeLinecap="round"
            />
          </Svg>
        </Animated.View>
      ))}
    </View>
  );
}

// Máscara de Carnaval com plumas, flutuando de leve.
function Mascara({ parado }: { parado: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (parado) return;
    const l = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    l.start();
    return () => l.stop();
  }, [parado, v]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute', right: 10, bottom: 6,
        transform: parado ? [{ rotate: '-8deg' }] : [
          { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }) },
          { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['-10deg', '-4deg'] }) },
        ],
      }}
    >
      <Svg width={92} height={70} viewBox="0 0 120 92">
        {/* plumas */}
        <Path d="M28 40 C 6 30, 2 8, 14 2 C 22 14, 30 26, 34 38 Z" fill="#E0197D" />
        <Path d="M36 36 C 22 20, 24 2, 36 0 C 40 12, 42 24, 42 36 Z" fill="#8B2FE0" />
        <Path d="M22 44 C -2 44, -4 24, 4 18 C 14 28, 22 34, 30 42 Z" fill="#3FA772" />
        <Path d="M14 2 C 22 14, 30 26, 34 38" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={1.2} fill="none" />
        <Path d="M36 0 C 40 12, 42 24, 42 36" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={1.2} fill="none" />
        {/* máscara */}
        <Path d="M12 52 C 12 36, 40 32, 60 42 C 80 32, 108 36, 108 52 C 108 72, 88 80, 74 74 C 68 71, 64 64, 60 64 C 56 64, 52 71, 46 74 C 32 80, 12 72, 12 52 Z" fill="#F59E0B" stroke="#FFFFFF" strokeWidth={2} />
        <Ellipse cx={39} cy={55} rx={11} ry={7} fill="#2A0F3D" />
        <Ellipse cx={81} cy={55} rx={11} ry={7} fill="#2A0F3D" />
        {/* brilhos da máscara */}
        <Circle cx={60} cy={50} r={2.4} fill="#FFFFFF" />
        <Circle cx={24} cy={50} r={1.8} fill="#FFFFFF" />
        <Circle cx={96} cy={50} r={1.8} fill="#FFFFFF" />
        <Circle cx={60} cy={58} r={1.6} fill="#E0197D" />
      </Svg>
    </Animated.View>
  );
}

// Brilhos (estrelinhas de 4 pontas) piscando.
function Brilhos({ parado }: { parado: boolean }) {
  const lista = useMemo(() => [
    { right: 128, top: 24, t: 14, d: 0 }, { right: 40, top: 14, t: 10, d: 500 }, { right: 96, top: 60, t: 9, d: 900 }, { right: 150, top: 92, t: 12, d: 300 },
  ].map((b) => ({ ...b, v: new Animated.Value(parado ? 1 : 0.2) })), [parado]);
  useEffect(() => {
    if (parado) return;
    const loops = lista.map((b) => Animated.loop(Animated.sequence([
      Animated.delay(b.d),
      Animated.timing(b.v, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.timing(b.v, { toValue: 0.15, duration: 700, useNativeDriver: true }),
    ])));
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [parado, lista]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {lista.map((b, i) => (
        <Animated.View key={i} style={{ position: 'absolute', right: b.right, top: b.top, opacity: b.v, transform: [{ scale: b.v }] }}>
          <Svg width={b.t} height={b.t} viewBox="0 0 20 20">
            <Path d="M10 0 C 11 7, 13 9, 20 10 C 13 11, 11 13, 10 20 C 9 13, 7 11, 0 10 C 7 9, 9 7, 10 0 Z" fill="#FFFFFF" />
          </Svg>
        </Animated.View>
      ))}
    </View>
  );
}

// Faixa de blocos passando (letreiro), embaixo do cartão.
function FaixaBlocos({ itens, parado }: { itens: string[]; parado: boolean }) {
  const [larg, setLarg] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (parado || larg <= 0) return;
    x.setValue(0);
    const l = Animated.loop(Animated.timing(x, { toValue: -larg, duration: larg * 28, easing: Easing.linear, useNativeDriver: true }));
    l.start();
    return () => l.stop();
  }, [parado, larg, x]);
  const linha = (
    <View style={s.tickerLinha} onLayout={(e) => setLarg(Math.round(e.nativeEvent.layout.width))}>
      {itens.map((t, i) => (
        <View key={i} style={s.tickerItem}>
          <Text style={[s.tickerTxt, i < BLOCOS_FAIXA.length && s.tickerBloco]}>{t}</Text>
          <Text style={s.tickerSep}>✦</Text>
        </View>
      ))}
    </View>
  );
  return (
    <View style={s.ticker} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={{ flexDirection: 'row', transform: [{ translateX: x }] }}>
        {linha}
        {!parado && <View style={s.tickerLinha}>{itens.map((t, i) => (
          <View key={i} style={s.tickerItem}>
            <Text style={[s.tickerTxt, i < BLOCOS_FAIXA.length && s.tickerBloco]}>{t}</Text>
            <Text style={s.tickerSep}>✦</Text>
          </View>
        ))}</View>}
      </Animated.View>
    </View>
  );
}

// 09/12/2026 — compacto (aba Trip): mesma altura dos outros banners — título em 2 linhas e sem o botão (o toque no cartão abre a janela, que tem o "Avise-me").
// 14/12/2026 — `soJanela`: só a janela "O que vem por aí" (aberta por fora, ex.: FaixaCarnaval da Home nova), sem o cartão.
export default function CartaoCarnaval({ onToque, compacto, soJanela, abertaFora, aoFechar }: { onToque?: () => void; compacto?: boolean; soJanela?: boolean; abertaFora?: boolean; aoFechar?: () => void }) {
  const router = useRouter();
  const { user } = useAuth();
  const { t, idioma } = useI18n();
  const tx = TX[(idioma as Idioma) in TX ? (idioma as Idioma) : 'pt'];
  const [avisado, setAvisado] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [abertaDentro, setAbertaDentro] = useState(false);
  const aberta = soJanela ? !!abertaFora || abertaDentro : abertaDentro;
  const setAberta = (v: boolean) => { setAbertaDentro(v); if (!v && soJanela) aoFechar?.(); };
  const parado = useReduzirMovimento();
  const [tam, setTam] = useState({ w: 0, h: 0 });
  const pulso = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (parado) return;
    const l = Animated.loop(Animated.sequence([
      Animated.timing(pulso, { toValue: 1.12, duration: 600, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(pulso, { toValue: 1, duration: 600, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.delay(1400),
    ]));
    l.start();
    return () => l.stop();
  }, [parado, pulso]);

  // Já pediu o aviso antes? Assim o botão já abre marcado.
  useEffect(() => {
    let vivo = true;
    if (!user?.id) { setAvisado(false); return; }
    supabase.from('avisos_interesse').select('alvo').eq('user_id', user.id).eq('alvo', ALVO).maybeSingle()
      .then(({ data }) => { if (vivo) setAvisado(!!data); }, () => {});
    return () => { vivo = false; };
  }, [user?.id]);

  const pedirAviso = async (abrirDepois: boolean) => {
    onToque?.();
    if (avisado) { setAberta(true); return; }
    if (!user?.id) {
      // Sem conta: mesma mensagem de "crie sua conta" usada no app inteiro.
      setAberta(false);
      registrarAviso({ userId: null, alvo: ALVO, alvoLabel: 'Carnaval LGBT+ 2027', t, irParaLogin: () => router.push('/(tabs)/profile') });
      return;
    }
    setSalvando(true);
    const { error } = await supabase
      .from('avisos_interesse')
      .upsert({ user_id: user.id, alvo: ALVO }, { onConflict: 'user_id,alvo', ignoreDuplicates: true });
    setSalvando(false);
    if (error) { Alert.alert('Ops', tx.erro); return; }
    setAvisado(true);
    if (abrirDepois) setAberta(true);
  };

  const dias = diasAteCarnaval();
  const agora = Date.now();
  const contagem = agora > FIM_POS ? null : dias > 1 ? { n: String(dias), u: tx.dias } : dias === 1 ? { n: '1', u: tx.dia } : agora < INICIO_PRE + 86400000 ? { n: '', u: tx.hoje } : { n: '', u: tx.folia };
  const etapa = etapaAtual();
  const itensFaixa = [...BLOCOS_FAIXA, ...tx.faixa.split('|')];
  const passos = [
    { t: tx.p1t, d: tx.p1, i: 'bell' },
    { t: tx.p2t, d: tx.p2, i: 'map' },
    { t: tx.p3t, d: tx.p3, i: 'calendar' },
    { t: tx.p4t, d: tx.p4, i: 'radio' },
    { t: tx.p5t, d: tx.p5, i: 'moon' },
  ] as const;

  return (
    <>
      {!soJanela && <View style={s.card} onLayout={(e) => setTam({ w: Math.round(e.nativeEvent.layout.width), h: Math.round(e.nativeEvent.layout.height) })}>
        <Pressable style={[s.palco, compacto && s.palcoCompacto]} onPress={() => { onToque?.(); setAberta(true); }} accessibilityRole="button" accessibilityLabel={`${tx.tag}. ${tx.titulo}`}>
          <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="fundoCarnaval" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#3B1180" />
                <Stop offset="0.55" stopColor="#8E2DD6" />
                <Stop offset="1" stopColor="#F2468F" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#fundoCarnaval)" />
          </Svg>
          {/* 12/12/2026 — toque fofinho: bolhas macias de luz, cantos e botão bem arredondados, cores mais doces */}
          <View pointerEvents="none" style={s.bolhaGrande} />
          <View pointerEvents="none" style={s.bolhaPequena} />
          <Serpentinas parado={parado} />
          <Brilhos parado={parado} />
          <Mascara parado={parado} />
          <Confete largura={tam.w} altura={tam.h} parado={parado} />

          <View style={s.corpo}>
            <View style={s.linhaTag}>
              {!contagem && <Text style={s.tag} numberOfLines={1}>{tx.tag}</Text>}
              {contagem && (
                <Animated.View style={[s.selo, { transform: [{ scale: pulso }] }]}>
                  <Text style={s.seloTxt} numberOfLines={1}>{`${tx.tag.split('·')[0].trim()} · `}{dias > 1 && tx.faltam ? `${tx.faltam} ` : ''}{contagem.n ? `${contagem.n} ` : ''}{contagem.u}</Text>
                </Animated.View>
              )}
            </View>
            <Text style={[s.titulo, compacto && s.tituloCompacto]} numberOfLines={2}>{tx.titulo}</Text>
            {!compacto && <TouchableOpacity
              style={[s.btn, avisado && s.btnOk]}
              activeOpacity={0.85}
              disabled={salvando}
              onPress={() => pedirAviso(true)}
              accessibilityRole="button"
              accessibilityLabel={avisado ? tx.avisado : tx.avise}
            >
              {avisado ? (
                <>
                  <Feather name="check" size={13} color="#1A7F4E" />
                  <Text style={s.btnTextoOk}>{tx.avisado}</Text>
                </>
              ) : salvando ? (
                <Text style={s.btnTextoOk}>…</Text>
              ) : (
                <>
                  <TextoDegrade tamanho={12} peso="900" espacamento={0.8}>{tx.avise}</TextoDegrade>
                  <Feather name="bell" size={13} color="#2F6BFF" />
                </>
              )}
            </TouchableOpacity>}
          </View>
        </Pressable>
        <FaixaBlocos itens={itensFaixa} parado={parado} />
      </View>}

      <Modal visible={aberta} transparent animationType="slide" onRequestClose={() => setAberta(false)}>
        <Pressable style={s.overlay} onPress={() => setAberta(false)}>
          <Pressable style={s.sheet} onPress={() => {}}>
            <View style={s.alca} />
            <ScrollView contentContainerStyle={{ paddingBottom: 8 }} showsVerticalScrollIndicator={false}>
              <View style={s.topo}>
                <View style={{ flex: 1 }}>
                  <Text style={s.sTag}>{tx.tag}</Text>
                  <Text style={s.sTitulo}>{tx.jTitulo}</Text>
                  <Text style={s.sSub}>{tx.jSub}</Text>
                </View>
                {contagem && dias > 1 && (
                  <View style={s.contador}>
                    <Text style={s.contadorNum}>{dias}</Text>
                    <Text style={s.contadorTxt}>{tx.dias}</Text>
                  </View>
                )}
              </View>

              <View style={s.linha}>
                {passos.map((p, i) => {
                  const feito = i < etapa;
                  const agoraEh = i === etapa;
                  return (
                    <View key={p.t} style={s.passo}>
                      <View style={s.trilho}>
                        <View style={[s.bola, feito && s.bolaFeita, agoraEh && s.bolaAgora]}>
                          <Feather name={feito ? 'check' : (p.i as any)} size={14} color={agoraEh ? '#0F0F12' : '#FFFFFF'} />
                        </View>
                        {i < passos.length - 1 && <View style={[s.fio, feito && s.fioFeito]} />}
                      </View>
                      <View style={s.passoTexto}>
                        <Text style={[s.passoT, agoraEh && { color: AMBAR }]}>{p.t}</Text>
                        <Text style={s.passoD}>{i === 0 && avisado ? tx.bOkSub : p.d}</Text>
                      </View>
                    </View>
                  );
                })}
              </View>

              <BotaoPrincipal
                titulo={avisado ? tx.bOk : tx.bAvise}
                subtitulo={avisado ? undefined : tx.bAviseSub}
                icone={avisado ? 'check' : 'bell'}
                carregando={salvando}
                desabilitado={avisado}
                onPress={() => pedirAviso(false)}
              />
              <TouchableOpacity onPress={() => setAberta(false)} style={s.fechar} accessibilityRole="button">
                <Text style={s.fecharTxt}>{tx.fechar}</Text>
              </TouchableOpacity>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  // Cartão de festa: degradê roxo→pink com os enfeites de Carnaval à direita e os dizeres à esquerda.
  // 09/12/2026 (Andrea): mesma altura dos banners dos fundadores (128), já contando a faixa amarela (20, reduzida em 11/12).
  card: { height: BANNER.altura, borderRadius: BANNER.raio, overflow: 'hidden', backgroundColor: '#2A0B4F' },
  palco: { flex: 1, justifyContent: 'center' },
  bolhaGrande: { position: 'absolute', right: -14, bottom: -26, width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(255,255,255,0.13)' },
  bolhaPequena: { position: 'absolute', left: -18, top: -22, width: 70, height: 70, borderRadius: 35, backgroundColor: 'rgba(255,255,255,0.08)' },
  palcoCompacto: {},
  tituloCompacto: { fontSize: 14, lineHeight: 18 },
  corpo: { paddingVertical: 6, paddingLeft: 14, paddingRight: 112, gap: 5 },
  linhaTag: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  tag: { fontSize: 11, fontWeight: '800', color: '#FDE68A', letterSpacing: 0.8 },
  selo: { backgroundColor: '#FDE68A', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2 },
  seloTxt: { fontSize: 10, fontWeight: '800', color: '#4A1670', letterSpacing: 0.4, textTransform: 'uppercase' },
  titulo: { fontSize: 14, fontWeight: '800', color: '#FFFFFF', lineHeight: 18, textShadowColor: 'rgba(60,10,90,0.35)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 },
  // Botão no padrão dos banners em degradê (BotaoCta): fundo branco, texto no degradê da marca.
  btn: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 1, backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 14, minHeight: 30 },
  btnOk: { backgroundColor: '#DDF5E8' },
  btnTextoOk: { fontSize: 12, fontWeight: '900', color: '#1A7F4E', letterSpacing: 0.6 },
  ticker: { height: 20, backgroundColor: '#FDE68A', overflow: 'hidden', justifyContent: 'center' },
  tickerLinha: { flexDirection: 'row', alignItems: 'center' },
  tickerItem: { flexDirection: 'row', alignItems: 'center' },
  tickerTxt: { fontSize: 10, fontWeight: '800', color: '#5B1D8C', letterSpacing: 0.8 },
  tickerBloco: { color: '#C2187F', fontWeight: '900' },
  tickerSep: { fontSize: 9, color: '#D0177A', marginHorizontal: 10 },

  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#1A1A22', borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, borderColor: '#2E2E3D', paddingHorizontal: 20, paddingTop: 10, paddingBottom: 28, maxHeight: '88%' },
  alca: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: '#3A3A4A', marginBottom: 14 },
  topo: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 18 },
  sTag: { fontSize: 11, fontWeight: '800', color: AMBAR, letterSpacing: 0.8 },
  sTitulo: { fontSize: 22, fontWeight: '800', color: '#FFFFFF', marginTop: 4 },
  sSub: { fontSize: 13, color: '#A0A0B0', marginTop: 2 },
  contador: { backgroundColor: 'rgba(245,158,11,0.14)', borderWidth: 1, borderColor: 'rgba(245,158,11,0.55)', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center' },
  contadorNum: { fontSize: 24, fontWeight: '900', color: '#FFFFFF' },
  contadorTxt: { fontSize: 11, fontWeight: '700', color: '#F7D9A6' },
  linha: { marginBottom: 18 },
  passo: { flexDirection: 'row', gap: 12 },
  trilho: { alignItems: 'center', width: 28 },
  bola: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#262632', borderWidth: 1, borderColor: '#3A3A4A', alignItems: 'center', justifyContent: 'center' },
  bolaFeita: { backgroundColor: '#3FA772', borderColor: '#3FA772' },
  bolaAgora: { backgroundColor: AMBAR, borderColor: AMBAR },
  fio: { width: 2, flex: 1, minHeight: 14, backgroundColor: '#2E2E3D', marginVertical: 2 },
  fioFeito: { backgroundColor: '#3FA772' },
  passoTexto: { flex: 1, paddingBottom: 14 },
  passoT: { fontSize: 14, fontWeight: '800', color: '#FFFFFF', marginTop: 4 },
  passoD: { fontSize: 13, color: '#D6D6E0', lineHeight: 18, marginTop: 2 },
  fechar: { alignSelf: 'center', paddingVertical: 12, paddingHorizontal: 20, marginTop: 4 },
  fecharTxt: { fontSize: 14, fontWeight: '600', color: '#A0A0B0' },
});
