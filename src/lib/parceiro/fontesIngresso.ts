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
type RespEventos = { posts: PostIg[]; erros: { plataforma: Plataforma; erro: string }[] };
const eventosEmCurso = new Map<string, Promise<RespEventos>>();
/** Eventos do Shotgun/Sympla da casa. Os cartões do Início pedem juntos: uma busca só. Casa sem fonte: lista vazia. */
export function eventosDasFontesDaCasa(localId: string): Promise<RespEventos> {
  const ja = eventosEmCurso.get(localId);
  if (ja) return ja;
  const p = fontesDaCasa(localId)
    .then((f) => (f.length ? eventosDasFontes(localId) : { posts: [], erros: [] }))
    .finally(() => setTimeout(() => eventosEmCurso.delete(localId), 30000));
  eventosEmCurso.set(localId, p);
  return p;
}

// ---------- 17/12/2026: o mesmo evento no Instagram, no Shotgun e na Sympla ----------
const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const VAZIAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'com', 'a', 'o', 'no', 'na', 'em', 'festa', 'edicao', 'the']);
const palavras = (s?: string | null) => new Set(semAcento(s || '').split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !VAZIAS.has(w)));
const minutos = (h?: string | null) => { const m = (h || '').match(/^(\d{1,2}):(\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
/** Mesmo evento? Mesma casa e mesma data, e nome parecido ou horário até 3h de diferença (ou sem horário de um dos lados). */
export function mesmoEvento(a: PostIg, b: PostIg): boolean {
  const da = a.sugestoes?.data, db = b.sugestoes?.data;
  if (!da || da !== db) return false;
  const pa = palavras(a.sugestoes?.titulo), pb = palavras(b.sugestoes?.titulo);
  const comum = [...pa].filter((w) => pb.has(w)).length;
  if (comum > 0 && comum >= Math.min(pa.size, pb.size) / 2) return true;
  const ha = minutos(a.sugestoes?.hora), hb = minutos(b.sugestoes?.hora);
  return ha === null || hb === null || Math.abs(ha - hb) <= 180;
}
export const ONDE: (id: string) => string = (id) => (id.startsWith('sympla:') ? 'Sympla' : id.startsWith('shotgun:') ? 'Shotgun' : 'Instagram');

export async function eventosDasFontes(localId: string): Promise<RespEventos> {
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
/** Eventos com ingresso que ainda não passaram e ainda estão "novos" (ainda não subidos nem ignorados).
 *  17/12/2026: o mesmo evento no Shotgun e na Sympla vira um cartão só (fica o primeiro; o outro sobe junto). */
export const candidatosDeFonte = (posts: PostIg[]) => {
  const jaNoApp = posts.filter((p) => p.status === 'subido');
  const fila = posts.filter((p) => (p.status || 'novo') === 'novo' && !p.passado && !jaNoApp.some((x) => mesmoEvento(x, p)))
    .sort((a, b) => String(a.sugestoes?.data || '9999').localeCompare(String(b.sugestoes?.data || '9999')));
  return fila.filter((p, i) => !fila.slice(0, i).some((x) => mesmoEvento(x, p)));
};
