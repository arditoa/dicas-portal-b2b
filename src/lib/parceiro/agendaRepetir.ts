// 12/12/2026 — "Sua semana" no Início do parceiro: mostra os próximos dias sem agenda e repete a semana passada com 1 toque.
// Regra: dia com agenda (só desta semana OU "toda semana") não é tocado; só entra o que está vazio. Nada é apagado.
// Não copia a foto/flyer da semana passada (seria o flyer errado); copia nome, hora, descrição, entrada, lista e público.
import { chaveData } from '../../components/parceiro/form/CampoData';
import { supabase } from '../supabase';
import { somarDias, traduzirErro } from './agenda';

export type DiaVazio = { chave: string; diaSemana: number; origem: LinhaAg | null };
type LinhaAg = {
  id: string; dia_semana: number; data: string | null; titulo: string; descricao: string | null; horario: string | null;
  link: string | null; ativo: boolean; publico?: string | null; entrada?: string | null; lista?: boolean | null;
};

const CAMPOS = 'id, dia_semana, data, titulo, descricao, horario, link, ativo';

/** Próximos `dias` dias (hoje incluso) sem agenda, cada um com o dia equivalente da semana passada (se existir). */
export async function diasSemAgenda(localId: string, dias = 7): Promise<DiaVazio[]> {
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const ini = chaveData(somarDias(hoje, -7));
  const fim = chaveData(somarDias(hoje, dias - 1));
  const consultar = (campos: string) => supabase.from('agenda_semanal').select(campos).eq('local_id', localId).eq('tipo', 'dia')
    .or(`data.is.null,and(data.gte.${ini},data.lte.${fim})`);
  let { data, error } = await consultar(`${CAMPOS}, publico, entrada, lista`);
  if (error) ({ data, error } = await consultar(CAMPOS));
  if (error) throw new Error(traduzirErro(error));
  const linhas = ((data || []) as unknown as LinhaAg[]).filter((l) => l.ativo);
  const vazios: DiaVazio[] = [];
  for (let i = 0; i < dias; i++) {
    const d = somarDias(hoje, i);
    const chave = chaveData(d);
    const dow = d.getDay();
    const tem = linhas.some((l) => (l.data === chave) || (!l.data && l.dia_semana === dow));
    if (tem) continue;
    const passada = chaveData(somarDias(d, -7));
    vazios.push({ chave, diaSemana: dow, origem: linhas.find((l) => l.data === passada) || null });
  }
  return vazios;
}

/** Repete a semana passada nos dias vazios que têm origem. Devolve quantos dias entraram. */
export async function repetirSemanaPassada(localId: string, vazios: DiaVazio[]): Promise<number> {
  const novos = vazios.filter((v) => v.origem).map((v) => ({
    local_id: localId, tipo: 'dia', dia_semana: v.diaSemana, data: v.chave,
    titulo: v.origem!.titulo, horario: v.origem!.horario, descricao: v.origem!.descricao, link: v.origem!.link,
    foto_url: null, ativo: true,
    publico: v.origem!.publico || null, entrada: v.origem!.entrada || null, lista: !!v.origem!.lista,
  }));
  if (!novos.length) return 0;
  let r = await supabase.from('agenda_semanal').insert(novos);
  if (r.error && /publico|entrada|lista/i.test(r.error.message)) {
    r = await supabase.from('agenda_semanal').insert(novos.map(({ publico, entrada, lista, ...x }) => x));
  }
  if (r.error) throw new Error(traduzirErro(r.error));
  return novos.length;
}
