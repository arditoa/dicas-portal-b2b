// 14/12/2026 — Fontes de ingresso (Shotgun e Sympla) além do Instagram. A casa cola o ID/chave UMA vez; o portal testa, guarda só no
// servidor (nunca volta para o app) e leva os eventos para a mesma fila do Instagram ("shotgun:<id>" / "sympla:<id>").
import { URL_PORTAL } from '../parceiroMenu';
import { supabase } from '../supabase';
import type { PostIg, Sugestoes } from './instagram';

export type Plataforma = 'shotgun' | 'sympla';
export type FonteStatus = { plataforma: Plataforma; organizador_id?: string | null; conectado_em?: string; sincronizado_em?: string | null; erro?: string | null };
export const NOME_PLATAFORMA: Record<Plataforma, string> = { shotgun: 'Shotgun', sympla: 'Sympla' };
export const ehEventoDeFonte = (id: string) => /^(shotgun|sympla):/.test(id);

async function token() {
  const { data } = await supabase.auth.getSession();
  const t = data.session?.access_token;
  if (!t) throw new Error('Entre na sua conta de novo.');
  return t;
}

export async function fontesDaCasa(localId: string): Promise<FonteStatus[]> {
  const { data, error } = await supabase.rpc('fontes_ingresso_status', { p_local: localId });
  return error || !Array.isArray(data) ? [] : (data as FonteStatus[]);
}
export async function conectarFonte(localId: string, plataforma: Plataforma, chave: string, organizadorId?: string): Promise<{ eventos: number; futuros: number }> {
  const r = await fetch(`${URL_PORTAL}/api/fontes/conectar`, {
    method: 'POST', headers: { 'content-type': 'application/json', Authorization: `Bearer ${await token()}` },
    body: JSON.stringify({ local: localId, plataforma, chave, organizador_id: organizadorId }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || 'Não deu para conectar agora.');
  return { eventos: j.eventos || 0, futuros: j.futuros || 0 };
}
export async function removerFonte(localId: string, plataforma: Plataforma) {
  const { error } = await supabase.rpc('fontes_ingresso_remover', { p_local: localId, p_plataforma: plataforma });
  if (error) throw new Error(error.message);
}
export async function eventosDasFontes(localId: string): Promise<{ posts: PostIg[]; erros: { plataforma: Plataforma; erro: string }[] }> {
  const r = await fetch(`${URL_PORTAL}/api/fontes/eventos?local=${localId}`, { headers: { Authorization: `Bearer ${await token()}` } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || 'Não deu para ler seus ingressos agora.');
  return { posts: j.posts || [], erros: j.erros || [] };
}
export async function importarDaFonte(localId: string, postId: string): Promise<{ url: string; link: string; sugestoes: Sugestoes }> {
  const r = await fetch(`${URL_PORTAL}/api/fontes/importar`, {
    method: 'POST', headers: { 'content-type': 'application/json', Authorization: `Bearer ${await token()}` },
    body: JSON.stringify({ local: localId, post: postId }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || 'Não deu para puxar o flyer.');
  return j;
}
/** Eventos com ingresso que ainda não passaram e ainda estão "novos" (ainda não subidos nem ignorados). */
export const candidatosDeFonte = (posts: PostIg[]) =>
  posts.filter((p) => (p.status || 'novo') === 'novo' && !p.passado)
    .sort((a, b) => String(a.sugestoes?.data || '9999').localeCompare(String(b.sugestoes?.data || '9999')));
