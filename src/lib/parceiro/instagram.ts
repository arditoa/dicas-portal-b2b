// Migração 138 — Instagram da casa: conectar (login oficial do Instagram, pelo portal) e puxar o flyer de um post.
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { URL_PORTAL } from '../parceiroMenu';
import { supabase } from '../supabase';

export type StatusIg = { conectado: boolean; username?: string | null; desde?: string; expira_em?: string | null; vencido?: boolean; equipe_pode_subir?: boolean };

/** 12/12/2026 — "10/02/2027" a partir do vencimento da conexão (vazio se a migração 187 ainda não rodou). */
export function validadeIg(st?: StatusIg | null): string {
  if (!st?.expira_em) return '';
  const d = new Date(st.expira_em);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** Status do Instagram que se atualiza sozinho: ao focar a tela E ao voltar do navegador (conectar abre o Safari/Chrome). */
export function useStatusInstagram(localId?: string | null) {
  const [st, setSt] = useState<StatusIg | null | undefined>(undefined);
  const ler = useCallback(async () => { if (localId) setSt(await statusInstagram(localId)); }, [localId]);
  useFocusEffect(useCallback(() => { void ler(); }, [ler]));
  useEffect(() => {
    const sub = AppState.addEventListener('change', (e) => { if (e === 'active') void ler(); });
    return () => sub.remove();
  }, [ler]);
  return { st, ler };
}
/** Um dia lido da legenda de uma agenda da semana. */
export type DiaSemanaIg = {
  data: string; dia: number; titulo: string; hora: string | null; entrada: 'gratis' | 'pago' | null; entradaTxt: string | null; texto: string; passado: boolean;
};
export type PostIg = {
  id: string; tipo: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM'; imagem: string; legenda: string; link: string; quando: string;
  // 12/12/2026 — fila (migração 188): nota de "cara de festa", data/hora lidas da legenda e o que já aconteceu com o post.
  nota?: number; parece_festa?: boolean; passado?: boolean;
  sugestoes?: { titulo: string | null; data: string | null; hora: string | null };
  status?: 'novo' | 'subido' | 'ignorado'; destino?: 'agenda' | 'festa' | 'semana' | null; por?: 'casa' | 'equipe' | null;
  /** Post de "agenda da semana" (3+ dias na legenda), já lido em um bloco por dia. */
  semana?: { dias: DiaSemanaIg[]; segunda: string } | null;
  /** Fotos do carrossel, na ordem do post . Na agenda da semana, o flyer de cada dia. */
  fotos?: { id: string; imagem: string }[];
  /** Foto do carrossel que a casa escolheu como flyer (só no app; sem ela, vale a capa). */
  fotoEscolhida?: string;
};
export type Sugestoes = { titulo: string | null; descricao: string | null; data: string | null; hora: string | null };

export async function statusInstagram(localId: string): Promise<StatusIg | null> {
  const { data, error } = await supabase.rpc('ig_status_da_casa', { p_local: localId });
  return error ? null : ((data as StatusIg) || null);
}
export async function conectarInstagram(localId: string) {
  const { data, error } = await supabase.rpc('ig_iniciar_conexao', { p_local: localId });
  if (error || !data) throw new Error(error?.message?.includes('ig_iniciar_conexao') ? 'Esta função ainda não está ligada.' : error?.message || 'Não deu agora.');
  await Linking.openURL(`${URL_PORTAL}/api/ig/conectar?estado=${data}`);
}
export async function desconectarInstagram(localId: string) {
  await supabase.rpc('ig_desconectar', { p_local: localId });
}

async function token() {
  const { data } = await supabase.auth.getSession();
  const t = data.session?.access_token;
  if (!t) throw new Error('Entre na sua conta de novo.');
  return t;
}
type RespostaPosts = { username: string | null; posts: PostIg[] };
const emCurso = new Map<string, Promise<RespostaPosts>>();
const ultimos = new Map<string, RespostaPosts>();
/** Últimos posts já lidos nesta abertura do app: a grade mostra na hora e atualiza por trás. */
export const ultimosPosts = (localId: string) => ultimos.get(localId) || null;
/** Lê os posts. Duas telas pedindo ao mesmo tempo usam a mesma busca. */
export function postsDoInstagram(localId: string): Promise<RespostaPosts> {
  const ja = emCurso.get(localId);
  if (ja) return ja;
  const p = buscarPosts(localId).then((r) => { ultimos.set(localId, r); return r; }).finally(() => { emCurso.delete(localId); });
  emCurso.set(localId, p);
  return p;
}
async function buscarPosts(localId: string): Promise<RespostaPosts> {
  const t = await token();
  const corte = new AbortController();
  const relogio = setTimeout(() => corte.abort(), 20000);
  let r: Response;
  try { r = await fetch(`${URL_PORTAL}/api/ig/posts?local=${localId}`, { headers: { Authorization: `Bearer ${t}` }, signal: corte.signal }); }
  catch { throw new Error('O Instagram demorou para responder. Confira a internet e tente de novo.'); }
  finally { clearTimeout(relogio); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e: any = new Error(j.erro || 'Não deu para abrir o Instagram.'); e.conectar = !!j.conectar; throw e; }
  return j;
}
/** Qual foto do carrossel é de cada dia, na ordem da legenda: com capa, o 1º dia é a 2ª foto; sem capa, é a 1ª.
 *  Se faltam fotos, não adivinha: fica a capa e a casa escolhe. */
export function fotoDeCadaDia(dias: number, fotos: { id: string }[]): (string | null)[] {
  const pula = fotos.length > dias ? 1 : 0;
  return Array.from({ length: dias }, (_, i) => (fotos.length >= dias ? fotos[i + pula].id : null));
}
const DIA3 = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
/** Todas as fotos do post, para mostrar grandes. Na agenda da semana cada uma leva o dia ("QUA 16") e a capa, "Semana". */
export function fotosDoPost(p: PostIg): { id: string; imagem: string; rotulo?: string | null }[] {
  const fs = p.fotos || [];
  if (!fs.length) return [{ id: p.id, imagem: p.imagem }];
  const dias = p.semana?.dias || [];
  const ids = fotoDeCadaDia(dias.length, fs);
  return fs.map((f, i) => {
    const d = dias[ids.indexOf(f.id)];
    const rotulo = d ? `${DIA3[d.dia]} ${Number(d.data.slice(8))}` : i === 0 && dias.length > 0 && fs.length > dias.length ? 'Semana' : null;
    return { ...f, rotulo };
  });
}
/** O dia da agenda da semana a que esta foto pertence (nulo se for a capa ou não der para saber). */
export function diaDaFoto(p: PostIg, fotoId?: string | null): DiaSemanaIg | null {
  const dias = p.semana?.dias || [];
  if (!fotoId || !dias.length) return null;
  return dias[fotoDeCadaDia(dias.length, p.fotos || []).indexOf(fotoId)] || null;
}
export async function importarDoInstagram(localId: string, postId: string, fotos: string[] = []): Promise<{ url: string; sugestoes: Sugestoes; fotos?: Record<string, string> }> {
  const r = await fetch(`${URL_PORTAL}/api/ig/importar`, {
    method: 'POST', headers: { 'content-type': 'application/json', Authorization: `Bearer ${await token()}` },
    body: JSON.stringify({ local: localId, post: postId, fotos }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || 'Não deu para puxar o flyer.');
  return j;
}

// ---------- Fila de posts (migração 188) ----------
/** Posts que provavelmente são festa: novos, com "cara de festa", que ainda não passaram. Melhor nota primeiro; empate = o mais próximo. */
export function candidatosDeFesta(posts: PostIg[]): PostIg[] {
  return posts
    .filter((p) => (p.status || 'novo') === 'novo' && p.parece_festa && !p.passado && !p.semana)
    .sort((a, b) => (b.nota || 0) - (a.nota || 0) || String(a.sugestoes?.data || '9999').localeCompare(String(b.sugestoes?.data || '9999')));
}
/** Posts de agenda da semana ainda novos e com pelo menos um dia de hoje em diante. */
export function candidatosDeSemana(posts: PostIg[]): PostIg[] {
  return posts.filter((p) => (p.status || 'novo') === 'novo' && !!p.semana && p.semana.dias.some((d) => !d.passado));
}
export async function marcarPostIg(localId: string, postId: string, status: 'novo' | 'subido' | 'ignorado', destino?: 'agenda' | 'festa' | 'semana' | null, refId?: string | null) {
  // Sem a migração 188 não há memória: segue sem erro (o post só volta a aparecer como novo).
  await supabase.rpc('ig_fila_marcar', { p_local: localId, p_post: postId, p_status: status, p_destino: destino ?? null, p_ref: refId ?? null, p_por: 'casa' });
}
export async function mudarChaveEquipeIg(localId: string, valor: boolean) {
  const { error } = await supabase.rpc('ig_equipe_chave', { p_local: localId, p_valor: valor });
  if (error) throw new Error(error.message);
}

export type DadosAgendaIg = { data: string; titulo: string; horario: string | null; descricao: string | null; foto_url: string; link: string | null; entrada?: 'gratis' | 'pago' | null;
  /** 17/12/2026: público da noite (opcional; vazio = o do cadastro do bar). */ publico?: string | null };
/** Sobe o post na Agenda do bar (agenda_semanal, só nesta data) e devolve o id (para destacar). */
export async function subirComoAgenda(localId: string, d: DadosAgendaIg): Promise<string> {
  const [a, m, dia] = d.data.split('-').map(Number);
  const diaSemana = new Date(a, m - 1, dia).getDay();
  const campos: Record<string, unknown> = {
    titulo: d.titulo.trim() || 'Programação do dia', horario: d.horario || null, descricao: d.descricao || null,
    foto_url: d.foto_url, link: d.link || null, ativo: true,
  };
  if (d.entrada) campos.entrada = d.entrada;
  if (d.publico) campos.publico = d.publico;
  // Sem a migração da entrada (155) a coluna não existe: refaz sem ela.
  const semEntrada = (x: Record<string, unknown>) => { const { entrada, publico, ...resto } = x; return resto; };
  const erroEntrada = (e: { message?: string } | null) => !!e && /entrada|publico/i.test(e.message || '');
  // Já existe agenda só deste dia? Atualiza em vez de duplicar.
  const { data: ja } = await supabase.from('agenda_semanal').select('id').eq('local_id', localId).eq('tipo', 'dia').eq('data', d.data).limit(1);
  if (ja && ja[0]) {
    const id = (ja[0] as { id: string }).id;
    let r = await supabase.from('agenda_semanal').update(campos).eq('id', id);
    if (erroEntrada(r.error)) r = await supabase.from('agenda_semanal').update(semEntrada(campos)).eq('id', id);
    if (r.error) throw new Error(r.error.message);
    return id;
  }
  const novo = { local_id: localId, tipo: 'dia', dia_semana: diaSemana, data: d.data, ...campos };
  let r = await supabase.from('agenda_semanal').insert(novo).select('id').single();
  if (erroEntrada(r.error)) r = await supabase.from('agenda_semanal').insert(semEntrada(novo)).select('id').single();
  if (r.error || !r.data) throw new Error(r.error?.message || 'Não deu para subir na agenda.');
  return (r.data as { id: string }).id;
}

// ---------- Equipe Dicas (migração 189) ----------
export type AvisoEquipe = { post_id: string; titulo: string | null; destino: 'agenda' | 'festa' | 'semana' | null; data: string | null; imagem: string | null; ref_id: string | null; quando: string };
/** O que a equipe Dicas subiu pela casa e a casa ainda não viu. Sem a migração 189: lista vazia. */
export async function avisosDaEquipe(localId: string): Promise<AvisoEquipe[]> {
  const { data, error } = await supabase.rpc('ig_avisos_da_equipe', { p_local: localId });
  return error || !Array.isArray(data) ? [] : (data as AvisoEquipe[]);
}
export async function avisosDaEquipeVistos(localId: string) {
  await supabase.rpc('ig_avisos_da_equipe_vistos', { p_local: localId });
}

/** Sobe a agenda da semana: o cartaz (capa do post, na semana da primeira data) + um item por dia marcado. Devolve quantos dias subiram. */
export async function subirSemana(localId: string, d: {
  segunda: string; foto_url: string; link: string | null; comCartaz: boolean; publico?: string | null;
  dias: { data: string; titulo: string; hora: string | null; entrada: 'gratis' | 'pago' | null; texto: string; foto_url?: string | null }[];
}): Promise<{ dias: number; cartaz: boolean }> {
  let cartaz = false;
  if (d.comCartaz) {
    const { data: ja } = await supabase.from('agenda_semanal').select('id').eq('local_id', localId).eq('tipo', 'semana').eq('data', d.segunda).limit(1);
    const payload = { local_id: localId, tipo: 'semana', data: d.segunda, dia_semana: 1, titulo: 'Programação da semana', descricao: null, foto_url: d.foto_url, link: d.link || null, horario: null, ativo: true };
    const r = ja && ja[0] ? await supabase.from('agenda_semanal').update(payload).eq('id', (ja[0] as { id: string }).id) : await supabase.from('agenda_semanal').insert(payload);
    if (r.error) throw new Error(r.error.message);
    cartaz = true;
  }
  let n = 0;
  for (const x of d.dias) {
    await subirComoAgenda(localId, { data: x.data, titulo: x.titulo, horario: x.hora, descricao: x.texto || null, foto_url: x.foto_url || d.foto_url, link: d.link, entrada: x.entrada, publico: d.publico });
    n += 1;
  }
  return { dias: n, cartaz };
}
