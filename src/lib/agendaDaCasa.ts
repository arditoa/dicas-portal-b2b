// 18/12/2026 — Dados das abas do perfil do local (Agenda / Festas / Shows), com as MESMAS fontes do "Esta semana aqui"
// (components/OQueRolaAqui): agenda da semana do bar (public.agenda_semanal) + festas aprovadas da casa (public.eventos).
// Regra igual à de lá: o mesmo rolê como dia da agenda E como festa (até 3h de diferença) vira um item só (a festa, com a arte da agenda).
import { supabase } from './supabase';

export type ItemAgenda = {
  chave: string;
  tipo: 'festa' | 'agenda';
  /** id da festa (tipo festa) ou da linha da agenda (tipo agenda) */
  id: string;
  titulo: string;
  foto: string | null;
  data: string; // AAAA-MM-DD
  hora: string | null; // HH:MM
  hoje: boolean;
  ordem: number;
  lista?: boolean;
  link?: string | null;
  ingresso?: string | null;
};

const pad = (n: number) => String(n).padStart(2, '0');
const chave = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const DIAS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];

/** "HOJE · 19h" ou "SEX 19/12". */
export function rotuloDoItem(i: ItemAgenda): string {
  const hora = i.hora ? `${Number(i.hora.slice(0, 2))}h${i.hora.slice(3, 5) !== '00' ? i.hora.slice(3, 5) : ''}` : '';
  if (i.hoje) return hora ? `HOJE · ${hora}` : 'HOJE';
  const [a, m, d] = i.data.split('-').map(Number);
  const dt = new Date(a, m - 1, d);
  return `${DIAS[dt.getDay()]} ${pad(d)}/${pad(m)}`;
}

/** Próximos 7 dias: festas da casa + agenda do bar. Hoje primeiro, depois por data e hora. */
export async function semanaDaCasa(localId: string): Promise<ItemAgenda[]> {
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const dias = Array.from({ length: 7 }, (_, i) => new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + i));
  const fim = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 7);
  const [ag, ev] = await Promise.all([
    (supabase.from('agenda_semanal') as any).select('id, dia_semana, data, tipo, horario, titulo, foto_url, lista, link')
      .eq('local_id', localId).eq('ativo', true),
    (supabase.from('eventos') as any).select('id, titulo, data_inicio, foto_capa_url, capa_url, link_ingresso')
      .eq('local_id', localId).eq('status', 'aprovado')
      .gte('data_inicio', hoje.toISOString()).lt('data_inicio', fim.toISOString()).order('data_inicio'),
  ]);
  const kHoje = chave(hoje);
  const out: (ItemAgenda & { min: number | null })[] = [];
  ((ev.data as any[]) || []).forEach((e) => {
    const d = new Date(e.data_inicio);
    const k = chave(d);
    out.push({
      chave: `e-${e.id}`, tipo: 'festa', id: e.id, titulo: e.titulo, foto: e.foto_capa_url || e.capa_url || null, data: k,
      hora: `${pad(d.getHours())}:${pad(d.getMinutes())}`, hoje: k === kHoje, ordem: d.getTime(), ingresso: e.link_ingresso || null,
      min: d.getHours() * 60 + d.getMinutes(),
    });
  });
  const agenda = ((ag.data as any[]) || []).filter((a) => a.tipo !== 'semana');
  dias.forEach((d) => {
    const k = chave(d);
    const datados = agenda.filter((a) => a.data === k);
    const doDia = datados.length ? datados : agenda.filter((a) => !a.data && a.dia_semana === d.getDay());
    doDia.forEach((a) => {
      const m = String(a.horario || '').match(/^(\d{1,2}):(\d{2})/);
      const min = m ? Number(m[1]) * 60 + Number(m[2]) : null;
      const festa = out.find((x) => x.tipo === 'festa' && x.data === k && (min === null || x.min == null || Math.abs(x.min - min) <= 180));
      if (festa) { if (a.foto_url) festa.foto = a.foto_url; return; }
      out.push({
        chave: `a-${a.id}-${k}`, tipo: 'agenda', id: a.id,
        titulo: a.titulo && a.titulo !== 'Programação do dia' ? a.titulo : 'Agenda do bar',
        foto: a.foto_url || null, data: k, hora: m ? `${pad(Number(m[1]))}:${m[2]}` : null, hoje: k === kHoje,
        ordem: d.getTime() + (min ?? 0) * 60000 + 1, lista: !!a.lista, link: a.link || null, min,
      });
    });
  });
  return out.sort((a, b) => a.ordem - b.ordem).map(({ min: _m, ...x }) => x);
}

/** Próximas festas/shows da casa (aba Festas ou Shows), até 30. */
export async function proximasFestas(localId: string): Promise<ItemAgenda[]> {
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const { data } = await (supabase.from('eventos') as any).select('id, titulo, data_inicio, foto_capa_url, capa_url, link_ingresso')
    .eq('local_id', localId).eq('status', 'aprovado').gte('data_inicio', hoje.toISOString()).order('data_inicio').limit(30);
  const kHoje = chave(hoje);
  return ((data as any[]) || []).map((e) => {
    const d = new Date(e.data_inicio);
    return {
      chave: `e-${e.id}`, tipo: 'festa' as const, id: e.id, titulo: e.titulo, foto: e.foto_capa_url || e.capa_url || null, data: chave(d),
      hora: `${pad(d.getHours())}:${pad(d.getMinutes())}`, hoje: chave(d) === kHoje, ordem: d.getTime(), ingresso: e.link_ingresso || null,
    };
  });
}
