// 03/12/2026 — App Store 5.1.1(v): excluir a conta dentro do app, fácil de achar (Conta › Privacidade e segurança
// e fim de Meu perfil). Explica o que é apagado, pede para digitar EXCLUIR e chama excluir_minha_conta (migração 035).
// Sem pedir contato por e-mail ou WhatsApp. Depois sai da conta e volta para o Início.
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { TelaPublica } from '../components/publico/TelaPublica';
import { COR } from '../components/publico/tema';
import { useAuth } from '../lib/authContext';
import { supabase } from '../lib/supabase';
import { BOTAO } from '../components/ui/Botao';

const APAGADO = [
  'Seu login, nome, telefone e data de nascimento',
  'Favoritos, cupons, check-ins, Lista VIP e cartão fidelidade',
  'Suas avaliações e sua presença no "Eu vou"',
  'Suas fotos em Minhas memórias e sua foto de perfil',
];

// Fotos ficam no Storage (fora da cascata do banco): apaga antes, sem travar se falhar.
async function apagarFotos(userId: string) {
  try {
    const { data } = await supabase.storage.from('memorias').list(userId, { limit: 1000 });
    const caminhos = (data || []).map((f) => `${userId}/${f.name}`);
    if (caminhos.length) await supabase.storage.from('memorias').remove(caminhos);
  } catch {}
  try { await supabase.storage.from('avatares').remove([`${userId}/avatar.jpg`]); } catch {}
}

export default function ExcluirConta() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [texto, setTexto] = useState('');
  const [excluindo, setExcluindo] = useState(false);
  const confirmado = texto.trim().toUpperCase() === 'EXCLUIR';

  const excluir = async () => {
    if (!user?.id || !confirmado) return;
    setExcluindo(true);
    try {
      await apagarFotos(user.id);
      const { error } = await supabase.rpc('excluir_minha_conta');
      if (error) throw error;
      await signOut();
      router.replace('/(tabs)' as any);
      Alert.alert('Conta excluída', 'Sua conta e seus dados foram apagados.');
    } catch {
      setExcluindo(false);
      Alert.alert('Não deu para excluir agora', 'Confira sua internet e tente de novo em instantes.');
    }
  };

  if (!user) {
    return (
      <TelaPublica titulo="Excluir minha conta">
        <Text style={s.texto}>Entre na sua conta para excluí-la.</Text>
      </TelaPublica>
    );
  }

  return (
    <TelaPublica titulo="Excluir minha conta" subtitulo="Isso não pode ser desfeito.">
      <Text style={s.secao}>O QUE É APAGADO</Text>
      <View style={s.bloco}>
        {APAGADO.map((t, i) => (
          <View key={t} style={[s.linha, i < APAGADO.length - 1 && s.separador]}>
            <Feather name="trash-2" size={16} color={COR.vermelho} />
            <Text style={s.linhaTxt}>{t}</Text>
          </View>
        ))}
      </View>
      <Text style={s.nota}>Casas e festas que você cadastrou como parceiro continuam no app, sem o seu nome.</Text>

      <Text style={s.secao}>PARA CONFIRMAR, DIGITE EXCLUIR</Text>
      <TextInput
        style={s.campo}
        value={texto}
        onChangeText={setTexto}
        placeholder="EXCLUIR"
        placeholderTextColor={COR.fraco}
        autoCapitalize="characters"
        autoCorrect={false}
        accessibilityLabel="Digite EXCLUIR para confirmar"
      />

      <Pressable
        onPress={() => void excluir()}
        disabled={!confirmado || excluindo}
        style={({ pressed }) => [s.botao, (!confirmado || excluindo) && { opacity: 0.4 }, pressed && { opacity: 0.85 }]}
        accessibilityRole="button"
        accessibilityState={{ disabled: !confirmado || excluindo, busy: excluindo }}
      >
        {excluindo ? <ActivityIndicator color="#FFFFFF" /> : <Text style={s.botaoTxt}>Excluir minha conta</Text>}
      </Pressable>
      <Pressable onPress={() => router.back()} style={s.cancelar} accessibilityRole="button">
        <Text style={s.cancelarTxt}>Cancelar</Text>
      </Pressable>
    </TelaPublica>
  );
}

const s = StyleSheet.create({
  texto: { color: COR.detalhe, fontSize: 15, marginTop: 12 },
  secao: { color: COR.detalhe, fontSize: 13, letterSpacing: 0.4, marginTop: 22, marginBottom: 7, marginHorizontal: 6 },
  bloco: { backgroundColor: COR.cartao, borderRadius: 16, overflow: 'hidden' },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 50, paddingVertical: 10 },
  separador: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COR.separador },
  linhaTxt: { flex: 1, color: COR.texto, fontSize: 15 },
  nota: { color: COR.detalhe, fontSize: 12.5, lineHeight: 18, marginTop: 8, marginHorizontal: 6 },
  campo: { height: 50, backgroundColor: COR.cartao, borderRadius: 14, paddingHorizontal: 14, color: COR.texto, fontSize: 16, fontWeight: '700', letterSpacing: 1 },
  botao: { marginTop: 18, height: 48, borderRadius: BOTAO.raio, backgroundColor: BOTAO.perigoFundo, borderWidth: 1, borderColor: BOTAO.perigoBorda, alignItems: 'center', justifyContent: 'center' },
  botaoTxt: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  cancelar: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  cancelarTxt: { color: COR.detalhe, fontSize: 15, fontWeight: '600' },
});
