// 26/12/2026 (Andrea) — aviso do Match LGBT em qualquer tela do app: chegou mensagem nova numa conversa do Match → faixa rosa
// no topo com "Abrir". Olha a cada 10 s (só com conta). Some na própria conversa e quando a pessoa fecha (até chegar outra).
import { Feather } from '@expo/vector-icons';
import { usePathname, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../lib/authContext';
import { novidades } from '../lib/quemEstaAqui';

export default function AvisoMatch() {
  const { user } = useAuth();
  const router = useRouter();
  const rota = usePathname();
  const insets = useSafeAreaInsets();
  const [novas, setNovas] = useState<Record<string, number>>({});
  const [fechado, setFechado] = useState('');
  const ativo = useRef(true);

  useEffect(() => {
    if (!user) { setNovas({}); return; }
    let vivo = true;
    const ler = () => { if (ativo.current) novidades().then((n) => { if (vivo) setNovas(n); }, () => {}); };
    ler();
    const t = setInterval(ler, 10000);
    const sub = AppState.addEventListener('change', (s) => { ativo.current = s === 'active'; if (ativo.current) ler(); });
    return () => { vivo = false; clearInterval(t); sub.remove(); };
  }, [user?.id]);

  const ids = Object.keys(novas).filter((k) => novas[k] > 0);
  const total = ids.reduce((s, k) => s + novas[k], 0);
  const chave = ids.map((k) => `${k}:${novas[k]}`).join(',');
  const naConversa = ids.length === 1 && rota.includes(`/quem-esta-aqui/conversa/${ids[0]}`);
  if (!total || naConversa || fechado === chave) return null;

  const abrir = () => {
    setFechado(chave);
    router.push(`/quem-esta-aqui/conversa/${ids[0]}` as any);
  };
  return (
    <View style={[s.caixa, { top: insets.top + 6 }]} pointerEvents="box-none">
      <Pressable onPress={abrir} style={({ pressed }) => [s.faixa, pressed && { opacity: 0.9 }]} accessibilityRole="button"
        accessibilityLabel={`${total === 1 ? 'Nova mensagem' : `${total} mensagens novas`} no Match. Abrir`}>
        <Text style={s.emoji}>💬</Text>
        <View style={{ flex: 1 }}>
          <Text style={s.titulo} numberOfLines={1}>{total === 1 ? 'Nova mensagem no Match' : `${total} mensagens novas no Match`}</Text>
          <Text style={s.sub} numberOfLines={1}>{ids.length === 1 ? 'Toque para responder' : `Em ${ids.length} conversas`}</Text>
        </View>
        <Text style={s.abrir}>Abrir</Text>
        <Pressable onPress={() => setFechado(chave)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Fechar aviso">
          <Feather name="x" size={18} color="#FFFFFFCC" />
        </Pressable>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  caixa: { position: 'absolute', left: 12, right: 12, zIndex: 999, elevation: 20 },
  faixa: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#DB2777', borderRadius: 16, paddingVertical: 10, paddingHorizontal: 14,
    shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  emoji: { fontSize: 22 },
  titulo: { color: '#FFF', fontSize: 14.5, fontWeight: '800' },
  sub: { color: '#FFFFFFD9', fontSize: 12.5, marginTop: 1 },
  abrir: { color: '#FFF', fontSize: 14, fontWeight: '900', paddingHorizontal: 4 },
});
