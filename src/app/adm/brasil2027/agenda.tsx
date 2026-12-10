// Brasil 2027 — agenda dos 64 jogos (prévia, só equipe).
// 09/12/2026 — Andrea: "agenda dos jogos organizada por cidade, com filtro para escolher uma seleção".
// Topo do app (logo, segurança, idioma, busca) → pílulas das 8 cidades → filtro de seleção → jogos agrupados por dia.
// Antes do sorteio (11/12) só o Brasil está definido; as outras seleções entram no filtro depois.
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C, MARGEM, TopoBusca } from '../../../components/Brasil2027Ui';
import { AGENDA, dataCurta, SEDES, T, tx, txv } from '../../../lib/brasil2027';
import { useI18n } from '../../../lib/i18n';

const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function AgendaBrasil2027() {
  const params = useLocalSearchParams<{ sede?: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { idioma } = useI18n();
  const [sede, setSede] = useState<string | null>(params.sede || null);
  const [selecao, setSelecao] = useState<'todas' | 'brasil'>('todas');
  const [busca, setBusca] = useState('');

  const lista = useMemo(() => {
    const q = norm(busca.trim());
    return AGENDA.filter((j) => {
      if (sede && j.sede !== sede) return false;
      if (selecao === 'brasil' && !j.brasil) return false;
      if (!q) return true;
      const sd = SEDES.find((x) => x.slug === j.sede)!;
      return norm(`${sd.cidade} ${sd.estadio} ${j.fase} ${j.jogo}`).includes(q);
    });
  }, [sede, selecao, busca]);

  const dias = useMemo(() => {
    const m = new Map<string, typeof lista>();
    for (const j of lista) { const a = m.get(j.data) || []; a.push(j); m.set(j.data, a); }
    return [...m.entries()];
  }, [lista]);

  const nomeSede = sede ? SEDES.find((x) => x.slug === sede)?.cidade : null;

  return (
    <View style={s.tela}>
      <TopoBusca placeholder={tx(T.buscarEm, idioma)} valor={busca} onChange={setBusca} />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" stickyHeaderIndices={[1]}>
        <View style={{ paddingHorizontal: MARGEM, paddingTop: 6 }}>
          <Text style={s.h1}>{tx(T.agendaTit, idioma)}</Text>
          <Text style={s.sub}>{nomeSede ? `${nomeSede} · ${txv(T.nJogos, idioma, { n: lista.length })}` : txv(T.nJogos, idioma, { n: lista.length })}</Text>
        </View>

        {/* Filtros presos no topo ao rolar */}
        <View style={s.filtros}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.fileira}>
            {[{ slug: null as string | null, cidade: tx(T.todas, idioma) }, ...SEDES].map((c) => {
              const on = sede === c.slug;
              return (
                <Pressable key={c.slug || 'todas'} onPress={() => setSede(c.slug)} style={[s.pil, on && s.pilOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
                  <Text style={[s.pilTxt, on && s.pilTxtOn]}>{c.cidade}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[s.fileira, { marginTop: 8 }]}>
            <Pressable onPress={() => setSelecao('todas')} style={[s.sel, selecao === 'todas' && s.selOn]} accessibilityRole="button">
              <Feather name="globe" size={13} color={selecao === 'todas' ? C.bg : C.dim} />
              <Text style={[s.selTxt, selecao === 'todas' && s.selTxtOn]}>{tx(T.todasSelecoes, idioma)}</Text>
            </Pressable>
            <Pressable onPress={() => setSelecao('brasil')} style={[s.sel, selecao === 'brasil' && s.selOn]} accessibilityRole="button">
              <Text style={{ fontSize: 14 }}>🇧🇷</Text>
              <Text style={[s.selTxt, selecao === 'brasil' && s.selTxtOn]}>Brasil</Text>
            </Pressable>
            <Pressable onPress={() => Alert.alert(tx(T.todasSelecoes, idioma), tx(T.outrasSelecoes, idioma))} style={[s.sel, { opacity: 0.55 }]} accessibilityRole="button">
              <Feather name="plus" size={13} color={C.dim} />
              <Text style={s.selTxt}>11/12</Text>
            </Pressable>
          </ScrollView>
        </View>

        <View style={{ paddingHorizontal: MARGEM }}>
          {dias.map(([data, jogos]) => (
            <View key={data}>
              <Text style={s.dia}>{dataCurta(data, idioma)}</Text>
              <View style={s.bloco}>
                {jogos.map((j, i) => {
                  const sd = SEDES.find((x) => x.slug === j.sede)!;
                  const decisivo = !j.fase.startsWith('Grupo');
                  return (
                    <Pressable key={j.n}
                      onPress={() => (j.brasil ? router.push(`/adm/brasil2027/jogo/${j.brasil}` as any) : Alert.alert(`${txv(T.jogoN, idioma, { n: j.n })} · ${sd.cidade}`, tx(T.detalheAposSorteio, idioma)))}
                      style={({ pressed }) => [s.jogo, i > 0 && s.jogoBorda, pressed && { opacity: 0.8 }]} accessibilityRole="button">
                      <View style={[s.fase, j.brasil ? s.faseBr : decisivo ? s.faseDec : null]}>
                        <Text style={[s.faseTxt, (j.brasil || decisivo) && { color: C.bg }]} numberOfLines={1}>{j.fase.replace('Grupo ', '')}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[s.jogoTit, !j.brasil && !decisivo && { color: C.dim }]} numberOfLines={1}>{j.brasil ? '🇧🇷 ' : ''}{j.jogo}</Text>
                        <Text style={s.jogoSub} numberOfLines={1}>{sd.cidade} · {sd.curto || sd.estadio} · {txv(T.jogoN, idioma, { n: j.n })}</Text>
                      </View>
                      <Feather name="chevron-right" size={16} color={C.fraco} />
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
          {dias.length === 0 && <Text style={[s.sub, { textAlign: 'center', marginTop: 30 }]}>{tx(T.semResultado, idioma)}</Text>}
          <Text style={s.nota}>{tx(T.adversariaDefinir, idioma)} · {tx(T.horarioDefinir, idioma)}</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: C.bg },
  h1: { color: C.texto, fontSize: 26, fontWeight: '800' },
  sub: { color: C.dim, fontSize: 13.5, marginTop: 2 },
  filtros: { backgroundColor: C.bg, paddingVertical: 12 },
  fileira: { gap: 8, paddingHorizontal: MARGEM },
  pil: { height: 36, paddingHorizontal: 14, borderRadius: 18, justifyContent: 'center', backgroundColor: C.card, borderWidth: 1, borderColor: C.borda },
  pilOn: { backgroundColor: C.rosa, borderColor: C.rosa },
  pilTxt: { color: C.texto, fontSize: 13.5, fontWeight: '700' },
  pilTxtOn: { color: C.bg },
  sel: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: C.borda },
  selOn: { backgroundColor: C.texto, borderColor: C.texto },
  selTxt: { color: C.dim, fontSize: 12.5, fontWeight: '700' },
  selTxtOn: { color: C.bg },
  dia: { color: C.texto, fontSize: 13, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase', marginTop: 14, marginBottom: 8 },
  bloco: { backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.borda, paddingHorizontal: 12 },
  jogo: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 10 },
  jogoBorda: { borderTopWidth: 1, borderTopColor: C.borda },
  fase: { minWidth: 40, height: 32, paddingHorizontal: 6, borderRadius: 10, backgroundColor: C.borda, alignItems: 'center', justifyContent: 'center' },
  faseBr: { backgroundColor: C.verde },
  faseDec: { backgroundColor: C.amarelo },
  faseTxt: { color: C.texto, fontSize: 11.5, fontWeight: '800' },
  jogoTit: { color: C.texto, fontSize: 14.5, fontWeight: '700' },
  jogoSub: { color: C.fraco, fontSize: 12, marginTop: 2 },
  nota: { color: C.fraco, fontSize: 12, textAlign: 'center', marginTop: 18 },
});
