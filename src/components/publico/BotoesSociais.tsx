// 10/12/2026 — "Continuar com Apple / Google / Facebook" na aba Conta (Entrar e Criar conta).
// Apple vem primeiro e com o mesmo tamanho dos outros (regra 4.8 e manual de marca da Apple).
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, Alert, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { entrarCom, ProvedorSocial } from '../../lib/loginSocial';

const BOTOES: { p: ProvedorSocial; rot: string; icone: keyof typeof Ionicons.glyphMap; fundo: string; cor: string; borda?: string }[] = [
  { p: 'apple', rot: 'Continuar com Apple', icone: 'logo-apple', fundo: '#FFFFFF', cor: '#000000' },
  { p: 'google', rot: 'Continuar com Google', icone: 'logo-google', fundo: '#1C1530', cor: '#FFFFFF', borda: '#3A3156' },
  { p: 'facebook', rot: 'Continuar com Facebook', icone: 'logo-facebook', fundo: '#1877F2', cor: '#FFFFFF' },
];

export default function BotoesSociais({ aoEntrar }: { aoEntrar?: () => void }) {
  const [ocupado, setOcupado] = useState<ProvedorSocial | null>(null);
  const entrar = async (p: ProvedorSocial) => {
    setOcupado(p);
    try {
      const ok = await entrarCom(p);
      if (ok) aoEntrar?.();
    } catch (e: any) {
      Alert.alert('Não deu para entrar', e?.message || 'Tente de novo ou use o e-mail.');
    } finally { setOcupado(null); }
  };
  // No Android a Apple aparece por último (no iPhone, primeiro).
  const lista = Platform.OS === 'ios' ? BOTOES : [...BOTOES.slice(1), BOTOES[0]];
  return (
    <View style={{ gap: 10 }}>
      {lista.map((b) => (
        <TouchableOpacity key={b.p} style={[s.btn, { backgroundColor: b.fundo, borderColor: b.borda || b.fundo }]} onPress={() => void entrar(b.p)}
          disabled={!!ocupado} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={b.rot}>
          {ocupado === b.p ? <ActivityIndicator color={b.cor} /> : <Ionicons name={b.icone} size={20} color={b.cor} />}
          <Text style={[s.txt, { color: b.cor }]}>{b.rot}</Text>
        </TouchableOpacity>
      ))}
      <View style={s.ou}>
        <View style={s.linha} /><Text style={s.ouTxt}>ou com e-mail</Text><View style={s.linha} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  btn: { minHeight: 50, borderRadius: 14, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 16 },
  txt: { fontSize: 16, fontWeight: '700' },
  ou: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6, marginBottom: 4 },
  linha: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: '#3A3156' },
  ouTxt: { color: '#8E86A3', fontSize: 13 },
});
