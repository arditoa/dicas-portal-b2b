// 18/12/2026 — Vídeo dentro do app (expo-video), só a partir da versão das lojas que tem o player.
// O runtime das atualizações pelo ar é o mesmo nas versões antigas e na nova: por isso o player é carregado
// só se o módulo nativo existir. Na versão antiga, o vídeo abre fora do app (navegador/Instagram) e o botão
// "Gravar vídeo" fica escondido (gravar pede o microfone, que só a versão nova declara).
import { requireOptionalNativeModule } from 'expo-modules-core';

export const temVideoNativo = !!requireOptionalNativeModule('ExpoVideo');

let cache: any = undefined;
/** O módulo expo-video, ou null na versão antiga do app. */
export function moduloVideo(): any | null {
  if (cache !== undefined) return cache;
  cache = null;
  if (!temVideoNativo) return null;
  try { cache = require('expo-video'); } catch { cache = null; }
  return cache;
}

/** Vídeo que nós guardamos (arquivo), e não link do Instagram/YouTube. */
export const ehArquivoDeVideo = (url: string | null | undefined) =>
  !!url && (/\/videos-locais\//.test(url) || /\.(mp4|mov|m4v|webm)(\?|$)/i.test(url));
