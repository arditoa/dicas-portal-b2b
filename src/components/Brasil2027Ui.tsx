// Peças visuais do protótipo Brasil 2027 (rota /adm/brasil2027, só equipe).
import { Feather } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { T, tx } from '../lib/brasil2027';
import { useI18n } from '../lib/i18n';

export const C = {
  bg: '#0B0B0E', card: '#161520', borda: '#232230', texto: '#FFFFFF', dim: '#A0A0B2', fraco: '#626274',
  rosa: '#E1306C', verde: '#3FA772', amarelo: '#F2C94C', azul: '#4A90E2',
};

export function SeloPrototipo() {
  const { idioma } = useI18n();
  return (
    <View style={st.selo}><Feather name="lock" size={11} color={C.amarelo} /><Text style={st.seloTxt}>{tx(T.prototipo, idioma)}</Text></View>
  );
}

const st = StyleSheet.create({
  selo: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderColor: C.amarelo + '66', backgroundColor: C.amarelo + '14', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  seloTxt: { color: C.amarelo, fontSize: 10.5, fontWeight: '800', letterSpacing: 0.8 },
});
