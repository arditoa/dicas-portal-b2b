// 09/12/2026 — Cartão "Brasil 2027 · futebol feminino" na Home e na Trip.
//  • Por enquanto aparece SÓ para a equipe (profiles.role = 'admin'): é a prévia do módulo da proposta Embratur.
//  • Toque abre o módulo (/adm/brasil2027). No lançamento (abril/2027) troca a rota e tira a trava da equipe.
//  • Faixa rosa com contagem regressiva até o jogo de abertura (24/06/2027).
//  • Nome sem marcas da FIFA ("Copa do Mundo"): sempre "Brasil 2027 · futebol feminino".
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useContaAdmin } from '../lib/admin';
import { useAuth } from '../lib/authContext';
import { diasAte } from '../lib/brasil2027';
import { useI18n } from '../lib/i18n';

const ABERTURA = '2027-06-24';
const ROSA = '#E8417F';

type Idioma = 'pt' | 'en' | 'es';
const TX: Record<Idioma, Record<string, string>> = {
  pt: { tag: 'BRASIL 2027 · FUTEBOL FEMININO', titulo: 'Os 64 jogos, guias das 8 sedes e segurança, em 3 idiomas', cta: 'ABRIR', equipe: 'PRÉVIA · SÓ EQUIPE', faltam: 'FALTAM', dias: 'dias', dia: 'dia', agora: 'É agora!' },
  en: { tag: 'BRAZIL 2027 · WOMEN’S FOOTBALL', titulo: 'All 64 matches, guides to the 8 host cities and safety, in 3 languages', cta: 'OPEN', equipe: 'PREVIEW · TEAM ONLY', faltam: '', dias: 'days', dia: 'day', agora: 'It’s on!' },
  es: { tag: 'BRASIL 2027 · FÚTBOL FEMENINO', titulo: 'Los 64 partidos, guías de las 8 sedes y seguridad, en 3 idiomas', cta: 'ABRIR', equipe: 'VISTA PREVIA · SOLO EQUIPO', faltam: 'FALTAN', dias: 'días', dia: 'día', agora: '¡Ya empezó!' },
};

export default function CartaoBrasil2027() {
  const router = useRouter();
  const { user } = useAuth();
  const ehEquipe = useContaAdmin(user?.id);
  const { idioma } = useI18n();
  if (!ehEquipe) return null;

  const tx = TX[(idioma as Idioma) in TX ? (idioma as Idioma) : 'pt'];
  const dias = diasAte(ABERTURA);
  const abrir = () => router.push('/adm/brasil2027' as any);

  return (
    <Pressable style={({ pressed }) => [s.card, pressed && { opacity: 0.9 }]} onPress={abrir} accessibilityRole="button" accessibilityLabel={`${tx.tag}. ${tx.titulo}`}>
      <View style={s.corpo}>
        <View style={s.selo}><Feather name="eye" size={10} color="#FFB3CC" /><Text style={s.seloTxt}>{tx.equipe}</Text></View>
        <Text style={s.tag} numberOfLines={1}>{tx.tag}</Text>
        <Text style={s.titulo} numberOfLines={2}>{tx.titulo}</Text>
        <View style={s.btn}>
          <Text style={s.btnTxt}>{tx.cta}</Text>
          <Feather name="arrow-right" size={13} color="#1A1020" />
        </View>
      </View>
      <View style={s.faixa}>
        {dias > 0 ? (
          <>
            {!!tx.faltam && dias > 1 && <Text style={s.faixaMini}>{tx.faltam}</Text>}
            <Text style={s.faixaNum} adjustsFontSizeToFit numberOfLines={1}>{dias}</Text>
            <Text style={s.faixaUnid}>{dias === 1 ? tx.dia : tx.dias}</Text>
          </>
        ) : (
          <Text style={s.faixaUnid}>{tx.agora}</Text>
        )}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  // Mesmo formato do cartão do Carnaval (texto à esquerda, faixa da contagem à direita), em versão escura.
  card: { flexDirection: 'row', borderRadius: 14, overflow: 'hidden', backgroundColor: '#22142E', borderWidth: 1, borderColor: '#4A2A55', minHeight: 112 },
  corpo: { flex: 1, padding: 14, gap: 4, justifyContent: 'center' },
  selo: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(232,65,127,0.16)', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2, marginBottom: 2 },
  seloTxt: { fontSize: 9, fontWeight: '800', color: '#FFB3CC', letterSpacing: 0.6 },
  tag: { fontSize: 11, fontWeight: '800', color: '#FF8AB3', letterSpacing: 0.6 },
  titulo: { fontSize: 14, fontWeight: '800', color: '#FFFFFF', lineHeight: 18, flexShrink: 1 },
  btn: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6, backgroundColor: '#FFFFFF', borderRadius: 18, paddingHorizontal: 14, minHeight: 32 },
  btnTxt: { fontSize: 12, fontWeight: '800', color: '#1A1020', letterSpacing: 0.4 },
  faixa: { width: 84, backgroundColor: ROSA, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  faixaMini: { fontSize: 9, fontWeight: '800', color: '#FFFFFF', letterSpacing: 0.8 },
  faixaNum: { fontSize: 30, fontWeight: '900', color: '#FFFFFF', lineHeight: 34 },
  faixaUnid: { fontSize: 12, fontWeight: '800', color: '#FFFFFF', textAlign: 'center' },
});
