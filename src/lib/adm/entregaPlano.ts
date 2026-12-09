// Modo equipe (dez/2026) — "Colocar no app": o que cada plano pago dá e se já está no ar.
// Evita vender e esquecer de pôr a casa nos espaços. Cada item é Entregue (verde) ou Pendente (amarelo).
//   Todos os pagos ........ foto de capa ou logo, data de vencimento.
//   Intermediário+ ........ cupom valendo (faixa de ofertas).
//   Premium e Fundador .... frase do banner escrita (banner da categoria; Fundador também na Home).
//   Festas (Premium/Fund.) . festas do plano usadas no mês (informação, não pendência).
import { supabase } from '../supabase';

export type ItemEntrega = { chave: string; txt: string; ok: boolean; detalhe: string; ir?: string };
export type CasaPlano = {
  id: string; categoria: string | null; plano_comercial: string | null; plano_comercial_status: string | null;
  plano_vence_em?: string | null; foto_capa_url?: string | null; logo_url?: string | null; galeria_fotos?: string[] | null;
};
const ativo = (c: CasaPlano) => ['fundador', 'premium', 'intermediario'].includes(c.plano_comercial || '') && (c.plano_comercial_status ?? 'ativo') === 'ativo';

/** Lê de uma vez quem tem frase de banner e quem tem cupom valendo. */
export async function lerSinaisEntrega(ids: string[]): Promise<{ frase: Set<string>; cupom: Set<string>; festasMes: Record<string, number> }> {
  const vazio = { frase: new Set<string>(), cupom: new Set<string>(), festasMes: {} as Record<string, number> };
  if (!ids.length) return vazio;
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const agora = new Date().toISOString();
  const [dc, fc, cp, fe] = await Promise.all([
    supabase.from('destaque_chamada').select('local_id, chamada').in('local_id', ids),
    supabase.from('fundador_comunicacao').select('local_id, headline').in('local_id', ids),
    supabase.from('cupons').select('local_id, valido_ate').in('local_id', ids).eq('ativo', true),
    supabase.from('eventos').select('local_id').in('local_id', ids).contains('destaque_secoes', ['plano_festa']).gte('data_inicio', `${hoje.slice(0, 7)}-01T00:00:00-03:00`),
  ]);
  for (const r of ((dc.data as any[]) || [])) if ((r.chamada || '').trim()) vazio.frase.add(r.local_id);
  for (const r of ((fc.data as any[]) || [])) if ((r.headline || '').trim()) vazio.frase.add(r.local_id);
  for (const r of ((cp.data as any[]) || [])) if (!r.valido_ate || r.valido_ate >= agora) vazio.cupom.add(r.local_id);
  for (const r of ((fe.data as any[]) || [])) vazio.festasMes[r.local_id] = (vazio.festasMes[r.local_id] || 0) + 1;
  return vazio;
}

export function itensEntrega(c: CasaPlano, s: { frase: Set<string>; cupom: Set<string>; festasMes: Record<string, number> }): ItemEntrega[] {
  if (!ativo(c)) return [];
  const p = c.plano_comercial;
  const alto = p === 'premium' || p === 'fundador';
  const itens: ItemEntrega[] = [
    { chave: 'foto', txt: 'Foto ou logo', ok: !!(c.foto_capa_url || c.logo_url || c.galeria_fotos?.length), detalhe: 'Sem foto, o banner e a lista ficam sem imagem' },
    { chave: 'vence', txt: 'Data de vencimento', ok: !!c.plano_vence_em, detalhe: 'Para o Resumo avisar antes de vencer' },
    { chave: 'cupom', txt: 'Cupom valendo', ok: s.cupom.has(c.id), detalhe: `${p === 'intermediario' ? '1 a cada 14 dias' : '1 por semana'} · a casa cria em Divulgar › Novo cupom` },
  ];
  if (alto) itens.push({ chave: 'frase', txt: p === 'fundador' ? 'Frase do banner (Home e categoria)' : 'Frase do banner da categoria', ok: s.frase.has(c.id), detalhe: 'Sem frase, o banner mostra só “Conheça …” · a casa escreve em Divulgar › Mudar banner' });
  if (alto && c.categoria === 'eventos') {
    const n = s.festasMes[c.id] || 0;
    itens.push({ chave: 'festas', txt: `Festas do plano no mês: ${n} de 4`, ok: true, detalhe: n < 4 ? `Ainda pode destacar ${4 - n}` : 'Usou as 4 do mês', ir: '/adm/festa-destacar' });
  }
  return itens;
}
export const pendentes = (itens: ItemEntrega[]) => itens.filter((x) => !x.ok);
