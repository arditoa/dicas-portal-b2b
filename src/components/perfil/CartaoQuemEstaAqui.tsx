// 18/12/2026 — cartão "Quem está aqui agora" · EM BREVE (Parte 1). Só em casas com check-in.
// "Me avise quando chegar" grava o interesse em public.interesse_recursos (migração 196): um por pessoa + casa + recurso.
// A casa nunca vê quem pediu; a equipe vê só o total (Modo equipe › Resumo).
import { Feather } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { CORES_PERFIL as C } from './cores';

export default function CartaoQuemEstaAqui({ localId, userId, pedirLogin }: { localId: string; userId: string | null; pedirLogin: () => void }) {
  const [pediu, setPediu] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!userId) { setPediu(false); return; }
    let vivo = true;
    (supabase.from('interesse_recursos') as any).select('id').eq('local_id', localId).eq('user_id', userId).eq('recurso', 'quem_esta_aqui').maybeSingle()
      .then(({ data }: any) => { if (vivo) setPediu(!!data); }, () => {});
    return () => { vivo = false; };
  }, [localId, userId]);

  const avisar = async () => {
    if (!userId) return pedirLogin();
    setEnviando(true);
    const { error } = await (supabase.from('interesse_recursos') as any).insert({ user_id: userId, local_id: localId, recurso: 'quem_esta_aqui' });
    setEnviando(false);
    // 23505 = já tinha pedido: conta como feito
    if (error && error.code !== '23505') return Alert.alert('Não deu agora', 'Tente de novo em alguns instantes.');
    setPediu(true);
  };

  return (
    <View style={s.cartao}>
      <View style={s.linha}>
        <View style={s.icone}><Feather name="users" size={18} color="#FFF" /></View>
        <Text style={s.titulo} numberOfLines={1}>Quem está aqui agora</Text>
        <View style={s.emBreve}><Text style={s.emBreveTxt}>EM BREVE</Text></View>
      </View>
      <Text style={s.texto}>Veja quem também está no rolê, só se você quiser aparecer.</Text>
      <Pressable
        onPress={() => void avisar()}
        disabled={pediu || enviando}
        style={({ pressed }) => [s.botao, pediu && s.botaoFeito, pressed && { opacity: 0.85 }]}
        accessibilityRole="button"
        accessibilityLabel={pediu ? 'Combinado! Vamos te avisar' : 'Me avise quando chegar'}
        accessibilityState={{ disabled: pediu, busy: enviando }}
      >
        {enviando ? <ActivityIndicator color="#FFF" /> : (
          <>
            <Feather name={pediu ? 'check' : 'bell'} size={15} color={pediu ? C.verde : '#FFF'} />
            <Text style={[s.botaoTxt, pediu && { color: C.verde }]}>{pediu ? 'Combinado! Vamos te avisar' : 'Me avise quando chegar'}</Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  cartao: { marginTop: 16, backgroundColor: C.cartao, borderRadius: 16, padding: 14 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icone: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.roxo, alignItems: 'center', justifyContent: 'center' },
  titulo: { flex: 1, color: C.texto, fontSize: 16, fontWeight: '800' },
  emBreve: { backgroundColor: C.amarelo, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  emBreveTxt: { color: '#1A1300', fontSize: 10, fontWeight: '900', letterSpacing: 0.6 },
  texto: { color: C.detalhe, fontSize: 13.5, lineHeight: 19, marginTop: 8 },
  botao: { marginTop: 12, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: '#E1306C99', backgroundColor: '#E1306C2E', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 12 },
  botaoFeito: { borderColor: 'rgba(52,211,153,0.45)', backgroundColor: 'rgba(52,211,153,0.10)' },
  botaoTxt: { color: '#FFF', fontSize: 14.5, fontWeight: '800' },
});
