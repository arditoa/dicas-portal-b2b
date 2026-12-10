// Brasil 2027 · futebol feminino — PRÉVIA (só equipe: fica dentro de /adm, que exige is_admin()).
// Fluxo: 1) idioma → 2) seleção → início do módulo. A escolha fica salva no aparelho (lib/brasil2027.ts).
// 09/12/2026 — redesenho no padrão do app: TopoApp, TituloSecao, bolinhas de atalho, cartão no formato dos banners
// de campanha (texto + faixa da contagem), jogos e guias em fileiras horizontais que vão até a borda, sem texto cortado.
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import TopoApp from '../../../components/TopoApp';
import FundoCaixaDegrade from '../../../components/FundoCaixaDegrade';
import CarrosselAnuncios, { type Anuncio } from '../../../components/CarrosselAnuncios';
import BannerIlustrado2027 from '../../../components/BannerIlustrado2027';
import type { TemaBanner } from '../../../lib/ilustracoes2027';
import BolinhaDegrade from '../../../components/publico/BolinhaDegrade';
import { TituloSecao } from '../../../components/publico/TituloSecao';
import { Atalho, C, CartaoAgenda, MARGEM, SeloPrototipo, TopoBusca } from '../../../components/Brasil2027Ui';
import {
  apagarPref, dataCurta, diasAte, EXPERIENCIAS, letreiroJogos, JOGOS_BRASIL, lerPref, salvarPref, SEDES, T, tx, txv, URL_INGRESSOS_FIFA,
  type Jogo, type PrefBrasil2027, type Selecao,
} from '../../../lib/brasil2027';
import { carregarDestinos, DESTINOS_PADRAO, type Destino } from '../../../lib/destinos';
import { IDIOMAS, useI18n, type Idioma } from '../../../lib/i18n';

const MES: Record<Idioma, string[]> = { pt: ['JUN', 'JUL'], en: ['JUN', 'JUL'], es: ['JUN', 'JUL'] };
const DEGRADES: [string, string][] = [['#0E7490', '#1E3A8A'], ['#15803D', '#0E7490'], ['#B45309', '#DB2777'], ['#6D28D9', '#DB2777'], ['#0EA5E9', '#4338CA']];

function DiaMes({ iso, idioma, grande }: { iso: string; idioma: Idioma; grande?: boolean }) {
  const [, m, d] = iso.split('-');
  return (
    <View style={[s.diaMes, grande && s.diaMesGrande]}>
      <Text style={[s.dia, grande && { fontSize: 30, lineHeight: 34 }]}>{Number(d)}</Text>
      <Text style={[s.mes, grande && { color: C.bg }]}>{MES[idioma][m === '06' ? 0 : 1]}</Text>
    </View>
  );
}

export default function Brasil2027() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { idioma, setIdioma } = useI18n();
  const [pref, setPref] = useState<PrefBrasil2027 | null | undefined>(undefined);
  const [passo, setPasso] = useState<'idioma' | 'selecao'>('idioma');
  const [avisoOutra, setAvisoOutra] = useState(false);
  const [destinos, setDestinos] = useState<Destino[]>(DESTINOS_PADRAO);
  const [busca, setBusca] = useState('');
  const scroll = useRef<any>(null);
  const pos = useRef<Record<string, number>>({});

  useEffect(() => { lerPref().then(setPref); void carregarDestinos().then(setDestinos).catch(() => {}); }, []);

  const escolher = async (sel: Selecao) => {
    if (sel === 'outra') { setAvisoOutra(true); return; }
    const p = { selecao: sel };
    await salvarPref(p);
    setPref(p);
  };
  const trocar = async () => { await apagarPref(); setPref(null); setPasso('idioma'); setAvisoOutra(false); };
  const irPara = (id: string) => { const y = pos.current[id]; if (typeof y === 'number') scroll.current?.scrollTo({ y: y - 8, animated: true }); };

  if (pref === undefined) {
    return <View style={[s.tela, { alignItems: 'center', justifyContent: 'center' }]}><ActivityIndicator color={C.rosa} /></View>;
  }

  // ---------- Entrada ----------
  if (!pref) {
    return (
      <View style={s.tela}>
        <TopoApp />
        <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 32, paddingHorizontal: MARGEM }}>
          <SeloPrototipo />
          <Text style={[s.kicker, { marginTop: 14 }]}>{tx(T.nomeModulo, idioma).toUpperCase()}</Text>
          <Text style={s.h1}>{tx(T.bemVinda, idioma)}</Text>
          <Text style={s.sub}>{tx(T.periodo, idioma)}</Text>

          <View style={s.passos}>
            {[0, 1].map((n) => <View key={n} style={[s.passo, (n === 0 || passo === 'selecao') && s.passoOn]} />)}
          </View>

          {passo === 'idioma' ? (
            <>
              <Text style={s.h2}>{tx(T.escolhaIdioma, idioma)}</Text>
              {IDIOMAS.map((i) => {
                const on = i.code === idioma;
                return (
                  <TouchableOpacity key={i.code} style={[s.opcao, on && s.opcaoOn]} onPress={() => setIdioma(i.code)} accessibilityRole="radio" accessibilityState={{ selected: on }}>
                    <Text style={s.sigla}>{i.sigla}</Text>
                    <Text style={[s.opcaoTit, { flex: 1 }]}>{i.nome}</Text>
                    <Feather name={on ? 'check-circle' : 'circle'} size={20} color={on ? C.rosa : C.fraco} />
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity style={s.cta} onPress={() => setPasso('selecao')} accessibilityRole="button">
                <Text style={s.ctaTxt}>{tx(T.continuar, idioma)}</Text><Feather name="arrow-right" size={18} color={C.bg} />
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={s.h2}>{tx(T.qualSelecao, idioma)}</Text>
              <Text style={[s.sub, { marginTop: 0, marginBottom: 14 }]}>{tx(T.qualSelecaoSub, idioma)}</Text>
              {([
                ['brasil', '🇧🇷', T.selBrasil, T.selBrasilSub],
                ['outra', '🌍', T.selOutra, T.selOutraSub],
                ['nenhuma', '🏳️‍🌈', T.selNenhuma, T.selNenhumaSub],
              ] as const).map(([id, emoji, tit, sub]) => (
                <TouchableOpacity key={id} style={s.opcao} onPress={() => escolher(id)} accessibilityRole="button">
                  <Text style={{ fontSize: 26 }}>{emoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.opcaoTit, id === 'outra' && { color: C.dim }]}>{tx(tit, idioma)}</Text>
                    <Text style={s.opcaoSub}>{tx(sub, idioma)}</Text>
                  </View>
                  <Feather name="chevron-right" size={18} color={C.fraco} />
                </TouchableOpacity>
              ))}
              {avisoOutra && (
                <View style={s.aviso}><Feather name="clock" size={16} color={C.amarelo} /><Text style={s.avisoTxt}>{tx(T.emBreveSorteio, idioma)}</Text></View>
              )}
            </>
          )}
          <TouchableOpacity style={s.pular} onPress={() => escolher('nenhuma')} accessibilityRole="button">
            <Text style={s.pularTxt}>{tx(T.pular, idioma)}</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  // ---------- Início do módulo ----------
  const faltam = diasAte('2027-06-24');
  const proximo: Jogo = JOGOS_BRASIL.find((j) => diasAte(j.data) > 0) || JOGOS_BRASIL[JOGOS_BRASIL.length - 1];
  const sedeProx = SEDES.find((x) => x.slug === proximo.sede)!;
  const diasProx = diasAte(proximo.data);
  const nomeSel = pref.selecao === 'brasil' ? `🇧🇷 ${tx(T.selBrasil, idioma)}` : `🏳️‍🌈 ${tx(T.selNenhuma, idioma)}`;
  const fotoDe = (slug: string) => destinos.find((d) => d.slug === slug)?.foto_url || null;
  const abrirJogo = (j: Jogo) => router.push(`/adm/brasil2027/jogo/${j.id}` as any);
  const fotoLocal = (m: number) => Image.resolveAssetSource(m)?.uri || null;
  // Banners ilustrados (lib/ilustracoes2027): todos no mesmo estilo do "Vem torcer com a gente!"
  const B = (id: string, tema: TemaBanner, tag: string, titulo: string, onPress: () => void, extra?: { sub?: string; cta?: string }): Anuncio =>
    ({ id, tag, titulo, cta: '', icone: 'star', cor: '#9333EA', onPress, custom: <BannerIlustrado2027 tema={tema} tag={tag} titulo={titulo} sub={extra?.sub} cta={extra?.cta} onPress={onPress} /> });
  const banners: Anuncio[] = [
    B('b27-torcida', 'torcida', tx(T.bnTorcidaTag, idioma), tx(T.bnTorcidaTit, idioma), () => abrirAgenda(), { sub: faltam > 0 ? txv(T.bnTorcidaSub, idioma, { n: faltam }) : undefined }),
    B('b27-antes', 'antes', tx(T.bnAntesTag, idioma), tx(T.brasilChegaTit, idioma), () => router.push('/dicas-brasil' as any), { cta: tx(T.bnVerDicas, idioma) }),
    B('b27-exp', 'experiencias', tx(T.expBannerKicker, idioma), tx(T.expBannerTit, idioma), () => router.push('/adm/brasil2027/experiencias' as any), { cta: tx(T.bnDescubra, idioma) }),
    B('b27-tenda', 'tenda', tx(T.bnTendaTag, idioma), tx(T.tendaTit, idioma), () => Alert.alert(tx(T.tendaTit, idioma), `${tx(T.tendaSub, idioma)}\n\n${tx(T.tendaLocal, idioma)}`), { cta: tx(T.bnSaibaMais, idioma) }),
    B('b27-seguro', 'seguro', tx(T.torcidaSegura, idioma).toUpperCase(), tx(T.bnSeguroTit, idioma), () => router.push('/seguranca' as any), { cta: tx(T.bnAbrir, idioma) }),
    B('b27-parc', 'parceiros', tx(T.bnParcTag, idioma), tx(T.bnParcTit, idioma), () => router.push('/destino/sao-paulo' as any), { cta: tx(T.bnVerParc, idioma) }),
  ];
  const abrirAgenda = (sede?: string) => router.push({ pathname: '/adm/brasil2027/agenda' as any, params: sede ? { sede } : {} });

  // Busca: jogos do Brasil, cidades-sede (cidade ou estádio) e experiências — sem acento e sem maiúscula.
  const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const q = norm(busca.trim());
  type Res = { id: string; icone: string; cor: string; titulo: string; sub: string; abrir: () => void };
  const resultados: Res[] = !q ? [] : [
    ...JOGOS_BRASIL.filter((j) => { const sd = SEDES.find((x) => x.slug === j.sede)!; return norm(`brasil ${sd.cidade} ${j.estadio} ${tx(j.rotulo, idioma)}`).includes(q); })
      .map((j) => { const sd = SEDES.find((x) => x.slug === j.sede)!; return { id: j.id, icone: 'calendar', cor: '#E1306C', titulo: `Brasil × ${j.adversaria || tx(T.aDefinir, idioma)}`, sub: `${dataCurta(j.data, idioma)} · ${j.estadio} · ${sd.cidade}`, abrir: () => abrirJogo(j) }; }),
    ...SEDES.filter((c) => norm(`${c.cidade} ${c.estadio}`).includes(q))
      .map((c) => ({ id: c.slug, icone: 'map', cor: '#8A2BE2', titulo: c.cidade, sub: `${c.estadio} · ${txv(T.jogosNaCidade, idioma, { n: c.jogos })} · ${c.guia ? tx(T.guiaCompleto, idioma) : tx(T.guiaEmProducao, idioma)}`,
        abrir: () => (c.guia ? router.push(c.guia as any) : Alert.alert(c.cidade, txv(T.emProducaoTxt, idioma, { c: c.cidade }))) })),
    ...EXPERIENCIAS.filter((e) => norm(`${tx(e.titulo, idioma)} ${tx(e.sub, idioma)}`).includes(q))
      .map((e) => ({ id: e.id, icone: e.icone, cor: '#DB2777', titulo: tx(e.titulo, idioma), sub: tx(e.sub, idioma), abrir: () => Alert.alert(tx(e.titulo, idioma), tx(T.experienciaTxt, idioma)) })),
  ];

  return (
    <View style={s.tela}>
      <TopoBusca placeholder={tx(T.buscarEm, idioma)} valor={busca} onChange={setBusca} />
      {!!busca.trim() ? (
        <ScrollView contentContainerStyle={{ paddingHorizontal: MARGEM, paddingTop: 8, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
          {resultados.length === 0 ? (
            <Text style={[s.sub, { textAlign: 'center', marginTop: 30 }]}>{tx(T.semResultado, idioma)}</Text>
          ) : resultados.map((r) => (
            <Pressable key={r.id} style={({ pressed }) => [s.resultado, pressed && { opacity: 0.85 }]} onPress={r.abrir} accessibilityRole="button">
              <BolinhaDegrade cor={r.cor} tamanho={40}><Feather name={r.icone as any} size={17} color="#FFFFFF" /></BolinhaDegrade>
              <View style={{ flex: 1 }}>
                <Text style={s.linhaTit} numberOfLines={1}>{r.titulo}</Text>
                <Text style={s.linhaSub} numberOfLines={1}>{r.sub}</Text>
              </View>
              <Feather name="chevron-right" size={18} color={C.dim} />
            </Pressable>
          ))}
        </ScrollView>
      ) : (
      <ScrollView ref={scroll} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* Banner ilustrado com os jogos passando embaixo; os outros temas viraram bolinhas (Andrea, 09/12) */}
        <View style={{ marginTop: 6, marginHorizontal: MARGEM }}>
          <BannerIlustrado2027 tema="torcida" tag={tx(T.bnTorcidaTag, idioma)} titulo={tx(T.bnTorcidaTit, idioma)}
            sub={faltam > 0 ? txv(T.bnTorcidaSub, idioma, { n: faltam }) : undefined} letreiro={letreiroJogos(idioma)} onPress={() => abrirAgenda()} />
        </View>

        {/* Bolinhas = navegação (Cidades, Experiências, Eventos, Onde assistir; parceiros ficam no banner); o que está nelas e nos banners não se repete abaixo */}
        <View style={[s.atalhos, { marginTop: 20 }]}>
          <Atalho icone="map" rotulo={tx(T.atCidades, idioma)} cor="#8A2BE2" onPress={() => router.push('/adm/brasil2027/cidades' as any)} />
          <Atalho icone="star" rotulo={tx(T.atExperiencias, idioma)} cor="#DB2777" onPress={() => router.push('/adm/brasil2027/experiencias' as any)} />
          <Atalho icone="music" rotulo={tx(T.atEventos, idioma)} cor="#C8853C" onPress={() => router.push('/(tabs)/events' as any)} />
          <Atalho icone="tv" rotulo={tx(T.atAssistir, idioma)} cor="#007AFF" onPress={() => router.push('/agenda-bares' as any)} />
        </View>
        <View style={[s.atalhos, { marginTop: 16 }]}>
          <Atalho icone="flag" rotulo={tx(T.atTenda, idioma)} cor="#F97316" onPress={() => Alert.alert(tx(T.tendaTit, idioma), `${tx(T.tendaSub, idioma)}\n\n${tx(T.tendaLocal, idioma)}`)} />
          <Atalho icone="life-buoy" rotulo={tx(T.atAjuda, idioma)} cor="#3FA772" onPress={() => router.push('/seguranca' as any)} />
          <Atalho icone="globe" rotulo={tx(T.atAntes, idioma)} cor="#0EA5E9" onPress={() => router.push('/dicas-brasil' as any)} />
          <Atalho icone="briefcase" rotulo={tx(T.atParceiros, idioma)} cor="#6366F1" onPress={() => router.push('/destino/sao-paulo' as any)} />
        </View>

        {/* 3 quadradinhos no padrão das caixas da Home (Hoje na cidade · Experiências · Em alta) */}
        <View style={s.quadros}>
          {([
            { id: 'agenda', titulo: tx(T.qdAgenda, idioma), icone: 'calendar', cor: '#8B2CF5', abrir: () => abrirAgenda() },
            { id: 'checkin', titulo: tx(T.qdCheckin, idioma), icone: 'map-pin', cor: '#EE2A8A', abrir: () => Alert.alert(tx(T.checkinTit, idioma), `${tx(T.checkinSub, idioma)}.\n\n${tx(T.checkinTxt, idioma)}`) },
            { id: 'ingresso', titulo: tx(T.qdIngresso, idioma), icone: 'tag', cor: '#4F46F7', abrir: () => Alert.alert(tx(T.ingressoTit, idioma), tx(T.ingressoTxt, idioma), [{ text: tx(T.abrirFifa, idioma), onPress: () => Linking.openURL(URL_INGRESSOS_FIFA) }, { text: 'OK', style: 'cancel' }]) },
          ]).map((q) => (
            <TouchableOpacity key={q.id} style={s.quadroToque} activeOpacity={0.85} onPress={q.abrir} accessibilityRole="button" accessibilityLabel={q.titulo}>
              <View style={[s.quadro, { backgroundColor: `${q.cor}33`, borderColor: `${q.cor}66` }]}>
                <View style={[s.quadroIcone, { backgroundColor: q.cor }]}><Feather name={q.icone as any} size={19} color="#FFFFFF" /></View>
                <Text style={s.quadroTit} numberOfLines={2}>{q.titulo}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* Seleção + selo da prévia, numa linha discreta */}
        <View style={[s.selLinha, { marginHorizontal: MARGEM, marginTop: 28 }]}>
          <Text style={s.selTxt}>{tx(T.torcendoPor, idioma)} <Text style={s.selNome}>{nomeSel}</Text></Text>
          <Pressable onPress={trocar} hitSlop={10} accessibilityRole="button"><Text style={s.link}>{tx(T.trocar, idioma)}</Text></Pressable>
        </View>
        <View style={{ paddingHorizontal: MARGEM, marginTop: 8 }}><SeloPrototipo /></View>

        {/* Para a equipe — módulo 8 (painel Embratur), não aparece para o turista */}
        <View style={{ paddingHorizontal: MARGEM }}>
          <TituloSecao texto={tx(T.paraEquipe, idioma)} />
        </View>
        <Linha icone="bar-chart-2" cor="#8A2BE2" titulo={tx(T.painelTit, idioma)} sub={tx(T.painelSub, idioma)} onPress={() => Alert.alert(tx(T.painelTit, idioma), tx(T.painelTxt, idioma))} />
        {faltam > 0 && <Text style={s.rodapeTxt}>{txv(T.faltam, idioma, { n: faltam })}</Text>}
      </ScrollView>
      )}
    </View>
  );
}

function BolinhaDegradeIcone({ icone, cor }: { icone: string; cor: string }) {
  return <BolinhaDegrade cor={cor} tamanho={42}><Feather name={icone as any} size={18} color="#FFFFFF" /></BolinhaDegrade>;
}

function Linha({ icone, cor, titulo, sub, onPress }: { icone: string; cor: string; titulo: string; sub: string; onPress: () => void }) {
  return (
    <Pressable style={({ pressed }) => [s.linhaCard, pressed && { opacity: 0.85 }]} onPress={onPress} accessibilityRole="button" accessibilityLabel={titulo}>
      <BolinhaDegradeIcone icone={icone} cor={cor} />
      <View style={{ flex: 1 }}>
        <Text style={s.linhaTit}>{titulo}</Text>
        <Text style={s.linhaSub}>{sub}</Text>
      </View>
      <Feather name="chevron-right" size={18} color={C.dim} />
    </Pressable>
  );
}

function BotaoSeguro({ icone, rotulo, cor, onPress }: { icone: string; rotulo: string; cor: string; onPress: () => void }) {
  return (
    <Pressable style={({ pressed }) => [s.botSeg, pressed && { opacity: 0.8 }]} onPress={onPress} accessibilityRole="button" accessibilityLabel={rotulo}>
      <Feather name={icone as any} size={17} color={cor} />
      <Text style={s.botSegTxt} numberOfLines={1}>{rotulo}</Text>
    </Pressable>
  );
}

function BolinhaIcone() {
  return (
    <View style={s.checkinIcone}><Feather name="map-pin" size={18} color={C.rosa} /></View>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: C.bg },
  kicker: { color: C.rosa, fontSize: 11.5, fontWeight: '800', letterSpacing: 1.1, marginBottom: 6 },
  h1: { color: C.texto, fontSize: 28, fontWeight: '800', lineHeight: 33 },
  h2: { color: C.texto, fontSize: 19, fontWeight: '700', marginBottom: 10 },
  sub: { color: C.dim, fontSize: 14, lineHeight: 20, marginTop: 6 },
  passos: { flexDirection: 'row', gap: 6, marginVertical: 22 },
  passo: { flex: 1, height: 4, borderRadius: 2, backgroundColor: C.borda },
  passoOn: { backgroundColor: C.rosa },
  opcao: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.borda, borderRadius: 16, padding: 16, marginBottom: 10, minHeight: 60 },
  opcaoOn: { borderColor: C.rosa, backgroundColor: C.rosa + '14' },
  sigla: { color: C.dim, fontWeight: '800', fontSize: 13, width: 26 },
  opcaoTit: { color: C.texto, fontSize: 16, fontWeight: '700' },
  opcaoSub: { color: C.dim, fontSize: 12.5, marginTop: 3, lineHeight: 17 },
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C.rosa, borderRadius: 16, minHeight: 52, marginTop: 14 },
  ctaTxt: { color: C.bg, fontWeight: '800', fontSize: 15.5 },
  pular: { alignSelf: 'center', paddingVertical: 14, paddingHorizontal: 20, marginTop: 4 },
  pularTxt: { color: C.dim, fontSize: 14, fontWeight: '600' },
  aviso: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: C.amarelo + '14', borderRadius: 12, padding: 12, marginTop: 6 },
  avisoTxt: { color: C.dim, fontSize: 13, lineHeight: 18, flex: 1 },

  subMod: { color: C.dim, fontSize: 13.5, marginTop: 2 },
  selLinha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
  selTxt: { color: C.dim, fontSize: 13.5, flexShrink: 1 },
  selNome: { color: C.texto, fontWeight: '700' },
  link: { color: C.rosa, fontSize: 13.5, fontWeight: '700' },

  prox: { flexDirection: 'row', marginHorizontal: MARGEM, marginTop: 18, borderRadius: 16, overflow: 'hidden', backgroundColor: C.card, borderWidth: 1, borderColor: C.borda, minHeight: 120 },
  proxCorpo: { flex: 1, padding: 14, gap: 3, justifyContent: 'center' },
  proxTag: { color: C.rosa, fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6 },
  proxTit: { color: C.texto, fontSize: 17, fontWeight: '800', marginTop: 2 },
  proxSub: { color: C.dim, fontSize: 13 },
  proxRotulo: { color: C.amarelo, fontSize: 12, fontWeight: '700' },
  proxBtn: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8, backgroundColor: C.texto, borderRadius: 16, paddingHorizontal: 12, minHeight: 30 },
  proxBtnTxt: { color: C.bg, fontSize: 11.5, fontWeight: '800', letterSpacing: 0.4 },
  proxFaixa: { width: 88, backgroundColor: C.rosa, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, gap: 4 },
  proxEm: { color: C.bg, fontSize: 11, fontWeight: '800', textAlign: 'center' },

  diaMes: { width: 50, height: 54, borderRadius: 12, backgroundColor: C.rosa + '22', alignItems: 'center', justifyContent: 'center' },
  diaMesGrande: { backgroundColor: 'transparent', width: 70, height: 'auto' as any },
  dia: { color: C.texto, fontSize: 21, fontWeight: '800', lineHeight: 25 },
  mes: { color: C.rosa, fontSize: 11, fontWeight: '800', letterSpacing: 1 },

  atalhos: { flexDirection: 'row', justifyContent: 'space-around', paddingHorizontal: MARGEM - 4, marginTop: 22 },
  secaoSub: { color: C.dim, fontSize: 13, marginTop: -4, marginBottom: 12, marginHorizontal: 2 },
  fileira: { gap: 10, paddingHorizontal: MARGEM },

  jogo: { width: 250, backgroundColor: C.card, borderWidth: 1, borderColor: C.borda, borderRadius: 16, padding: 14 },
  jogoRotulo: { color: C.amarelo, fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6 },
  jogoTit: { color: C.texto, fontSize: 16, fontWeight: '700', marginTop: 3 },
  jogoRodape: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.borda },
  jogoSub: { color: C.dim, fontSize: 13, flex: 1, lineHeight: 18 },
  jogoFraco: { color: C.fraco, fontSize: 12, marginTop: 4, marginLeft: 18 },

  checkin: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: MARGEM, marginTop: 18, backgroundColor: C.card, borderWidth: 1, borderColor: C.rosa + '55', borderRadius: 16, padding: 14 },
  checkinIcone: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.rosa + '22', alignItems: 'center', justifyContent: 'center' },
  checkinTit: { color: C.texto, fontSize: 15, fontWeight: '700' },
  checkinSub: { color: C.dim, fontSize: 12.5, marginTop: 2 },

  cidade: { width: 150, height: 196, borderRadius: 18, overflow: 'hidden', backgroundColor: C.card },
  bandeira: { position: 'absolute', top: 10, right: 10, backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2 },
  cidadeRodape: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, backgroundColor: 'rgba(0,0,0,0.55)' },
  cidadeNome: { color: '#FFFFFF', fontSize: 17, lineHeight: 21, fontWeight: '800' },
  cidadeSub: { color: '#E5DDF2', fontSize: 11.5, marginTop: 2 },
  status: { alignSelf: 'flex-start', marginTop: 8, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3, backgroundColor: 'rgba(255,255,255,0.16)' },
  statusOn: { backgroundColor: C.rosa },
  statusTxt: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' },

  ingresso: { backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.amarelo + '55', padding: 16, marginTop: 28 },
  ingressoTit: { color: C.texto, fontSize: 15, fontWeight: '700' },
  ingressoTxt: { color: C.dim, fontSize: 13, lineHeight: 19, marginTop: 8 },
  ctaSec: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: C.borda, borderRadius: 12, minHeight: 46, marginTop: 12 },
  ctaSecTxt: { color: C.texto, fontWeight: '700', fontSize: 14 },
  linhaCard: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: MARGEM, backgroundColor: C.card, borderWidth: 1, borderColor: C.borda, borderRadius: 16, padding: 14 },
  linhaTit: { color: C.texto, fontSize: 15, fontWeight: '700' },
  linhaSub: { color: C.dim, fontSize: 12.5, marginTop: 2, lineHeight: 17 },
  exp: { width: 160, height: 200, borderRadius: 18, overflow: 'hidden', padding: 12 },
  expIcone: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  expTit: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', lineHeight: 20 },
  expSub: { color: '#F1E9FF', fontSize: 12, marginTop: 3, lineHeight: 16 },
  tenda: { marginHorizontal: MARGEM, marginTop: 24, backgroundColor: C.card, borderWidth: 1, borderColor: C.amarelo + '55', borderRadius: 16, padding: 14 },
  tendaTopo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tendaTit: { color: C.texto, fontSize: 15, fontWeight: '700' },
  tendaLocal: { color: C.amarelo, fontSize: 12, fontWeight: '700', marginTop: 2 },
  tendaTxt: { color: C.dim, fontSize: 13, lineHeight: 19, marginTop: 10 },
  seguro: { marginHorizontal: MARGEM, marginTop: 12, backgroundColor: C.card, borderWidth: 1, borderColor: C.verde + '55', borderRadius: 16, padding: 14 },
  seguroTit: { color: C.texto, fontSize: 15, fontWeight: '700' },
  seguroSub: { color: C.dim, fontSize: 12.5, marginTop: 2 },
  seguroBotoes: { flexDirection: 'row', gap: 8, marginTop: 12 },
  botSeg: { flex: 1, alignItems: 'center', gap: 5, backgroundColor: C.bg, borderRadius: 12, paddingVertical: 10, minHeight: 56, justifyContent: 'center' },
  botSegTxt: { color: C.texto, fontSize: 12, fontWeight: '700' },
  passaporte: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: MARGEM, marginTop: 12, backgroundColor: C.card, borderWidth: 1, borderColor: '#C8853C66', borderRadius: 16, padding: 14 },
  passTit: { color: C.texto, fontSize: 15, fontWeight: '700' },
  passSub: { color: C.dim, fontSize: 12.5, marginTop: 2, lineHeight: 17 },
  carimbos: { flexDirection: 'row', gap: 6 },
  carimbo: { width: 32, height: 32, borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.fraco, alignItems: 'center', justifyContent: 'center' },
  parc: { flexDirection: 'row', marginHorizontal: MARGEM, marginTop: 24, backgroundColor: C.card, borderWidth: 1, borderColor: C.borda, borderRadius: 16, overflow: 'hidden', minHeight: 150 },
  parcFoto: { width: 118, height: '100%' as any },
  parcCorpo: { flex: 1, padding: 14, justifyContent: 'center' },
  parcTit: { color: C.texto, fontSize: 15, fontWeight: '700', lineHeight: 20 },
  parcSub: { color: C.dim, fontSize: 12.5, lineHeight: 17, marginTop: 4 },
  pilulaBtn: { alignSelf: 'flex-start', marginTop: 10, borderWidth: 1.5, borderColor: C.rosa, borderRadius: 18, paddingHorizontal: 14, minHeight: 34, justifyContent: 'center' },
  pilulaBtnTxt: { color: C.rosa, fontSize: 13, fontWeight: '700' },
  expBanner: { marginHorizontal: MARGEM, marginTop: 24, height: 190, borderRadius: 18, overflow: 'hidden', justifyContent: 'flex-end', backgroundColor: C.card },
  expBannerFoto: { position: 'absolute', left: 0, right: 0, top: -120, height: 470 },
  expBannerVeu: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,10,26,0.45)' },
  expBannerTexto: { padding: 16 },
  expBannerKicker: { color: '#FFD3E6', fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  expBannerTit: { color: '#FFFFFF', fontSize: 22, fontWeight: '800', lineHeight: 26, marginTop: 4 },
  expBannerSub: { color: '#EDE6F7', fontSize: 12.5, marginTop: 3 },
  pilulaBranca: { alignSelf: 'flex-start', marginTop: 10, backgroundColor: '#FFFFFF', borderRadius: 18, paddingHorizontal: 16, minHeight: 34, justifyContent: 'center' },
  pilulaBrancaTxt: { color: C.bg, fontSize: 13.5, fontWeight: '800' },
  resultado: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderWidth: 1, borderColor: C.borda, borderRadius: 16, padding: 12, marginBottom: 8 },
  quadros: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: MARGEM, marginTop: 22 },
  quadroToque: { width: '31%' },
  quadro: { height: 96, borderRadius: 18, overflow: 'hidden', backgroundColor: '#1C1530', borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 6 },
  quadroIcone: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  quadroTit: { fontSize: 12.5, fontWeight: '700', color: '#FFFFFF', textAlign: 'center' },
  rodapeTxt: { color: C.fraco, fontSize: 12.5, textAlign: 'center', marginTop: 18 },
});
