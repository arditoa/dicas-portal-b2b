// 17/12/2026 — Reserva por DIA (página da casa e Eventos › Nos bares).
// O botão "Reservar" só aparece quando dá para reservar de verdade: casa com plano pago (o RLS de reserva_config já filtra),
// reservas ligadas (app ou WhatsApp), dia da semana aceito pela casa e dia de hoje em diante.
// Também traz as reservas da pessoa, para o cartão do dia mostrar "Reservado ✓" ou "Aguardando".
import { supabase } from './supabase';

export type CfgReserva = { modo: 'app' | 'whatsapp'; whatsapp: string | null; dias: number[] };
export type StatusReserva = 'aguardando' | 'confirmada';

const pad = (n: number) => String(n).padStart(2, '0');
export const chaveDia = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Configuração de reserva de várias casas (só as que recebem reserva). */
export async function configsDeReserva(localIds: string[]): Promise<Record<string, CfgReserva>> {
  const ids = Array.from(new Set(localIds.filter(Boolean)));
  if (!ids.length) return {};
  const { data, error } = await (supabase.from('reserva_config') as any).select('local_id, modo, whatsapp, dias_semana').in('local_id', ids.slice(0, 300));
  if (error || !data) return {};
  const out: Record<string, CfgReserva> = {};
  for (const c of data as { local_id: string; modo: string; whatsapp: string | null; dias_semana: number[] | null }[]) {
    if (c.modo === 'app' || (c.modo === 'whatsapp' && !!c.whatsapp)) out[c.local_id] = { modo: c.modo as CfgReserva['modo'], whatsapp: c.whatsapp, dias: c.dias_semana || [] };
  }
  return out;
}

/** Reservas ativas da pessoa nessas casas, de hoje em diante: chave "local:AAAA-MM-DD". */
export async function minhasReservas(userId: string | null | undefined, localIds: string[]): Promise<Record<string, StatusReserva>> {
  const ids = Array.from(new Set(localIds.filter(Boolean)));
  if (!userId || !ids.length) return {};
  const { data, error } = await (supabase.from('reservas') as any).select('local_id, data, status').eq('user_id', userId)
    .in('local_id', ids.slice(0, 300)).gte('data', chaveDia(new Date())).in('status', ['aguardando', 'confirmada']);
  if (error || !data) return {};
  const out: Record<string, StatusReserva> = {};
  for (const r of data as { local_id: string; data: string; status: StatusReserva }[]) out[`${r.local_id}:${r.data}`] = r.status;
  return out;
}

/** A casa recebe reserva neste dia? (dia aceito e de hoje em diante) */
export function podeReservarNoDia(cfg: CfgReserva | null | undefined, data: string | null | undefined): boolean {
  if (!cfg || !data || !/^\d{4}-\d{2}-\d{2}$/.test(data) || data < chaveDia(new Date())) return false;
  const [a, m, d] = data.split('-').map(Number);
  return !cfg.dias.length || cfg.dias.includes(new Date(a, m - 1, d).getDay());
}
