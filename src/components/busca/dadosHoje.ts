// dez/2026 (B9) — dados "de hoje" da busca, por cidade (mesma regra da página de categoria, B4):
//   • agenda dos bares de hoje (agenda_semanal): a programação com a data de hoje vale sobre a fixa do dia da semana;
//   • por casa: a agenda de hoje ("Hoje 21h · Samba no Vezpa"), o cupom que vale hoje ("-20% hoje" / "Cupom: …")
//     e o Nº do fundador (migração 166; sem ela, fica sem número).
// Tudo de leitura e tolerante a falha: o que não carregar só não aparece.
import { supabase } from '../../lib/supabase';

export type AgendaHoje = { id: string; local_id: string; titulo: string; descricao: string | null; horario: string | null; casa: string; bairro: string | null };
export type ExtraCasa = { cupom?: string; agenda?: string; numero?: number };

const pad = (n: number) => String(n).padStart(2, '0');
export const minutosDe = (h?: string | null) => {
  const m = /^(\d{1,2}):?(\d{2})?/.exec((h || '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2] || 0) : null;
};
export const horaH = (h?: string | null) => {
  const m = minutosDe(h);
  return m === null ? '' : `${Math.floor(m / 60) % 24}h${m % 60 ? pad(m % 60) : ''}`;
};

export async function carregarHojeDaCidade(cidade: string): Promise<{ agenda: AgendaHoje[]; extras: Record<string, ExtraCasa> }> {
  const agora = new Date();
  const dow = agora.getDay();
  const hoje = `${agora.getFullYear()}-${pad(agora.getMonth() + 1)}-${pad(agora.getDate())}`;
  const minAgora = agora.getHours() * 60 + agora.getMinutes();
  const extras: Record<string, ExtraCasa> = {};

  const [ag, cup, num] = await Promise.all([
    (supabase.from('agenda_semanal') as any)
      .select('id, local_id, dia_semana, data, tipo, horario, titulo, descricao, locais!inner(nome, bairro, bairro_exibicao, cidade, status)')
      .eq('ativo', true).eq('locais.cidade', cidade).eq('locais.status', 'aprovado').limit(600),
    (supabase.from('cupons') as any)
      .select('local_id, titulo, valido_de, valido_ate, dias_semana, hora_inicio, hora_fim, locais!inner(cidade)')
      .eq('ativo', true).eq('locais.cidade', cidade).limit(400),
    (supabase.from('locais') as any).select('id, fundador_numero').eq('cidade', cidade).not('fundador_numero', 'is', null),
  ]).catch(() => [{ error: true }, { error: true }, { error: true }] as any[]);

  // Agenda de hoje (cartaz "semana" fica de fora: não tem dia nem hora).
  const linhas = ((ag?.error ? [] : ag?.data) as any[]) || [];
  const doDia = linhas.filter((a) => a.tipo !== 'semana' && (a.data ? a.data === hoje : a.dia_semana === dow));
  const comData = new Set(doDia.filter((a) => !!a.data).map((a) => a.local_id));
  const agenda: AgendaHoje[] = doDia
    .filter((a) => !!a.data || !comData.has(a.local_id))
    .map((a) => ({
      id: a.id, local_id: a.local_id, titulo: a.titulo || 'Programação', descricao: a.descricao || null, horario: a.horario || null,
      casa: a.locais?.nome || '', bairro: a.locais?.bairro_exibicao || a.locais?.bairro || null,
    }))
    .sort((x, y) => (minutosDe(x.horario) ?? 9999) - (minutosDe(y.horario) ?? 9999));
  for (const a of agenda) {
    if (extras[a.local_id]?.agenda) continue;
    (extras[a.local_id] ||= {}).agenda = `Hoje${a.horario ? ` ${horaH(a.horario)}` : ''} · ${a.titulo}`;
  }

  // Cupom que vale hoje (dia da semana, validade e horário de fim que ainda não passou).
  for (const c of ((cup?.error ? [] : cup?.data) as any[]) || []) {
    if (extras[c.local_id]?.cupom) continue;
    if (c.valido_de && new Date(c.valido_de).getTime() > agora.getTime()) continue;
    if (c.valido_ate && new Date(c.valido_ate).getTime() < agora.getTime()) continue;
    const dias = c.dias_semana as number[] | null;
    if (dias && dias.length > 0 && dias.length < 7 && !dias.includes(dow)) continue;
    const ini = minutosDe(c.hora_inicio); const fim = minutosDe(c.hora_fim);
    if (fim !== null && !(ini !== null && fim < ini) && minAgora >= fim) continue;
    const pct = /(\d{1,3})\s*%/.exec(c.titulo || '');
    (extras[c.local_id] ||= {}).cupom = pct ? `-${pct[1]}% hoje` : `Cupom: ${c.titulo}`;
  }

  // Nº do fundador (166). Sem a coluna, a consulta falha e segue sem número.
  for (const n of ((num?.error ? [] : num?.data) as any[]) || []) if (n.fundador_numero) (extras[n.id] ||= {}).numero = n.fundador_numero;

  return { agenda, extras };
}
