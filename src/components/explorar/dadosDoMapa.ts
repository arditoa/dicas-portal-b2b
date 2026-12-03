// dez/2026 (B10) — dados extras do mapa (aba Explorar), em lote para as casas que aparecem:
//   cupom que vale hoje · agenda de hoje do bar · Nº do Membro Fundador (166) · casas com festa hoje
//   · casas com o selo Lugar seguro (locais_com_selo, 136) · casa de cada cupom (para o "Prove grátis").
// Mesma regra de "cupom de hoje" e "agenda de hoje" da página de categoria (src/app/category/[id].tsx).
// Toda consulta tolera falha (migração faltando = o dado só não aparece).
import { supabase } from '../../lib/supabase';

export type ExtraCasa = { cupom?: string; agenda?: string; numero?: number };
export type DadosMapa = {
  extras: Record<string, ExtraCasa>;
  festaHoje: Set<string>;
  comSelo: Set<string>;
  localDoCupom: Record<string, string>;
};

const pad = (n: number) => String(n).padStart(2, '0');
const min = (h?: string | null) => {
  const m = /^(\d{1,2}):?(\d{2})?/.exec((h || '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2] || 0) : null;
};
const horaH = (h?: string | null) => {
  const m = min(h);
  return m === null ? '' : `${Math.floor(m / 60) % 24}h${m % 60 ? pad(m % 60) : ''}`;
};

export async function carregarDadosMapa(ids: string[]): Promise<DadosMapa> {
  const out: DadosMapa = { extras: {}, festaHoje: new Set(), comSelo: new Set(), localDoCupom: {} };
  if (!ids.length) return out;
  const agora = new Date();
  const dow = agora.getDay();
  const hoje = `${agora.getFullYear()}-${pad(agora.getMonth() + 1)}-${pad(agora.getDate())}`;
  const minAgora = agora.getHours() * 60 + agora.getMinutes();
  // Festa de hoje: começa de 12h atrás até as 6h de amanhã.
  const ate = new Date(agora);
  if (agora.getHours() >= 6) ate.setDate(ate.getDate() + 1);
  ate.setHours(6, 0, 0, 0);

  // .in() com muitos ids estoura o tamanho do endereço: lotes de 150.
  const lotes: string[][] = [];
  for (let k = 0; k < ids.length; k += 150) lotes.push(ids.slice(k, k + 150));

  const selo = supabase.rpc('locais_com_selo').then(({ data, error }) => {
    if (error || !data) return;
    for (const x of data as any[]) out.comSelo.add(typeof x === 'string' ? x : x?.locais_com_selo ?? x?.local_id);
  }, () => {});

  await Promise.all([selo, ...lotes.map(async (lote) => {
    const [cup, ag, num, ev] = await Promise.all([
      (supabase.from('cupons') as any).select('id, local_id, titulo, valido_de, valido_ate, dias_semana, hora_inicio, hora_fim').eq('ativo', true).in('local_id', lote),
      (supabase.from('agenda_semanal') as any).select('local_id, dia_semana, data, tipo, horario, titulo').eq('ativo', true).in('local_id', lote),
      (supabase.from('locais') as any).select('id, fundador_numero').in('id', lote), // sem a 166: falha e segue sem Nº
      (supabase.from('eventos') as any).select('local_id').eq('status', 'aprovado').in('local_id', lote)
        .gte('data_inicio', new Date(agora.getTime() - 12 * 3600e3).toISOString()).lte('data_inicio', ate.toISOString()),
    ]);
    for (const c of ((cup.error ? [] : cup.data) as any[]) || []) {
      out.localDoCupom[c.id] = c.local_id;
      if (out.extras[c.local_id]?.cupom) continue;
      if (c.valido_de && new Date(c.valido_de).getTime() > agora.getTime()) continue;
      if (c.valido_ate && new Date(c.valido_ate).getTime() < agora.getTime()) continue;
      const dias = c.dias_semana as number[] | null;
      if (dias && dias.length > 0 && dias.length < 7 && !dias.includes(dow)) continue;
      const ini = min(c.hora_inicio);
      const fim = min(c.hora_fim);
      if (fim !== null && !(ini !== null && fim < ini) && minAgora >= fim) continue;
      const pct = /(\d{1,3})\s*%/.exec(c.titulo || '');
      (out.extras[c.local_id] ||= {}).cupom = pct ? `-${pct[1]}% hoje` : `Cupom: ${c.titulo}`;
    }
    // Agenda de hoje: a programação com data de hoje vale sobre a fixa do dia da semana.
    const porCasa = new Map<string, any[]>();
    for (const a of ((ag.error ? [] : ag.data) as any[]) || []) {
      if (a.tipo === 'semana') continue;
      if (a.data ? a.data !== hoje : a.dia_semana !== dow) continue;
      if (!porCasa.has(a.local_id)) porCasa.set(a.local_id, []);
      porCasa.get(a.local_id)!.push(a);
    }
    porCasa.forEach((lista, localId) => {
      const datados = lista.filter((a) => !!a.data);
      const a = (datados.length ? datados : lista).sort((x, y) => (min(x.horario) ?? 9999) - (min(y.horario) ?? 9999))[0];
      (out.extras[localId] ||= {}).agenda = `Hoje${a.horario ? ` ${horaH(a.horario)}` : ''} · ${a.titulo || 'Programação'}`;
    });
    for (const n of ((num.error ? [] : num.data) as any[]) || []) if (n.fundador_numero) (out.extras[n.id] ||= {}).numero = n.fundador_numero;
    for (const e of ((ev.error ? [] : ev.data) as any[]) || []) if (e.local_id) out.festaHoje.add(e.local_id);
  })]);
  return out;
}
