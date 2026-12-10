// Brasil 2027 — Experiências no Brasil (São Paulo, dias sem jogo). Prévia, só equipe.
// 09/12/2026 — lista compacta (bolinha + título + detalhe), no lugar dos cartões grandes da tela principal.
import { Feather } from '@expo/vector-icons';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useState } from 'react';

import BolinhaDegrade from '../../../components/publico/BolinhaDegrade';
import { C, MARGEM, TopoBusca } from '../../../components/Brasil2027Ui';
import { EXPERIENCIAS, T, tx } from '../../../lib/brasil2027';
import { useI18n } from '../../../lib/i18n';

const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function ExperienciasBrasil2027() {
  const insets = useSafeAreaInsets();
  const { idioma } = useI18n();
  const [busca, setBusca] = useState('');
  const q = norm(busca.trim());
  const lista = EXPERIENCIAS.filter((e) => !q || norm(`${tx(e.titulo, idioma)} ${tx(e.sub, idioma)}`).includes(q));

  return (
    <View style={s.tela}>
      <TopoBusca placeholder={tx(T.buscarEm, idioma)} valor={busca} onChange={setBusca} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: MARGEM, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <View style={s.capa}>
          <Image source={require('../../../assets/images/onboarding/ob-3-viaje.jpg')} style={s.capaFoto} resizeMode="cover" />
          <View style={s.veu} />
          <View style={{ padding: 16 }}>
            <Text style={s.kicker}>{tx(T.expBannerKicker, idioma)}</Text>
            <Text style={s.tit}>{tx(T.expBannerTit, idioma)}</Text>
            <Text style={s.sub}>{tx(T.experienciasSub, idioma)}</Text>
          </View>
        </View>

        <View style={s.lista}>
          {lista.map((e, i) => (
            <Pressable key={e.id} onPress={() => Alert.alert(tx(e.titulo, idioma), tx(T.experienciaTxt, idioma))} style={({ pressed }) => [s.linha, i > 0 && s.borda, pressed && { opacity: 0.8 }]} accessibilityRole="button">
              <BolinhaDegrade cor={e.cores[0]} tamanho={44}><Feather name={e.icone as any} size={19} color="#FFFFFF" /></BolinhaDegrade>
              <View style={{ flex: 1 }}>
                <Text style={s.lTit}>{tx(e.titulo, idioma)}</Text>
                <Text style={s.lSub}>{tx(e.sub, idioma)}</Text>
              </View>
              <View style={s.tag}><Text style={s.tagTxt}>{tx(T.emBreveMaio, idioma)}</Text></View>
            </Pressable>
          ))}
        </View>
        <Text style={s.nota}>{tx(T.experienciaTxt, idioma)}</Text>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: C.bg },
  capa: { height: 170, borderRadius: 18, overflow: 'hidden', justifyContent: 'flex-end', marginTop: 6, backgroundColor: C.card },
  capaFoto: { position: 'absolute', left: 0, right: 0, top: -120, height: 470 },
  veu: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,10,26,0.45)' },
  kicker: { color: '#FFD3E6', fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  tit: { color: '#FFFFFF', fontSize: 21, fontWeight: '800', marginTop: 4 },
  sub: { color: '#EDE6F7', fontSize: 12.5, marginTop: 3 },
  lista: { backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.borda, paddingHorizontal: 12, marginTop: 16 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  borda: { borderTopWidth: 1, borderTopColor: C.borda },
  lTit: { color: C.texto, fontSize: 15, fontWeight: '700' },
  lSub: { color: C.dim, fontSize: 12.5, marginTop: 2, lineHeight: 17 },
  tag: { backgroundColor: C.rosa + '22', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 },
  tagTxt: { color: C.rosa, fontSize: 10.5, fontWeight: '800' },
  nota: { color: C.fraco, fontSize: 12.5, textAlign: 'center', marginTop: 16, lineHeight: 18 },
});
