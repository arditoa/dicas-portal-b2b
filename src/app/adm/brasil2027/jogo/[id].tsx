// Brasil 2027 — detalhe de um jogo do Brasil (protótipo, só equipe).
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BotaoVoltar } from '../../../../components/CabecalhoTela';
import { C, SeloPrototipo } from '../../../../components/Brasil2027Ui';
import { dataCurta, JOGO_COMUM, JOGOS_BRASIL, SEDES, T, tx, txv, URL_INGRESSOS_FIFA } from '../../../../lib/brasil2027';
import { useI18n } from '../../../../lib/i18n';

function Bloco({ icone, titulo, itens }: { icone: string; titulo: string; itens: string[] }) {
  return (
    <View style={s.bloco}>
      <View style={s.blocoTopo}><Feather name={icone as any} size={16} color={C.rosa} /><Text style={s.blocoTit}>{titulo}</Text></View>
      {itens.map((t, i) => (
        <View key={i} style={s.item}><View style={s.ponto} /><Text style={s.itemTxt}>{t}</Text></View>
      ))}
    </View>
  );
}

export default function JogoBrasil2027() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { idioma } = useI18n();
  const jogo = JOGOS_BRASIL.find((j) => j.id === id);

  if (!jogo) {
    return <View style={[s.tela, { paddingTop: insets.top + 8, paddingHorizontal: 16 }]}><BotaoVoltar /></View>;
  }
  const sede = SEDES.find((x) => x.slug === jogo.sede)!;

  return (
    <ScrollView style={s.tela} contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, paddingHorizontal: 16 }}>
      <View style={s.linhaTopo}><BotaoVoltar /><SeloPrototipo /></View>

      <View style={s.hero}>
        <Text style={s.rotulo}>{tx(jogo.rotulo, idioma).toUpperCase()}</Text>
        <View style={s.placar}>
          <View style={s.time}><Text style={s.bandeira}>🇧🇷</Text><Text style={s.timeNome}>Brasil</Text></View>
          <Text style={s.x}>×</Text>
          <View style={s.time}><Text style={s.bandeira}>{jogo.adversaria ? '🏳️' : '❔'}</Text><Text style={s.timeNome}>{jogo.adversaria || '?'}</Text></View>
        </View>
        {!jogo.adversaria && <Text style={s.definir}>{tx(T.adversariaDefinir, idioma)}</Text>}
        <View style={s.infos}>
          <View style={s.info}><Feather name="calendar" size={14} color={C.dim} /><Text style={s.infoTxt}>{dataCurta(jogo.data, idioma)} · {jogo.horario || tx(T.horarioDefinir, idioma)}</Text></View>
          <View style={s.info}><Feather name="map-pin" size={14} color={C.dim} /><Text style={s.infoTxt}>{jogo.estadio} · {jogo.bairro} · {sede.cidade}</Text></View>
        </View>
      </View>

      <Bloco icone="navigation" titulo={tx(T.comoChegar, idioma)} itens={jogo.chegar[idioma]} />
      <Bloco icone="log-in" titulo={tx(T.portoes, idioma)} itens={JOGO_COMUM.portoes[idioma]} />
      <Bloco icone="briefcase" titulo={tx(T.oQueLevar, idioma)} itens={JOGO_COMUM.levar[idioma]} />

      <View style={s.bloco}>
        <View style={s.blocoTopo}><Feather name="tv" size={16} color={C.rosa} /><Text style={s.blocoTit}>{tx(T.ondeAssistir, idioma)}</Text></View>
        {jogo.bares ? (
          <TouchableOpacity style={s.botao} onPress={() => router.push(jogo.bares as any)} accessibilityRole="button">
            <Text style={s.botaoTxt}>{tx(T.verBares, idioma)}</Text><Feather name="chevron-right" size={16} color={C.texto} />
          </TouchableOpacity>
        ) : (
          <Text style={s.itemTxt}>{tx(T.emBreve, idioma)}</Text>
        )}
      </View>

      {!!sede.guia && (
        <TouchableOpacity style={[s.botao, s.botaoGuia]} onPress={() => router.push(sede.guia as any)} accessibilityRole="button">
          <Feather name="book-open" size={16} color="#fff" />
          <Text style={[s.botaoTxt, { flex: 1 }]}>{txv(T.guiaDaCidade, idioma, { c: sede.cidade })}</Text>
          <Feather name="arrow-right" size={16} color="#fff" />
        </TouchableOpacity>
      )}

      <View style={s.ingresso}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Feather name="alert-triangle" size={17} color={C.amarelo} /><Text style={s.blocoTit}>{tx(T.ingressoTit, idioma)}</Text>
        </View>
        <Text style={[s.itemTxt, { marginTop: 8 }]}>{tx(T.ingressoTxt, idioma)}</Text>
        <TouchableOpacity style={[s.botao, { marginTop: 12 }]} onPress={() => Linking.openURL(URL_INGRESSOS_FIFA)} accessibilityRole="link">
          <Feather name="external-link" size={15} color={C.texto} /><Text style={[s.botaoTxt, { flex: 1 }]}>{tx(T.abrirFifa, idioma)}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: C.bg },
  linhaTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  hero: { backgroundColor: C.card, borderRadius: 20, borderWidth: 1, borderColor: C.borda, padding: 18, marginBottom: 16 },
  rotulo: { color: C.amarelo, fontSize: 11, fontWeight: '800', letterSpacing: 1, textAlign: 'center' },
  placar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 22, marginTop: 14 },
  time: { alignItems: 'center', width: 96 },
  bandeira: { fontSize: 40 },
  timeNome: { color: C.texto, fontWeight: '800', fontSize: 16, marginTop: 6 },
  x: { color: C.fraco, fontSize: 22, fontWeight: '800' },
  definir: { color: C.dim, fontSize: 12.5, textAlign: 'center', marginTop: 10 },
  infos: { marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: C.borda, gap: 8 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoTxt: { color: C.dim, fontSize: 13.5, flex: 1 },
  bloco: { backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.borda, padding: 16, marginBottom: 12 },
  blocoTopo: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  blocoTit: { color: C.texto, fontSize: 15.5, fontWeight: '700' },
  item: { flexDirection: 'row', gap: 10, marginBottom: 8 },
  ponto: { width: 5, height: 5, borderRadius: 3, backgroundColor: C.rosa, marginTop: 8 },
  itemTxt: { color: C.dim, fontSize: 13.5, lineHeight: 20, flex: 1 },
  botao: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: C.borda, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14 },
  botaoTxt: { color: C.texto, fontWeight: '700', fontSize: 14 },
  botaoGuia: { backgroundColor: C.rosa, borderColor: C.rosa, marginBottom: 12 },
  ingresso: { backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.amarelo + '55', padding: 16 },
});
