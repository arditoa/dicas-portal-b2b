// Brasil 2027 — guia completo de São Paulo (protótipo, só equipe).
// Mesma anatomia que as outras 7 cidades-sede vão seguir: aeroporto, onde ficar, roteiros 1 e 3 dias,
// noite LGBT+, comer, segurança e direitos, dicas práticas. Conteúdo em lib/brasil2027.ts (GUIA_SP).
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BotaoVoltar } from '../../../components/CabecalhoTela';
import { C, SeloPrototipo } from '../../../components/Brasil2027Ui';
import { dataCurta, GUIA_SP, JOGOS_BRASIL, T, tx } from '../../../lib/brasil2027';
import { useI18n } from '../../../lib/i18n';

export default function GuiaSaoPaulo2027() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { idioma } = useI18n();
  const scroll = useRef<any>(null); // RN 0.88: ScrollView deixou de ser classe
  const posicoes = useRef<Record<string, number>>({});
  const [aberta, setAberta] = useState<Record<string, boolean>>({ aeroporto: true });
  const jogoBrasil = JOGOS_BRASIL.find((j) => j.sede === 'sao-paulo')!;

  const irPara = (id: string) => {
    setAberta((a) => ({ ...a, [id]: true }));
    const y = posicoes.current[id];
    if (typeof y === 'number') scroll.current?.scrollTo({ y: y - 10, animated: true });
  };

  return (
    <ScrollView ref={scroll} style={s.tela} contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, paddingHorizontal: 16 }}>
      <View style={s.linhaTopo}><BotaoVoltar /><SeloPrototipo /></View>

      <Text style={s.kicker}>{tx(T.nomeModulo, idioma).toUpperCase()}</Text>
      <Text style={s.h1}>{GUIA_SP.cidade}</Text>
      <Text style={s.resumo}>{tx(GUIA_SP.resumo, idioma)}</Text>

      <TouchableOpacity style={s.jogo} onPress={() => router.push(`/adm/brasil2027/jogo/${jogoBrasil.id}` as any)} accessibilityRole="button">
        <Text style={{ fontSize: 22 }}>🇧🇷</Text>
        <View style={{ flex: 1 }}>
          <Text style={s.jogoTit}>Brasil × {jogoBrasil.adversaria || '?'}</Text>
          <Text style={s.jogoSub}>{dataCurta(jogoBrasil.data, idioma)} · {jogoBrasil.estadio}</Text>
        </View>
        <Feather name="chevron-right" size={18} color={C.fraco} />
      </TouchableOpacity>

      {/* Sumário */}
      <Text style={s.sumario}>{tx(T.sumario, idioma).toUpperCase()}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 4 }} style={{ marginBottom: 14 }}>
        {GUIA_SP.secoes.map((sec) => (
          <TouchableOpacity key={sec.id} style={s.pilula} onPress={() => irPara(sec.id)} accessibilityRole="button">
            <Feather name={sec.icone as any} size={13} color={C.rosa} /><Text style={s.pilulaTxt}>{tx(sec.titulo, idioma)}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {GUIA_SP.secoes.map((sec) => {
        const on = !!aberta[sec.id];
        return (
          <View key={sec.id} style={s.secao} onLayout={(e) => { posicoes.current[sec.id] = e.nativeEvent.layout.y; }}>
            <TouchableOpacity style={s.secaoTopo} onPress={() => setAberta((a) => ({ ...a, [sec.id]: !on }))} accessibilityRole="button" accessibilityState={{ expanded: on }}>
              <View style={s.icone}><Feather name={sec.icone as any} size={16} color={C.rosa} /></View>
              <Text style={s.secaoTit}>{tx(sec.titulo, idioma)}</Text>
              <Feather name={on ? 'chevron-up' : 'chevron-down'} size={18} color={C.dim} />
            </TouchableOpacity>
            {on && (
              <View style={{ marginTop: 6 }}>
                {sec.itens.map((it, i) => (
                  <View key={i} style={s.item}>
                    {!!it.titulo && <Text style={s.itemTit}>{tx(it.titulo, idioma)}</Text>}
                    <Text style={s.itemTxt}>{tx(it.texto, idioma)}</Text>
                  </View>
                ))}
                {!!sec.botao && (
                  <TouchableOpacity style={s.botao} onPress={() => router.push(sec.botao!.rota as any)} accessibilityRole="button">
                    <Text style={s.botaoTxt}>{tx(sec.botao.rotulo, idioma)}</Text><Feather name="arrow-right" size={15} color={C.rosa} />
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: C.bg },
  linhaTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  kicker: { color: C.rosa, fontSize: 11.5, fontWeight: '800', letterSpacing: 1.2, marginBottom: 6 },
  h1: { color: C.texto, fontSize: 30, fontWeight: '800' },
  resumo: { color: C.dim, fontSize: 14, lineHeight: 21, marginTop: 8 },
  jogo: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.verde + '1A', borderWidth: 1, borderColor: C.verde + '55', borderRadius: 14, padding: 14, marginTop: 16, marginBottom: 20 },
  jogoTit: { color: C.texto, fontWeight: '700', fontSize: 15 },
  jogoSub: { color: C.dim, fontSize: 12.5, marginTop: 2 },
  sumario: { color: C.fraco, fontSize: 11.5, fontWeight: '800', letterSpacing: 1, marginBottom: 8 },
  pilula: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#262632', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  pilulaTxt: { color: C.texto, fontSize: 12.5, fontWeight: '600' },
  secao: { backgroundColor: C.card, borderWidth: 1, borderColor: C.borda, borderRadius: 16, padding: 14, marginBottom: 10 },
  secaoTopo: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 36 },
  icone: { width: 32, height: 32, borderRadius: 10, backgroundColor: C.rosa + '1F', alignItems: 'center', justifyContent: 'center' },
  secaoTit: { color: C.texto, fontSize: 15.5, fontWeight: '700', flex: 1 },
  item: { paddingTop: 10, marginTop: 10, borderTopWidth: 1, borderTopColor: C.borda },
  itemTit: { color: C.texto, fontSize: 14, fontWeight: '700', marginBottom: 4 },
  itemTxt: { color: C.dim, fontSize: 13.5, lineHeight: 20 },
  botao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: C.rosa + '66', borderRadius: 12, paddingVertical: 11, paddingHorizontal: 14, marginTop: 14 },
  botaoTxt: { color: C.rosa, fontWeight: '700', fontSize: 14 },
});
