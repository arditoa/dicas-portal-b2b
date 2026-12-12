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
export type PostIg = {
  id: string; tipo: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM'; imagem: string; legenda: string; link: string; quando: string;
  // 12/12/2026 — fila (migração 188): nota de "cara de festa", data/hora lidas da legenda e o que já aconteceu com o post.
  nota?: number; parece_festa?: boolean; passado?: boolean;
  sugestoes?: { titulo: string | null; data: string | null; hora: string | null };
  status?: 'novo' | 'subido' | 'ignorado'; destino?: 'agenda' | 'festa' | null; por?: 'casa' | 'equipe' | null;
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
export async function postsDoInstagram(localId: string): Promise<{ username: string | null; posts: PostIg[] }> {
  const r = await fetch(`${URL_PORTAL}/api/ig/posts?local=${localId}`, { headers: { Authorization: `Bearer ${await token()}` } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e: any = new Error(j.erro || 'Não deu para abrir o Instagram.'); e.conectar = !!j.conectar; throw e; }
  return j;
}
export async function importarDoInstagram(localId: string, postId: string): Promise<{ url: string; sugestoes: Sugestoes }> {
  const r = await fetch(`${URL_PORTAL}/api/ig/importar`, {
    method: 'POST', headers: { 'content-type': 'application/json', Authorization: `Bearer ${await token()}` },
    body: JSON.stringify({ local: localId, post: postId }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || 'Não deu para puxar o flyer.');
  return j;
}

// ---------- Fila de posts (migração 188) ----------
/** Posts que provavelmente são festa: novos, com "cara de festa", que ainda não passaram. Melhor nota primeiro; empate = o mais próximo. */
export function candidatosDeFesta(posts: PostIg[]): PostIg[] {
  return posts
    .filter((p) => (p.status || 'novo') === 'novo' && p.parece_festa && !p.passado)
    .sort((a, b) => (b.nota || 0) - (a.nota || 0) || String(a.sugestoes?.data || '9999').localeCompare(String(b.sugestoes?.data || '9999')));
}
export async function marcarPostIg(localId: string, postId: string, status: 'novo' | 'subido' | 'ignorado', destino?: 'agenda' | 'festa' | null, refId?: string | null) {
  // Sem a migração 188 não há memória: segue sem erro (o post só volta a aparecer como novo).
  await supabase.rpc('ig_fila_marcar', { p_local: localId, p_post: postId, p_status: status, p_destino: destino ?? null, p_ref: refId ?? null, p_por: 'casa' });
}
export async function mudarChaveEquipeIg(localId: string, valor: boolean) {
  const { error } = await supabase.rpc('ig_equipe_chave', { p_local: localId, p_valor: valor });
  if (error) throw new Error(error.message);
}

export type DadosAgendaIg = { data: string; titulo: string; horario: string | null; descricao: string | null; foto_url: string; link: string | null };
/** Sobe o post na Agenda do bar (agenda_semanal, só nesta data) e devolve o id (para destacar). */
export async function subirComoAgenda(localId: string, d: DadosAgendaIg): Promise<string> {
  const [a, m, dia] = d.data.split('-').map(Number);
  const diaSemana = new Date(a, m - 1, dia).getDay();
  const campos = {
    titulo: d.titulo.trim() || 'Programação do dia', horario: d.horario || null, descricao: d.descricao || null,
    foto_url: d.foto_url, link: d.link || null, ativo: true,
  };
  // Já existe agenda só deste dia? Atualiza em vez de duplicar.
  const { data: ja } = await supabase.from('agenda_semanal').select('id').eq('local_id', localId).eq('tipo', 'dia').eq('data', d.data).limit(1);
  if (ja && ja[0]) {
    const { error: eu } = await supabase.from('agenda_semanal').update(campos).eq('id', (ja[0] as { id: string }).id);
    if (eu) throw new Error(eu.message);
    return (ja[0] as { id: string }).id;
  }
  const { data, error } = await supabase.from('agenda_semanal').insert({ local_id: localId, tipo: 'dia', dia_semana: diaSemana, data: d.data, ...campos }).select('id').single();
  if (error || !data) throw new Error(error?.message || 'Não deu para subir na agenda.');
  return (data as { id: string }).id;
}

// ---------- Equipe Dicas (migração 189) ----------
export type AvisoEquipe = { post_id: string; titulo: string | null; destino: 'agenda' | 'festa' | null; data: string | null; imagem: string | null; ref_id: string | null; quando: string };
/** O que a equipe Dicas subiu pela casa e a casa ainda não viu. Sem a migração 189: lista vazia. */
export async function avisosDaEquipe(localId: string): Promise<AvisoEquipe[]> {
  const { data, error } = await supabase.rpc('ig_avisos_da_equipe', { p_local: localId });
  return error || !Array.isArray(data) ? [] : (data as AvisoEquipe[]);
}
export async function avisosDaEquipeVistos(localId: string) {
  await supabase.rpc('ig_avisos_da_equipe_vistos', { p_local: localId });
}
