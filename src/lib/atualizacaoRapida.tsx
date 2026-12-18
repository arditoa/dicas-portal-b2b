// 17/12/2026 — Atualização pelo ar já na PRIMEIRA abertura (iPhone e Android).
// Antes o app baixava a atualização e só usava na abertura seguinte. Agora:
//   • ao abrir: procura atualização; se baixar em até 10 s, mostra "Atualizando o app…" e reinicia sozinho;
//     se demorar mais (internet lenta), fica para a próxima abertura, sem travar ninguém;
//   • ao voltar ao app depois de 30 min fora: procura de novo e, se tiver, reinicia com o mesmo aviso.
// No Expo Go e no modo de desenvolvimento não faz nada.
import * as Updates from 'expo-updates';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, Text, View } from 'react-native';

const LIMITE_ABERTURA = 10_000;
const FORA_MINIMO = 30 * 60_000;

async function buscar(): Promise<boolean> {
  try {
    const c = await Updates.checkForUpdateAsync();
    if (!c.isAvailable) return false;
    const f = await Updates.fetchUpdateAsync();
    return !!f.isNew;
  } catch {
    return false;
  }
}

export function AtualizacaoRapida() {
  const [atualizando, setAtualizando] = useState(false);
  const saiuEm = useRef<number | null>(null);

  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;
    const inicio = Date.now();
    let vivo = true;
    void buscar().then((nova) => {
      if (!vivo || !nova) return;
      if (Date.now() - inicio <= LIMITE_ABERTURA) {
        setAtualizando(true);
        setTimeout(() => void Updates.reloadAsync().catch(() => setAtualizando(false)), 400);
      }
    });
    const sub = AppState.addEventListener('change', (e) => {
      if (e === 'background') saiuEm.current = Date.now();
      if (e === 'active' && saiuEm.current && Date.now() - saiuEm.current >= FORA_MINIMO) {
        saiuEm.current = null;
        void buscar().then((nova) => {
          if (!vivo || !nova) return;
          setAtualizando(true);
          setTimeout(() => void Updates.reloadAsync().catch(() => setAtualizando(false)), 400);
        });
      }
    });
    return () => { vivo = false; sub.remove(); };
  }, []);

  if (!atualizando) return null;
  return (
    <View style={s.fundo} accessibilityLiveRegion="polite">
      <ActivityIndicator color="#E1306C" size="large" />
      <Text style={s.txt}>Atualizando o app…</Text>
    </View>
  );
}

const s = StyleSheet.create({
  fundo: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#0B0B0E', alignItems: 'center', justifyContent: 'center', gap: 14, zIndex: 999 },
  txt: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
