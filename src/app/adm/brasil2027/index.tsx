// Brasil 2027 · futebol feminino — PROTÓTIPO (só equipe: fica dentro de /adm, que exige is_admin()).
// Fluxo: 1) idioma → 2) seleção → início do módulo (3 jogos do Brasil + guias das cidades + aviso de ingresso).
// A escolha fica salva no aparelho (lib/brasil2027.ts). "Trocar" volta para a entrada.
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BotaoVoltar } from '../../../components/CabecalhoTela';
import {
  apagarPref, dataCurta, diasAte, JOGOS_BRASIL, lerPref, salvarPref, SEDES, T, tx, txv, URL_INGRESSOS_FIFA,
  type PrefBrasil2027, type Selecao,
} from '../../../lib/brasil2027';
import { IDIOMAS, useI18n } from '../../../lib/i18n';
import { C, SeloPrototipo } from '../../../components/Brasil2027Ui';

export default function Brasil2027() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { idioma, setIdioma } = useI18n();
  const [pref, setPref] = useState<PrefBrasil2027 | null | undefined>(undefined);
  const [passo, setPasso] = useState<'idioma' | 'selecao'>('idioma');
  const [avisoOutra, setAvisoOutra] = useState(false);

  useEffect(() => { lerPref().then(setPref); }, []);

  const escolher = async (sel: Selecao) => {
    if (sel === 'outra') { setAvisoOutra(true); return; }
    const p = { selecao: sel };
    await salvarPref(p);
    setPref(p);
  };
  const trocar = async () => { await apagarPref(); setPref(null); setPasso('idioma'); setAvisoOutra(false); };

  if (pref === undefined) {
    return <View style={[s.tela, { alignItems: 'center', justifyContent: 'center' }]}><ActivityIndicator color={C.rosa} /></View>;
  }

  // ---------- Entrada ----------
  if (!pref) {
    return (
      <ScrollView style={s.tela} contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 32, paddingHorizontal: 20 }}>
        <View style={s.linhaTopo}><BotaoVoltar /><SeloPrototipo /></View>
        <Text style={s.kicker}>{tx(T.nomeModulo, idioma).toUpperCase()}</Text>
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
              <Text style={s.ctaTxt}>{tx(T.continuar, idioma)}</Text><Feather name="arrow-right" size={18} color="#fff" />
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={s.h2}>{tx(T.qualSelecao, idioma)}</Text>
            <Text style={[s.sub, { marginBottom: 14 }]}>{tx(T.qualSelecaoSub, idioma)}</Text>
            {([
              ['brasil', '🇧🇷', T.selBrasil, T.selBrasilSub],
              ['outra', '🌍', T.selOutra, T.selOutraSub],
              ['nenhuma', '🏳️‍🌈', T.selNenhuma, T.selNenhumaSub],
            ] as const).map(([id, emoji, tit, sub]) => (
              <TouchableOpacity key={id} style={[s.opcao, id === 'outra' && { opacity: 0.6 }]} onPress={() => escolher(id)} accessibilityRole="button">
                <Text style={{ fontSize: 26 }}>{emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={s.opcaoTit}>{tx(tit, idioma)}</Text>
                  <Text style={s.opcaoSub}>{tx(sub, idioma)}</Text>
                </View>
                <Feather name="chevron-right" size={18} color={C.fraco} />
              </TouchableOpacity>
            ))}
            {avisoOutra && (
              <View style={s.aviso}><Feather name="clock" size={16} color={C.amarelo} /><Text style={s.avisoTxt}>{tx(T.emBreveSorteio, idioma)}</Text></View>
            )}
            {avisoOutra && (
              <TouchableOpacity style={s.cta} onPress={() => escolher('brasil')} accessibilityRole="button">
                <Text style={s.ctaTxt}>{tx(T.selBrasil, idioma)} 🇧🇷</Text><Feather name="arrow-right" size={18} color="#fff" />
              </TouchableOpacity>
            )}
          </>
        )}
      </ScrollView>
    );
  }

  // ---------- Início do módulo ----------
  const faltam = diasAte('2027-06-24');
  const nomeSel = pref.selecao === 'brasil' ? `🇧🇷 ${tx(T.selBrasil, idioma)}` : `🏳️‍🌈 ${tx(T.selNenhuma, idioma)}`;

  return (
    <ScrollView style={s.tela} contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, paddingHorizontal: 16 }}>
      <View style={s.linhaTopo}><BotaoVoltar /><SeloPrototipo /></View>

      <View style={s.hero}>
        <Text style={s.kicker}>{tx(T.periodo, idioma).toUpperCase()}</Text>
        <Text style={s.h1}>{tx(T.nomeModulo, idioma)}</Text>
        {faltam > 0 && <Text style={s.contagem}>{txv(T.faltam, idioma, { n: faltam })}</Text>}
        <View style={s.selLinha}>
          <Text style={s.selRotulo}>{tx(T.torcendoPor, idioma)}</Text>
          <Text style={s.selNome}>{nomeSel}</Text>
          <TouchableOpacity onPress={trocar} style={s.trocar} accessibilityRole="button"><Text style={s.trocarTxt}>{tx(T.trocar, idioma)}</Text></TouchableOpacity>
        </View>
      </View>

      {/* Os 3 jogos do Brasil */}
      <Text style={s.secao}>{tx(T.jogosBrasil, idioma)}</Text>
      <Text style={s.secaoSub}>{tx(T.jogosBrasilSub, idioma)}</Text>
      {JOGOS_BRASIL.map((j) => {
        const sede = SEDES.find((x) => x.slug === j.sede)!;
        const [, m, d] = j.data.split('-');
        return (
          <TouchableOpacity key={j.id} style={s.jogo} onPress={() => router.push(`/adm/brasil2027/jogo/${j.id}` as any)} accessibilityRole="button" accessibilityLabel={`${tx(j.rotulo, idioma)}, ${dataCurta(j.data, idioma)}, ${sede.cidade}`}>
            <View style={s.data}><Text style={s.dataDia}>{Number(d)}</Text><Text style={s.dataMes}>{m === '06' ? 'JUN' : 'JUL'}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={s.jogoRotulo}>{tx(j.rotulo, idioma).toUpperCase()}</Text>
              <Text style={s.jogoTit}>🇧🇷 Brasil × {j.adversaria || '?'}</Text>
              <Text style={s.jogoSub}>{sede.cidade} · {j.estadio}</Text>
              <Text style={s.jogoFraco}>{dataCurta(j.data, idioma)} · {j.horario || tx(T.horarioDefinir, idioma)}</Text>
            </View>
            <Feather name="chevron-right" size={18} color={C.fraco} />
          </TouchableOpacity>
        );
      })}
      <View style={s.aviso}><Feather name="shuffle" size={15} color={C.amarelo} /><Text style={s.avisoTxt}>{tx(T.adversariaDefinir, idioma)}</Text></View>

      {/* Guias das cidades */}
      <Text style={[s.secao, { marginTop: 26 }]}>{tx(T.guiasCidades, idioma)}</Text>
      <Text style={s.secaoSub}>{tx(T.guiasCidadesSub, idioma)}</Text>
      <View style={s.grade}>
        {SEDES.map((c) => {
          const aberto = !!c.guia;
          const temBrasil = JOGOS_BRASIL.some((j) => j.sede === c.slug);
          return (
            <TouchableOpacity key={c.slug} style={[s.cidade, aberto && s.cidadeAberta, !aberto && { opacity: 0.55 }]} disabled={!aberto} onPress={() => c.guia && router.push(c.guia as any)} accessibilityRole="button" accessibilityState={{ disabled: !aberto }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={s.cidadeNome} numberOfLines={1}>{c.cidade}</Text>
                {temBrasil && <Text style={{ fontSize: 12 }}>🇧🇷</Text>}
              </View>
              <Text style={s.cidadeSub} numberOfLines={1}>{c.estadio} · {txv(T.jogosNaCidade, idioma, { n: c.jogos })}</Text>
              <Text style={[s.cidadeTag, aberto && { color: C.rosa }]}>{aberto ? `${tx(T.guiaCompleto, idioma)} →` : tx(T.emBreve, idioma)}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Ingresso oficial */}
      <View style={s.ingresso}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Feather name="alert-triangle" size={18} color={C.amarelo} />
          <Text style={s.ingressoTit}>{tx(T.ingressoTit, idioma)}</Text>
        </View>
        <Text style={s.ingressoTxt}>{tx(T.ingressoTxt, idioma)}</Text>
        <TouchableOpacity style={s.ctaSec} onPress={() => Linking.openURL(URL_INGRESSOS_FIFA)} accessibilityRole="link">
          <Feather name="external-link" size={15} color={C.texto} /><Text style={s.ctaSecTxt}>{tx(T.abrirFifa, idioma)}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: C.bg },
  linhaTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  kicker: { color: C.rosa, fontSize: 11.5, fontWeight: '800', letterSpacing: 1.2, marginBottom: 6 },
  h1: { color: C.texto, fontSize: 28, fontWeight: '800', lineHeight: 33 },
  h2: { color: C.texto, fontSize: 19, fontWeight: '700', marginBottom: 8 },
  sub: { color: C.dim, fontSize: 14, lineHeight: 20, marginTop: 6 },
  passos: { flexDirection: 'row', gap: 6, marginVertical: 22 },
  passo: { flex: 1, height: 4, borderRadius: 2, backgroundColor: C.borda },
  passoOn: { backgroundColor: C.rosa },
  opcao: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.borda, borderRadius: 16, padding: 16, marginBottom: 10, minHeight: 60 },
  opcaoOn: { borderColor: C.rosa, backgroundColor: C.rosa + '14' },
  sigla: { color: C.dim, fontWeight: '800', fontSize: 13, width: 26 },
  opcaoTit: { color: C.texto, fontSize: 16, fontWeight: '700' },
  opcaoSub: { color: C.dim, fontSize: 12.5, marginTop: 3, lineHeight: 17 },
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C.rosa, borderRadius: 14, paddingVertical: 15, marginTop: 14 },
  ctaTxt: { color: '#fff', fontWeight: '800', fontSize: 15.5 },
  ctaSec: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: C.borda, borderRadius: 12, paddingVertical: 12, marginTop: 12 },
  ctaSecTxt: { color: C.texto, fontWeight: '700', fontSize: 14 },
  aviso: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: C.amarelo + '12', borderRadius: 12, padding: 12, marginTop: 6 },
  avisoTxt: { color: C.dim, fontSize: 13, lineHeight: 18, flex: 1 },
  hero: { backgroundColor: C.card, borderRadius: 20, padding: 18, borderWidth: 1, borderColor: C.borda, marginBottom: 22 },
  contagem: { color: C.verde, fontSize: 14, fontWeight: '700', marginTop: 10 },
  selLinha: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: C.borda },
  selRotulo: { color: C.fraco, fontSize: 12.5 },
  selNome: { color: C.texto, fontSize: 14, fontWeight: '700', flex: 1 },
  trocar: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: '#262632' },
  trocarTxt: { color: C.texto, fontSize: 12.5, fontWeight: '700' },
  secao: { color: C.texto, fontSize: 15, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' },
  secaoSub: { color: C.dim, fontSize: 13, marginTop: 4, marginBottom: 12 },
  jogo: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.borda, borderRadius: 16, padding: 14, marginBottom: 10 },
  data: { width: 54, height: 58, borderRadius: 12, backgroundColor: C.verde + '22', alignItems: 'center', justifyContent: 'center' },
  dataDia: { color: C.texto, fontSize: 22, fontWeight: '800' },
  dataMes: { color: C.verde, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  jogoRotulo: { color: C.amarelo, fontSize: 10.5, fontWeight: '800', letterSpacing: 0.8 },
  jogoTit: { color: C.texto, fontSize: 16, fontWeight: '700', marginTop: 3 },
  jogoSub: { color: C.dim, fontSize: 13, marginTop: 2 },
  jogoFraco: { color: C.fraco, fontSize: 12, marginTop: 2 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cidade: { width: '48%', flexGrow: 1, backgroundColor: C.card, borderWidth: 1, borderColor: C.borda, borderRadius: 14, padding: 12, minHeight: 84 },
  cidadeAberta: { borderColor: C.rosa + '88' },
  cidadeNome: { color: C.texto, fontSize: 14.5, fontWeight: '700', flexShrink: 1 },
  cidadeSub: { color: C.dim, fontSize: 11.5, marginTop: 3 },
  cidadeTag: { color: C.fraco, fontSize: 11.5, fontWeight: '700', marginTop: 8 },
  ingresso: { backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.amarelo + '55', padding: 16, marginTop: 26 },
  ingressoTit: { color: C.texto, fontSize: 15, fontWeight: '700' },
  ingressoTxt: { color: C.dim, fontSize: 13, lineHeight: 19, marginTop: 8 },
});
