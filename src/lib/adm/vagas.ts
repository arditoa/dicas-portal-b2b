// Modo equipe (dez/2026) — Mapa de vagas: quem está em cada espaço vendido, quantas vagas sobram e quem está reservado.
// Regras (doc "onde cada plano aparece"):
//   • Fundador ........ 12 por cidade (banner do topo da Home e categoria Destaques).
//   • Premium ......... 12 por categoria em cada cidade (banner rotativo no topo da categoria).
//   • Intermediário ... 24 por categoria em cada cidade (faixa de cupons).
//   • Patrocínio Master 1 por página de categoria (vale para o app todo).
//   • Festas em destaque: até 24 avulsas no ar ao mesmo tempo; cada marca Premium/Fundador tem 4 por mês.
// Os números podem ser trocados no banco: app_config 'vagas_capacidade' = {"fundador":12,"premium":12,"intermediario":24}.
import { supabase } from '../supabase';

export type PlanoVaga = 'fundador' | 'premium' | 'intermediario';
export const CAPACIDADE_PADRAO: Record<PlanoVaga, number> = { fundador: 12, premium: 12, intermediario: 24 };
export const FESTAS_AVULSAS_MAX = 24;
export const FESTAS_DO_PLANO_MES = 4;
export const HORAS_RESERVA = 48;

export type CasaVaga = {
  id: string; nome: string; cidade: string | null; bairro: string | null; categoria: string | null; status: string;
  plano_comercial: string | null; plano_comercial_status: string | null; plano_vence_em: string | null; logo_url?: string | null; foto_capa_url?: string | null;
};
export type Reserva = {
  id: string; cidade: string; categoria: string; plano: PlanoVaga | 'master'; status: 'reservada' | 'espera' | 'fechada' | 'cancelada';
  local_id: string | null; contato: string | null; telefone: string | null; nota: string | null; expira_em: string | null; criado_em: string;
};
export type GrupoVagas = {
  plano: PlanoVaga; categoria: string; capacidade: number;
  ocupadas: CasaVaga[]; aguardando: CasaVaga[]; reservas: Reserva[]; espera: Reserva[];
  livres: number; lotada: boolean;
};

export const chaveCidade = (c: string | null | undefined) => (c || '').trim().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const NOME_PLANO_VAGA: Record<string, string> = { fundador: 'Fundador', premium: 'Premium', intermediario: 'Intermediário', master: 'Patrocínio Master' };

export async function lerCapacidade(): Promise<Record<PlanoVaga, number>> {
  try {
    const { data } = await supabase.from('app_config').select('valor').eq('chave', 'vagas_capacidade').maybeSingle();
    const v = data ? JSON.parse(String((data as any).valor)) : null;
    return { ...CAPACIDADE_PADRAO, ...(v && typeof v === 'object' ? v : {}) };
  } catch {
    return CAPACIDADE_PADRAO;
  }
}

const reservaValida = (r: Reserva) => r.status === 'reservada' && (!r.expira_em || new Date(r.expira_em).getTime() > Date.now());

/** Monta os grupos de uma cidade: Fundador (cidade toda) e, por categoria, Premium e Intermediário. */
export function montarVagas(casas: CasaVaga[], reservas: Reserva[], cidade: string, cap: Record<PlanoVaga, number>, categorias: string[]): { fundador: GrupoVagas; porCategoria: { categoria: string; premium: GrupoVagas; intermediario: GrupoVagas }[] } {
  const k = chaveCidade(cidade);
  const daCidade = casas.filter((c) => c.status === 'aprovado' && chaveCidade(c.cidade) === k);
  const resCid = reservas.filter((r) => chaveCidade(r.cidade) === k);
  const grupo = (plano: PlanoVaga, categoria: string): GrupoVagas => {
    const naCat = (c: CasaVaga) => plano === 'fundador' || c.categoria === categoria;
    const ocupadas = daCidade.filter((c) => c.plano_comercial === plano && (c.plano_comercial_status ?? 'ativo') === 'ativo' && naCat(c));
    const aguardando = daCidade.filter((c) => c.plano_comercial === plano && c.plano_comercial_status === 'aguardando_pagamento' && naCat(c));
    const catR = plano === 'fundador' ? '__app' : categoria;
    const rs = resCid.filter((r) => r.plano === plano && r.categoria === catR);
    const reservasAtivas = rs.filter(reservaValida);
    const espera = rs.filter((r) => r.status === 'espera');
    const usadas = ocupadas.length + aguardando.length + reservasAtivas.length;
    return { plano, categoria, capacidade: cap[plano], ocupadas, aguardando, reservas: reservasAtivas, espera, livres: Math.max(0, cap[plano] - usadas), lotada: usadas >= cap[plano] };
  };
  return {
    fundador: grupo('fundador', '__app'),
    porCategoria: categorias.map((c) => ({ categoria: c, premium: grupo('premium', c), intermediario: grupo('intermediario', c) })),
  };
}

/** Fundadores na mesma cidade, categoria e bairro (regra: no máximo 1 por bairro em cada categoria). */
export function conflitosFundador(casas: CasaVaga[]): { chave: string; casas: CasaVaga[] }[] {
  const m = new Map<string, CasaVaga[]>();
  for (const c of casas) {
    if (c.status !== 'aprovado' || c.plano_comercial !== 'fundador' || (c.plano_comercial_status ?? 'ativo') === 'cancelado' || !c.bairro) continue;
    const ch = `${chaveCidade(c.cidade)}|${c.categoria}|${chaveCidade(c.bairro)}`;
    m.set(ch, [...(m.get(ch) || []), c]);
  }
  return Array.from(m.entries()).filter(([, l]) => l.length > 1).map(([chave, l]) => ({ chave, casas: l }));
}

/** Para avisar ao ativar o Fundador: já existe outro na mesma categoria e bairro? */
export async function outroFundadorNoBairro(c: { id: string; cidade: string | null; bairro: string | null; categoria: string | null }): Promise<string | null> {
  if (!c.bairro || !c.categoria) return null;
  const { data } = await supabase.from('locais').select('id, nome, cidade, bairro').eq('plano_comercial', 'fundador').eq('categoria', c.categoria as any).eq('status', 'aprovado').neq('id', c.id).limit(200);
  const igual = ((data as any[]) || []).find((x) => chaveCidade(x.cidade) === chaveCidade(c.cidade) && chaveCidade(x.bairro) === chaveCidade(c.bairro));
  return igual ? igual.nome : null;
}

export async function reservarVaga(r: { cidade: string; categoria: string; plano: PlanoVaga | 'master'; contato: string; telefone: string; nota?: string; espera?: boolean }): Promise<string | null> {
  const { error } = await supabase.from('vaga_reserva').insert({
    cidade: r.cidade, categoria: r.categoria, plano: r.plano, contato: r.contato || null, telefone: r.telefone || null, nota: r.nota || null,
    status: r.espera ? 'espera' : 'reservada', expira_em: r.espera ? null : new Date(Date.now() + HORAS_RESERVA * 3600e3).toISOString(),
  });
  return error ? (error.message.includes('vaga_reserva') ? 'Rode a migração 181 no Supabase para reservar vagas.' : error.message) : null;
}
export async function mudarReserva(id: string, status: Reserva['status'], extra?: Partial<Reserva>): Promise<string | null> {
  const { error } = await supabase.from('vaga_reserva').update({ status, ...extra, atualizado_em: new Date().toISOString() }).eq('id', id);
  return error ? error.message : null;
}
export const horasRestantes = (r: Reserva) => (r.expira_em ? Math.max(0, Math.round((new Date(r.expira_em).getTime() - Date.now()) / 3600e3)) : null);
