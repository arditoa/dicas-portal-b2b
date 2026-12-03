// 02/12/2026 — "Últimas casas" (modelo iFood): guarda no aparelho as últimas casas que a pessoa abriu,
// para a Home mostrar atalhos de volta. Só ids, no próprio celular (nada vai para o servidor).
import AsyncStorage from '@react-native-async-storage/async-storage';

const CHAVE = 'ultimas_casas_v1';
const MAX = 10;

export async function registrarUltimaCasa(id: string) {
  if (!id) return;
  try {
    const atual: string[] = JSON.parse((await AsyncStorage.getItem(CHAVE)) || '[]');
    const nova = [id, ...atual.filter((x) => x !== id)].slice(0, MAX);
    await AsyncStorage.setItem(CHAVE, JSON.stringify(nova));
  } catch {
    // sem espaço ou sem permissão: segue sem guardar
  }
}

export async function lerUltimasCasas(): Promise<string[]> {
  try {
    return JSON.parse((await AsyncStorage.getItem(CHAVE)) || '[]');
  } catch {
    return [];
  }
}
