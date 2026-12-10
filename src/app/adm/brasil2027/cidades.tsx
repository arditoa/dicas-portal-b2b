// Brasil 2027 — guias das 8 cidades-sede (prévia, só equipe). Grade de cartões com foto, igual aos Destinos.
// 09/12/2026 — saiu da tela principal: lá fica só a bolinha "Cidades" (sem repetir conteúdo).
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import FundoCaixaDegrade from '../../../components/FundoCaixaDegrade';
import { C, MARGEM, TopoBusca } from '../../../components/Brasil2027Ui';
import { JOGOS_BRASIL, SEDES, T, tx, txv } from '../../../lib/brasil2027';
import { carregarDestinos, DESTINOS_PADRAO, type Destino } from '../../../lib/destinos';
import { useI18n } from '../../../lib/i18n';

const DEGRADES: [string, string][] = [['#0E7490', '#1E3A8A'], ['#15803D', '#0E7490'], ['#B45309', '#DB2777'], ['#6D28D9', '#DB2777'], ['#0EA5E9', '#4338CA']];
const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function CidadesBrasil2027() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { idioma } = useI18n();
  const [busca, setBusca] = useState('');
  const [destinos, setDestinos] = useState<Destino[]>(DESTINOS_PADRAO);
  useEffect(() => { void carregarDestinos().then(setDestinos).catch(() => {}); }, []);
  const q = norm(busca.trim());
  const lista = SEDES.filter((c) => !q || norm(`${c.cidade} ${c.estadio}`).includes(q));

  return (
    <View style={s.tela}>
      <TopoBusca placeholder={tx(T.buscarEm, idioma)} valor={busca} onChange={setBusca} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: MARGEM, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <Text style={s.h1}>{tx(T.guiasCidades, idioma)}</Text>
        <Text style={s.sub}>{tx(T.guiasCidadesSub, idioma)}</Text>
        <View style={s.grade}>
          {lista.map((c, i) => {
            const aberto = !!c.guia;
            const foto = destinos.find((d) => d.slug === c.slug)?.foto_url || null;
            const temBrasil = JOGOS_BRASIL.some((j) => j.sede === c.slug);
            return (
              <Pressable key={c.slug} style={({ pressed }) => [s.cidade, pressed && { opacity: 0.85 }]}
                onPress={() => (aberto ? router.push(c.guia as any) : Alert.alert(c.cidade, txv(T.emProducaoTxt, idioma, { c: c.cidade })))}
                accessibilityRole="button" accessibilityLabel={`${c.cidade}. ${aberto ? tx(T.guiaCompleto, idioma) : tx(T.guiaEmProducao, idioma)}`}>
                {foto ? <Image source={{ uri: foto }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <FundoCaixaDegrade id={`b27c-${c.slug}`} cores={DEGRADES[i % DEGRADES.length]} />}
                {temBrasil && <View style={s.bandeira}><Text style={{ fontSize: 13 }}>🇧🇷</Text></View>}
                <View style={s.rodape}>
                  <Text style={s.nome} numberOfLines={2}>{c.cidade}</Text>
                  <Text style={s.info} numberOfLines={1}>{c.curto || c.estadio} · {txv(T.jogosNaCidade, idioma, { n: c.jogos })}</Text>
                  <View style={[s.status, aberto && { backgroundColor: C.rosa }]}>
                    <Text style={[s.statusTxt, aberto && { color: C.bg }]}>{aberto ? tx(T.guiaCompleto, idioma) : tx(T.guiaEmProducao, idioma)}</Text>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: C.bg },
  h1: { color: C.texto, fontSize: 26, fontWeight: '800', marginTop: 6 },
  sub: { color: C.dim, fontSize: 13.5, marginTop: 2, marginBottom: 14 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  cidade: { width: '48.5%', height: 210, borderRadius: 18, overflow: 'hidden', backgroundColor: C.card },
  bandeira: { position: 'absolute', top: 10, right: 10, backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2 },
  rodape: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, backgroundColor: 'rgba(0,0,0,0.55)' },
  nome: { color: '#FFFFFF', fontSize: 17, lineHeight: 21, fontWeight: '800' },
  info: { color: '#E5DDF2', fontSize: 11.5, marginTop: 2 },
  status: { alignSelf: 'flex-start', marginTop: 8, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3, backgroundColor: 'rgba(255,255,255,0.16)' },
  statusTxt: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' },
});
