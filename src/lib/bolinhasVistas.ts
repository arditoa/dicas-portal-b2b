// 18/12/2026 — "Novidade" nas bolinhas do perfil do local: guarda no aparelho (AsyncStorage), por casa + bolinha,
// a assinatura do conteúdo que a pessoa viu da última vez. Conteúdo diferente (ou nunca aberto) = anel rosa.
// Não usa data de atualização porque nem todo conteúdo tem uma; a assinatura muda sempre que o conteúdo muda.
import AsyncStorage from '@react-native-async-storage/async-storage';

const chaveCasa = (localId: string) => `dicas:bolinhas_vistas:${localId}`;

/** Resumo curto de um texto (djb2), só para comparar se mudou. */
export function assinatura(conteudo: unknown): string {
  const t = typeof conteudo === 'string' ? conteudo : JSON.stringify(conteudo ?? '');
  let h = 5381;
  for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export async function lerVistas(localId: string): Promise<Record<string, string>> {
  try {
    const t = await AsyncStorage.getItem(chaveCasa(localId));
    return t ? (JSON.parse(t) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export async function marcarVista(localId: string, bolinha: string, ass: string): Promise<Record<string, string>> {
  const atual = await lerVistas(localId);
  const novo = { ...atual, [bolinha]: ass };
  try { await AsyncStorage.setItem(chaveCasa(localId), JSON.stringify(novo)); } catch {}
  return novo;
}
