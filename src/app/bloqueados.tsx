// 03/12/2026 — App Store 1.2: Conta › Privacidade e segurança › Pessoas bloqueadas.
// Lista quem eu bloqueei (tabela bloqueios, RLS "bloqueios_dono") e permite desbloquear.
// O nome vem de perfis_publicos (primeiro nome público, o mesmo das avaliações).
import { Feather } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { TelaPublica } from '../components/publico/TelaPublica';
import { COR } from '../components/publico/tema';
import { useAuth } from '../lib/authContext';
import { supabase } from '../lib/supabase';

type Bloqueado = { id: string; nome: string; desde: string };

export default function Bloqueados() {
  const { user } = useAuth();
  const [lista, setLista] = useState<Bloqueado[] | null>(null);

  const carregar = useCallback(async () => {
    if (!user?.id) return setLista([]);
    const { data, error } = await supabase.from('bloqueios').select('bloqueado_id, created_at').eq('bloqueador_id', user.id).order('created_at', { ascending: false });
    if (error) return setLista([]);
    const linhas = (data as { bloqueado_id: string; created_at: string }[]) || [];
    const ids = linhas.map((l) => l.bloqueado_id);
    const nomes = new Map<string, string>();
    if (ids.length) {
      const { data: pp } = await (supabase.from('perfis_publicos') as any).select('id, display_name').in('id', ids);
      for (const p of (pp as { id: string; display_name: string | null }[]) || []) if (p.display_name) nomes.set(p.id, p.display_name);
    }
    setLista(linhas.map((l) => ({ id: l.bloqueado_id, nome: nomes.get(l.bloqueado_id) || 'Pessoa', desde: l.created_at })));
  }, [user?.id]);

  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));

  const desbloquear = (b: Bloqueado) => {
    Alert.alert(`Desbloquear ${b.nome}?`, 'Vocês voltam a ver as avaliações e a presença no "Eu vou" um do outro.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Desbloquear',
        onPress: async () => {
          const { error } = await supabase.from('bloqueios').delete().eq('bloqueador_id', user!.id).eq('bloqueado_id', b.id);
          if (error) return Alert.alert('Não deu agora', 'Tente de novo em instantes.');
          setLista((l) => (l || []).filter((x) => x.id !== b.id));
        },
      },
    ]);
  };

  return (
    <TelaPublica titulo="Pessoas bloqueadas" subtitulo="Quem você bloqueou não vê sua presença e você não vê as avaliações e a presença dela.">
      {lista === null ? (
        <ActivityIndicator color={COR.rosa} style={{ marginTop: 24 }} />
      ) : !lista.length ? (
        <View style={s.vazio}>
          <Feather name="slash" size={28} color={COR.fraco} />
          <Text style={s.vazioTxt}>Você não bloqueou ninguém.</Text>
          <Text style={s.vazioSub}>Para bloquear, toque no ⋯ de uma avaliação ou num rosto do "Eu vou".</Text>
        </View>
      ) : (
        <View style={s.bloco}>
          {lista.map((b, i) => (
            <View key={b.id} style={[s.linha, i < lista.length - 1 && s.separador]}>
              <View style={s.avatar}><Text style={s.inicial}>{b.nome.charAt(0).toUpperCase()}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={s.nome} numberOfLines={1}>{b.nome}</Text>
                <Text style={s.desde}>Bloqueada em {new Date(b.desde).toLocaleDateString('pt-BR')}</Text>
              </View>
              <Pressable onPress={() => desbloquear(b)} style={s.botao} accessibilityRole="button" accessibilityLabel={`Desbloquear ${b.nome}`}>
                <Text style={s.botaoTxt}>Desbloquear</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </TelaPublica>
  );
}

const s = StyleSheet.create({
  bloco: { backgroundColor: COR.cartao, borderRadius: 16, overflow: 'hidden', marginTop: 12 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 60, paddingVertical: 8 },
  separador: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COR.separador },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: COR.separador, alignItems: 'center', justifyContent: 'center' },
  inicial: { color: COR.texto, fontSize: 15, fontWeight: '800' },
  nome: { color: COR.texto, fontSize: 15, fontWeight: '700' },
  desde: { color: COR.detalhe, fontSize: 12.5, marginTop: 1 },
  botao: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  botaoTxt: { color: COR.rosa, fontSize: 15, fontWeight: '700' },
  vazio: { alignItems: 'center', gap: 8, marginTop: 40, paddingHorizontal: 20 },
  vazioTxt: { color: COR.texto, fontSize: 16, fontWeight: '700' },
  vazioSub: { color: COR.detalhe, fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
