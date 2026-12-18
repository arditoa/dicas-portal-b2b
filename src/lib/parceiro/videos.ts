// 18/12/2026 — Envio do vídeo de apresentação da casa (bucket videos-locais, migração 197). Até 60 s e 50 MB.
import { supabase } from '../supabase';

export const LIMITE_VIDEO_MB = 50;
export const LIMITE_VIDEO_S = 60;

const EXT: Record<string, string> = { 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm', 'video/x-m4v': 'm4v' };

export async function enviarVideo(localId: string, uri: string, tipo?: string | null, duracaoMs?: number | null): Promise<string> {
  if (duracaoMs && duracaoMs > (LIMITE_VIDEO_S + 1) * 1000) throw new Error(`O vídeo tem mais de ${LIMITE_VIDEO_S} segundos. Corte no celular e tente de novo.`);
  const contentType = tipo && EXT[tipo] ? tipo : 'video/mp4';
  let buf: ArrayBuffer;
  try {
    buf = await (await fetch(uri)).arrayBuffer();
  } catch {
    throw new Error('Não deu para ler o vídeo. Tente outro.');
  }
  if (buf.byteLength > LIMITE_VIDEO_MB * 1024 * 1024) throw new Error(`O vídeo passou de ${LIMITE_VIDEO_MB} MB. Grave mais curto ou em qualidade menor.`);
  const caminho = `${localId}/video-${Date.now()}.${EXT[contentType]}`;
  const { error } = await supabase.storage.from('videos-locais').upload(caminho, buf, { contentType, cacheControl: '3600', upsert: false });
  if (error) {
    const m = error.message.toLowerCase();
    if (m.includes('bucket') && m.includes('not found')) throw new Error('O envio de vídeo ainda não foi ligado. Fale com a equipe Dicas.');
    if (m.includes('row-level') || m.includes('policy') || m.includes('unauthorized')) throw new Error('Só o dono da casa pode enviar o vídeo.');
    if (m.includes('size') || m.includes('too large')) throw new Error(`O vídeo passou de ${LIMITE_VIDEO_MB} MB.`);
    throw new Error('Não deu para enviar o vídeo agora. Confira a internet e tente de novo.');
  }
  return supabase.storage.from('videos-locais').getPublicUrl(caminho).data.publicUrl;
}
