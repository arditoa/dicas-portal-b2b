// 10/12/2026 — "Complete seu perfil": abre depois do login com Apple/Google/Facebook (ou em conta nova sem
// data de nascimento). Nome e foto já vêm da conta; aqui a pessoa confirma o nome, põe a data de nascimento
// (obrigatória, app 18+), o WhatsApp se quiser e aceita os Termos. Depois segue para "Benefícios em 1 toque",
// onde o botão principal é "Ligar todos" — nada vem ligado antes do toque (LGPD).
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COR } from '../components/publico/tema';
import { abrirNoApp } from '../lib/abrirNoApp';
import { useAuth } from '../lib/authContext';
import { beneficiosJaVistos } from '../lib/beneficios';
import { supabase } from '../lib/supabase';
import { BOTAO } from '../components/ui/Botao';

const URL_SITE = 'https://dicaslgbt.com.br';

const mascaraData = (t: string) => {
  const d = t.replace(/\D/g, '').slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4, 8)].filter(Boolean).join('/');
};
const paraISO = (br: string): string | null => {
  const m = br.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const [, dd, mm, aa] = m.map(Number) as unknown as number[];
  const dt = new Date(Date.UTC(aa, mm - 1, dd));
  if (dt.getUTCFullYear() !== aa || dt.getUTCMonth() !== mm - 1 || dt.getUTCDate() !== dd || aa < 1900) return null;
  return `${aa}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
};
const tem18 = (iso: string) => {
  const n = new Date(iso + 'T12:00:00');
  const h = new Date();
  let idade = h.getFullYear() - n.getFullYear();
  if (h.getMonth() < n.getMonth() || (h.getMonth() === n.getMonth() && h.getDate() < n.getDate())) idade--;
  return idade >= 18;
};

export default function CompletarPerfil() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const [nome, setNome] = useState('');
  const [foto, setFoto] = useState<string | null>(null);
  const [nascimento, setNascimento] = useState('');
  const [whats, setWhats] = useState('');
  const [aceite, setAceite] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [carregado, setCarregado] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    const m = (user.user_metadata || {}) as Record<string, any>;
    void supabase.from('profiles').select('social_name, full_name, avatar_url, phone').eq('id', user.id).maybeSingle().then(({ data }) => {
      const p = (data || {}) as Record<string, any>;
      setNome(p.social_name || (p.full_name || m.full_name || m.name || '').split(' ')[0] || '');
      setFoto(p.avatar_url || m.avatar_url || m.picture || null);
      setWhats(p.phone || '');
      setCarregado(true);
    });
  }, [user?.id]);

  const salvar = async () => {
    if (!user?.id) return;
    if (!nome.trim()) return Alert.alert('Seu nome', 'Diga como prefere ser chamado(a/e).');
    const iso = paraISO(nascimento);
    if (!iso) return Alert.alert('Data de nascimento', 'Informe no formato DD/MM/AAAA.');
    if (!tem18(iso)) {
      return Alert.alert('Idade mínima', 'O Dicas LGBT+ é para maiores de 18 anos. Sua conta não será usada.', [
        { text: 'Entendi', onPress: () => { void signOut().then(() => router.replace('/(tabs)' as any)); } },
      ]);
    }
    if (!aceite) return Alert.alert('Termos', 'Para continuar, aceite os Termos de Uso e a Política de Privacidade.');
    setSalvando(true);
    const { error } = await supabase.from('profiles').update({
      social_name: nome.trim(), birth_date: iso, phone: whats.replace(/\D/g, '') || null, aceitou_lgpd: true,
    }).eq('id', user.id);
    setSalvando(false);
    if (error) return Alert.alert('Não deu para salvar', 'Tente de novo em instantes.');
    const visto = await beneficiosJaVistos(user.id).catch(() => true);
    router.replace((visto ? '/(tabs)/profile' : '/beneficios') as any);
  };

  if (!carregado) return <View style={[s.tela, { alignItems: 'center', justifyContent: 'center' }]}><ActivityIndicator color={COR.rosa} /></View>;

  return (
    <View style={s.tela}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 28, paddingHorizontal: 20, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center' }}>
          {foto ? <Image source={{ uri: foto }} style={s.foto} /> : <View style={[s.foto, { alignItems: 'center', justifyContent: 'center' }]}><Feather name="user" size={30} color={COR.detalhe} /></View>}
          <Text style={s.titulo} accessibilityRole="header">Falta pouco{nome ? `, ${nome}` : ''}!</Text>
          <Text style={s.sub}>Confirme seus dados para usar cupons, Lista VIP e check-in.</Text>
        </View>

        <Text style={s.rot}>Nome social</Text>
        <TextInput style={s.campo} value={nome} onChangeText={setNome} placeholder="Seu nome ou apelido" placeholderTextColor={COR.fraco} autoCapitalize="words" />

        <Text style={s.rot}>Data de nascimento</Text>
        <TextInput style={s.campo} value={nascimento} onChangeText={(t) => setNascimento(mascaraData(t))} placeholder="DD/MM/AAAA" placeholderTextColor={COR.fraco} keyboardType="number-pad" maxLength={10} />

        <Text style={s.rot}>WhatsApp <Text style={{ fontWeight: '400' }}>(opcional)</Text></Text>
        <TextInput style={s.campo} value={whats} onChangeText={setWhats} placeholder="(11) 99999-9999" placeholderTextColor={COR.fraco} keyboardType="phone-pad" />

        <TouchableOpacity style={s.aceite} onPress={() => setAceite(!aceite)} activeOpacity={0.8} accessibilityRole="checkbox" accessibilityState={{ checked: aceite }}>
          <View style={[s.check, aceite && s.checkOn]}>{aceite && <Feather name="check" size={13} color="#FFF" />}</View>
          <Text style={s.aceiteTxt}>
            Li e aceito os <Text style={s.link} onPress={() => void abrirNoApp(`${URL_SITE}/termos-de-uso`)}>Termos de Uso</Text> e a{' '}
            <Text style={s.link} onPress={() => void abrirNoApp(`${URL_SITE}/privacidade`)}>Política de Privacidade</Text>.
          </Text>
        </TouchableOpacity>
        <View style={s.nota}>
          <Feather name="lock" size={13} color={COR.fraco} style={{ marginTop: 2 }} />
          <Text style={s.notaTxt}>A data de nascimento confirma que você tem 18+. Nada disso aparece para outras pessoas, e você apaga quando quiser em Conta.</Text>
        </View>

        <TouchableOpacity style={[s.botao, salvando && { opacity: 0.6 }]} onPress={() => void salvar()} disabled={salvando} accessibilityRole="button">
          {salvando ? <ActivityIndicator color="#FFF" /> : <Text style={s.botaoTxt}>Continuar</Text>}
        </TouchableOpacity>
        <Pressable onPress={() => { void signOut().then(() => router.replace('/(tabs)/profile' as any)); }} style={{ alignSelf: 'center', padding: 14 }} accessibilityRole="button">
          <Text style={{ color: COR.fraco, fontSize: 14 }}>Não é você? Sair</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: COR.fundo },
  foto: { width: 84, height: 84, borderRadius: 42, backgroundColor: COR.cartao },
  titulo: { color: COR.texto, fontSize: 26, fontWeight: '800', marginTop: 14, textAlign: 'center' },
  sub: { color: COR.detalhe, fontSize: 15, lineHeight: 21, marginTop: 6, textAlign: 'center', marginBottom: 10 },
  rot: { color: COR.detalhe, fontSize: 14, fontWeight: '700', marginTop: 16, marginBottom: 6 },
  campo: { backgroundColor: COR.cartao, borderRadius: 14, borderWidth: 1, borderColor: COR.separador, color: COR.texto, fontSize: 16, paddingHorizontal: 14, minHeight: 50 },
  aceite: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginTop: 20, backgroundColor: COR.cartao, borderRadius: 14, padding: 14 },
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: COR.roxo, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: COR.roxo },
  aceiteTxt: { flex: 1, color: COR.detalhe, fontSize: 14, lineHeight: 20 },
  link: { color: COR.rosa, fontWeight: '700', textDecorationLine: 'underline' },
  nota: { flexDirection: 'row', gap: 8, paddingHorizontal: 6, marginTop: 10 },
  notaTxt: { flex: 1, color: COR.fraco, fontSize: 12, lineHeight: 17 },
  botao: { backgroundColor: BOTAO.fundo, borderWidth: 1, borderColor: BOTAO.borda, borderRadius: BOTAO.raio, minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 24 },
  botaoTxt: { color: '#FFF', fontSize: 15, fontWeight: '600' },
});
