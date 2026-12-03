// 03/12/2026 — "Nome na lista" das noites da AGENDA do bar, pelo app (migração 174).
// O pedido é um "Eu vou" com na_lista = true; a casa vê a lista em Modo parceiro › Porta.
import { supabase } from './supabase';

export const semMigracao174 = (e: { message?: string } | null) => !!e && /pedir_lista_agenda|lista_agenda_da_casa|function .* does not exist|schema cache/i.test(e.message || '');

export async function pedirListaAgenda(agendaId: string, data: string, acompanhantes = 0): Promise<'ok' | 'sem_migracao'> {
  const { error } = await supabase.rpc('pedir_lista_agenda', { p_agenda: agendaId, p_data: data, p_acompanhantes: acompanhantes });
  if (error) {
    if (semMigracao174(error)) return 'sem_migracao';
    throw new Error(error.message);
  }
  return 'ok';
}

export async function sairListaAgenda(agendaId: string, data: string): Promise<void> {
  const { error } = await supabase.rpc('sair_lista_agenda', { p_agenda: agendaId, p_data: data });
  if (error) throw new Error(error.message);
}

export type NomeNaLista = { presenca_id: string; nome: string; acompanhantes: number; chegou_em: string | null; atracao: string | null };

export async function listaDaNoite(localId: string, data?: string): Promise<NomeNaLista[] | null> {
  const { data: r, error } = await supabase.rpc('lista_agenda_da_casa', { p_local: localId, ...(data ? { p_data: data } : {}) });
  if (error) return null; // sem a 174 ou sem permissão
  return (r as NomeNaLista[]) || [];
}

export async function marcarChegada(presencaId: string, chegou: boolean): Promise<void> {
  const { error } = await supabase.rpc('marcar_chegada_lista_agenda', { p_presenca: presencaId, p_chegou: chegou });
  if (error) throw new Error(error.message);
}

/** Quais noites (agenda_id + data) a pessoa logada já está na lista. */
export async function minhasListas(agendaIds: string[]): Promise<Set<string>> {
  const out = new Set<string>();
  if (!agendaIds.length) return out;
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return out;
  const { data, error } = await (supabase.from('presencas') as any).select('agenda_id, data, na_lista').eq('user_id', u.user.id).in('agenda_id', agendaIds);
  if (error) return out;
  for (const p of (data as any[]) || []) if (p.na_lista) out.add(`${p.agenda_id}:${p.data}`);
  return out;
}
