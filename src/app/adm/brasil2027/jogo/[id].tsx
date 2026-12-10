// Brasil 2027 — detalhe de um jogo do Brasil (prévia, só equipe).
// 09/12/2026 (tarde) — Andrea: "parece monte de texto sem contexto". Agora: placar no topo, uma linha de resumo
// (data · estádio · cidade) e as dicas em ABAS (Como chegar · Entrada · O que levar · Assistir). Cada dica vira um
// cartão curto: ícone + frase-título em destaque + detalhe em cinza (a frase é dividida no ":" ou no primeiro ponto).
// Botão do ingresso oficial fixo embaixo.
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import TopoApp from '../../../../components/TopoApp';
import BolinhaDegrade from '../../../../components/publico/BolinhaDegrade';
import { C, MARGEM, SeloPrototipo } from '../../../../components/Brasil2027Ui';
import { dataCurta, JOGO_COMUM, JOGOS_BRASIL, SEDES, T, tx, txv, URL_INGRESSOS_FIFA } from '../../../../lib/brasil2027';
import { useI18n } from '../../../../lib/i18n';

// "Metrô Linha 2, estação Maracanã: uma passarela leva..." → título + detalhe.
function dividir(t: string): { tit: string; det?: string } {
  const dp = t.indexOf(': ');
  if (dp > 0 && dp < 75) return { tit: t.slice(0, dp), det: t.charAt(dp + 2).toUpperCase() + t.slice(dp + 3) };
  const pt = t.indexOf('. ');
  if (pt > 0 && pt < 110) return { tit: t.slice(0, pt), det: t.slice(pt + 2) };
  return { tit: t };
}

type Aba = 'chegar' | 'entrada' | 'levar' | 'assistir';
const ICONES: Record<Exclude<Aba, 'assistir'>, string[]> = {
  chegar: ['navigation', 'map', 'alert-circle'],
  entrada: ['clock', 'smartphone', 'users'],
  levar: ['check-circle', 'x-circle', 'info'],
};

function Dica({ icone, texto, alerta }: { icone: string; texto: string; alerta?: boolean }) {
  const { tit, det } = dividir(texto);
  return (
    <View style={s.dica}>
      <View style={[s.dicaIcone, alerta && { backgroundColor: C.amarelo + '22' }]}><Feather name={icone as any} size={17} color={alerta ? C.amarelo : C.rosa} /></View>
      <View style={{ flex: 1 }}>
        <Text style={s.dicaTit}>{tit}</Text>
        {!!det && <Text style={s.dicaDet}>{det}</Text>}
      </View>
    </View>
  );
}

function Time({ nome, bandeira }: { nome: string; bandeira?: string }) {
  return (
    <View style={s.time}>
      {bandeira ? <Text style={s.bandeira}>{bandeira}</Text> : <View style={s.escudo}><Feather name="shield" size={24} color={C.fraco} /></View>}
      <Text style={[s.timeNome, !bandeira && { color: C.dim }]} numberOfLines={1}>{nome}</Text>
    </View>
  );
}

export default function JogoBrasil2027() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { idioma } = useI18n();
  const [aba, setAba] = useState<Aba>('chegar');
  const jogo = JOGOS_BRASIL.find((j) => j.id === id);

  if (!jogo) return <View style={s.tela}><TopoApp /></View>;
  const sede = SEDES.find((x) => x.slug === jogo.sede)!;

  const abas: { id: Aba; rotulo: string }[] = [
    { id: 'chegar', rotulo: tx(T.abaChegar, idioma) },
    { id: 'entrada', rotulo: tx(T.abaEntrada, idioma) },
    { id: 'levar', rotulo: tx(T.abaLevar, idioma) },
    { id: 'assistir', rotulo: tx(T.abaAssistir, idioma) },
  ];
  const itens = aba === 'chegar' ? jogo.chegar[idioma] : aba === 'entrada' ? JOGO_COMUM.portoes[idioma] : aba === 'levar' ? JOGO_COMUM.levar[idioma] : [];

  return (
    <View style={s.tela}>
      <TopoApp />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 110 }} showsVerticalScrollIndicator={false}>
        <View style={{ paddingHorizontal: MARGEM }}>
          <SeloPrototipo />

          {/* Placar */}
          <View style={s.hero}>
            <Text style={s.rotulo}>{tx(jogo.rotulo, idioma).toUpperCase()}</Text>
            <View style={s.placar}>
              <Time nome="Brasil" bandeira="🇧🇷" />
              <Text style={s.x}>×</Text>
              <Time nome={jogo.adversaria || tx(T.aDefinir, idioma)} bandeira={jogo.adversaria ? '🏳️' : undefined} />
            </View>
            {!jogo.adversaria && <Text style={s.definir}>{tx(T.adversariaDefinir, idioma)}</Text>}
          </View>

          {/* Resumo em 3 blocos */}
          <View style={s.resumo}>
            <View style={s.resumoItem}>
              <Feather name="calendar" size={15} color={C.rosa} />
              <Text style={s.resumoValor} numberOfLines={1}>{dataCurta(jogo.data, idioma)}</Text>
              <Text style={s.resumoRot} numberOfLines={1}>{jogo.horario || tx(T.horarioDefinir, idioma)}</Text>
            </View>
            <View style={[s.resumoItem, s.resumoBorda]}>
              <Feather name="flag" size={15} color={C.rosa} />
              <Text style={s.resumoValor} numberOfLines={1}>{jogo.estadio.replace('Estádio ', '')}</Text>
              <Text style={s.resumoRot} numberOfLines={1}>{tx(T.estadio, idioma)}</Text>
            </View>
            <View style={[s.resumoItem, s.resumoBorda]}>
              <Feather name="map-pin" size={15} color={C.rosa} />
              <Text style={s.resumoValor} numberOfLines={1}>{sede.cidade}</Text>
              <Text style={s.resumoRot} numberOfLines={1}>{jogo.bairro}</Text>
            </View>
          </View>
        </View>

        {/* Abas */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.abas}>
          {abas.map((a) => {
            const on = a.id === aba;
            return (
              <Pressable key={a.id} onPress={() => setAba(a.id)} style={[s.aba, on && s.abaOn]} accessibilityRole="tab" accessibilityState={{ selected: on }}>
                <Text style={[s.abaTxt, on && s.abaTxtOn]}>{a.rotulo}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={{ paddingHorizontal: MARGEM }}>
          {aba !== 'assistir' ? (
            <View style={s.lista}>
              {itens.map((t, i) => (
                <View key={i}>
                  {i > 0 && <View style={s.sep} />}
                  <Dica icone={ICONES[aba][i] || 'info'} texto={t} alerta={(aba === 'chegar' && i === itens.length - 1) || (aba === 'levar' && i === 1)} />
                </View>
              ))}
            </View>
          ) : (
            <View style={s.lista}>
              <View style={s.dica}>
                <BolinhaDegrade cor="#007AFF" tamanho={40}><Feather name="tv" size={18} color="#FFFFFF" /></BolinhaDegrade>
                <View style={{ flex: 1 }}>
                  <Text style={s.dicaTit}>{tx(T.semIngresso, idioma)}</Text>
                  <Text style={s.dicaDet}>{tx(T.semIngressoTxt, idioma)}</Text>
                </View>
              </View>
              {jogo.bares ? (
                <TouchableOpacity style={s.botao} onPress={() => router.push(jogo.bares as any)} accessibilityRole="button">
                  <Text style={s.botaoTxt}>{tx(T.verBares, idioma)}</Text><Feather name="chevron-right" size={16} color={C.rosa} />
                </TouchableOpacity>
              ) : (
                <Text style={[s.dicaDet, { marginTop: 12 }]}>{tx(T.aConfirmar, idioma)}</Text>
              )}
            </View>
          )}

          {!!sede.guia && (
            <TouchableOpacity style={s.guia} onPress={() => router.push(sede.guia as any)} accessibilityRole="button">
              <BolinhaDegrade cor="#8A2BE2" tamanho={36}><Feather name="book-open" size={16} color="#FFFFFF" /></BolinhaDegrade>
              <Text style={[s.guiaTxt, { flex: 1 }]}>{txv(T.guiaDaCidade, idioma, { c: sede.cidade })}</Text>
              <Feather name="chevron-right" size={18} color={C.dim} />
            </TouchableOpacity>
          )}

          <View style={s.aviso}>
            <Feather name="alert-triangle" size={15} color={C.amarelo} />
            <Text style={s.avisoTxt}><Text style={{ color: C.texto, fontWeight: '700' }}>{tx(T.ingressoTit, idioma)}. </Text>{tx(T.ingressoTxt, idioma)}</Text>
          </View>
        </View>
      </ScrollView>

      <View style={[s.barra, { paddingBottom: insets.bottom + 10 }]}>
        <TouchableOpacity style={s.cta} onPress={() => Linking.openURL(URL_INGRESSOS_FIFA)} accessibilityRole="link">
          <Feather name="external-link" size={17} color={C.bg} /><Text style={s.ctaTxt}>{tx(T.ingressosFifa, idioma)}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: C.bg },
  hero: { backgroundColor: C.card, borderRadius: 18, borderWidth: 1, borderColor: C.borda, paddingVertical: 18, paddingHorizontal: 14, marginTop: 12 },
  rotulo: { color: C.amarelo, fontSize: 11, fontWeight: '800', letterSpacing: 1, textAlign: 'center' },
  placar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, marginTop: 12 },
  time: { alignItems: 'center', width: 112 },
  bandeira: { fontSize: 40, lineHeight: 50 },
  escudo: { width: 50, height: 50, borderRadius: 25, backgroundColor: C.borda, alignItems: 'center', justifyContent: 'center' },
  timeNome: { color: C.texto, fontWeight: '800', fontSize: 16, marginTop: 6 },
  x: { color: C.fraco, fontSize: 22, fontWeight: '800' },
  definir: { color: C.dim, fontSize: 12.5, textAlign: 'center', marginTop: 8 },
  resumo: { flexDirection: 'row', backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.borda, marginTop: 10, paddingVertical: 12 },
  resumoItem: { flex: 1, alignItems: 'center', gap: 3, paddingHorizontal: 6 },
  resumoBorda: { borderLeftWidth: 1, borderLeftColor: C.borda },
  resumoValor: { color: C.texto, fontSize: 13.5, fontWeight: '800' },
  resumoRot: { color: C.fraco, fontSize: 11.5 },
  abas: { gap: 8, paddingHorizontal: MARGEM, paddingTop: 20, paddingBottom: 12 },
  aba: { paddingHorizontal: 15, minHeight: 36, borderRadius: 18, justifyContent: 'center', backgroundColor: C.card, borderWidth: 1, borderColor: C.borda },
  abaOn: { backgroundColor: C.rosa, borderColor: C.rosa },
  abaTxt: { color: C.dim, fontSize: 13.5, fontWeight: '700' },
  abaTxtOn: { color: C.bg },
  lista: { backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.borda, padding: 14 },
  sep: { height: 1, backgroundColor: C.borda, marginVertical: 12, marginLeft: 52 },
  dica: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  dicaIcone: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.rosa + '1F', alignItems: 'center', justifyContent: 'center' },
  dicaTit: { color: C.texto, fontSize: 14.5, fontWeight: '700', lineHeight: 20 },
  dicaDet: { color: C.dim, fontSize: 13, lineHeight: 18, marginTop: 3 },
  botao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: C.rosa + '66', borderRadius: 12, minHeight: 46, paddingHorizontal: 14, marginTop: 14 },
  botaoTxt: { color: C.rosa, fontWeight: '700', fontSize: 14 },
  guia: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderWidth: 1, borderColor: C.borda, borderRadius: 16, padding: 12, marginTop: 10 },
  guiaTxt: { color: C.texto, fontWeight: '700', fontSize: 14.5 },
  aviso: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: C.amarelo + '14', borderRadius: 12, padding: 12, marginTop: 10 },
  avisoTxt: { color: C.dim, fontSize: 12.5, lineHeight: 18, flex: 1 },
  barra: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: MARGEM, paddingTop: 10, backgroundColor: C.bg, borderTopWidth: 1, borderTopColor: C.borda },
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C.rosa, borderRadius: 16, minHeight: 52 },
  ctaTxt: { color: C.bg, fontWeight: '800', fontSize: 15.5 },
});
