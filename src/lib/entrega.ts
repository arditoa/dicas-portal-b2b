// Dez/2026 — Recibo de entrega: quanto cada casa paga apareceu, comparado com a parte justa dela (migração 181).
// Parte justa = em cada dia, as exibições do espaço divididas pelas casas que estavam nele naquele dia.
// Usado no Modo equipe (Recibo de entrega, ficha da casa, Resumo) e no Modo parceiro (No ar agora).
import { CATEGORIAS } from './categorias';
import { supabase } from './supabase';

export type LinhaEntrega = {
  local_id: string; nome?: string; cidade?: string | null; categoria?: string | null; plano?: string | null; plano_status?: string | null;
  secao: string; exibicoes: number; cliques: number; justo: number; dias: number; compensando_ate?: string | null;
};
export type Sinal = 'verde' | 'amarelo' | 'vermelho' | 'acima' | 'poucos';

// Abaixo disto a comparação ainda não diz nada (poucos dias ou pouca gente vendo).
const MINIMO_JUSTO = 15;

export function sinalDe(l: Pick<LinhaEntrega, 'exibicoes' | 'justo'>): Sinal {
  const justo = Number(l.justo) || 0;
  if (justo < MINIMO_JUSTO) return 'poucos';
  const p = l.exibicoes / justo;
  if (p >= 1.2) return 'acima';
  if (p >= 0.8) return 'verde';
  if (p >= 0.5) return 'amarelo';
  return 'vermelho';
}
export const pctJusto = (l: Pick<LinhaEntrega, 'exibicoes' | 'justo'>) => (Number(l.justo) > 0 ? Math.round((100 * l.exibicoes) / Number(l.justo)) : null);

export const COR_SINAL: Record<Sinal, string> = { verde: '#34D399', acima: '#60A5FA', amarelo: '#F2C94C', vermelho: '#FF6B6B', poucos: '#626274' };
export const TXT_SINAL: Record<Sinal, string> = {
  verde: 'Dentro do combinado', acima: 'Acima do combinado', amarelo: 'Abaixo do combinado', vermelho: 'Bem abaixo do combinado', poucos: 'Ainda com poucos dados',
};
// Mesmas faixas, nas cores do Modo parceiro (tema claro).
export const COR_SINAL_CLARO: Record<Sinal, string> = { verde: '#248A3D', acima: '#0A84FF', amarelo: '#A86A00', vermelho: '#D70015', poucos: '#6E6E73' };

const nomePagina = (slug: string): string => {
  if (slug === 'destaques') return 'Destaques';
  if (slug === 'festas') return 'Festas';
  if (slug === 'trip') return 'Dicas Trip';
  if (slug.startsWith('destino-')) return slug.slice(8).split('-').map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
  if (slug.includes('--')) { const [c, s] = slug.split('--'); return `${nomePagina(c)} › ${s.replace(/-/g, ' ')}`; }
  return (CATEGORIAS as any)[slug]?.label || slug;
};

/** "Banner da Home", "Banner em Bares & Vida Noturna", "Cupom em Festas", "Patrocínio Master em Festas"… */
export function nomeEspaco(secao: string): string {
  if (secao === 'home:destaques') return 'Banner da Home';
  const [tipo, ...resto] = secao.split(':');
  const pagina = nomePagina(resto.join(':'));
  if (tipo === 'destaques') return `Banner em ${pagina}`;
  if (tipo === 'oferta') return `Cupom em ${pagina}`;
  if (tipo === 'patrocinio') return `Patrocínio Master em ${pagina}`;
  if (tipo === 'home') return `Home · ${pagina}`;
  return secao;
}
// Patrocínio Master é fixo (1 por página): não há com quem dividir, então não entra na conta de justiça.
export const espacoDividido = (secao: string) => !secao.startsWith('patrocinio:');

export async function buscarEntregaEquipe(dias: number): Promise<{ linhas: LinhaEntrega[]; erro: string }> {
  const { data, error } = await supabase.rpc('admin_entrega_vitrine', { p_dias: dias });
  if (error) return { linhas: [], erro: error.message.includes('admin_entrega_vitrine') ? 'Rode a migração 181 no Supabase para ver o recibo.' : error.message };
  return { linhas: ((data as any[]) || []).map((r) => ({ ...r, justo: Number(r.justo) || 0 })), erro: '' };
}

export async function buscarMinhaEntrega(localId: string, dias: number): Promise<{ linhas: LinhaEntrega[]; erro: string }> {
  const { data, error } = await supabase.rpc('minha_entrega_vitrine', { p_local: localId, p_dias: dias });
  if (error) return { linhas: [], erro: error.message };
  return { linhas: ((data as any[]) || []).map((r) => ({ ...r, local_id: localId, justo: Number(r.justo) || 0 })), erro: '' };
}

/** Pior sinal da casa entre os espaços divididos (para listas e para o Resumo). */
export function piorSinal(linhas: LinhaEntrega[]): Sinal {
  const ordem: Sinal[] = ['vermelho', 'amarelo', 'verde', 'acima', 'poucos'];
  const sinais = linhas.filter((l) => espacoDividido(l.secao)).map(sinalDe);
  for (const s of ordem) if (sinais.includes(s)) return s;
  return 'poucos';
}

/** Compensar: cartão extra no carrossel até a data (migração 181). */
export async function compensar(localId: string, secao: string, dias: number, motivo: string): Promise<string | null> {
  const ate = new Date(Date.now() + dias * 864e5).toISOString();
  const { error } = await supabase.from('vitrine_compensacao').insert({ local_id: localId, secao, ate, motivo });
  return error ? error.message : null;
}
export async function pararCompensacao(localId: string): Promise<string | null> {
  const { error } = await supabase.from('vitrine_compensacao').update({ ate: new Date().toISOString() }).eq('local_id', localId).gt('ate', new Date().toISOString());
  return error ? error.message : null;
}

/** Texto curto para mandar à casa no WhatsApp. */
export function textoRecibo(nome: string, linhas: LinhaEntrega[], dias: number): string {
  const l = linhas.filter((x) => x.exibicoes > 0).sort((a, b) => b.exibicoes - a.exibicoes);
  const total = l.reduce((s, x) => s + x.exibicoes, 0);
  const toques = l.reduce((s, x) => s + x.cliques, 0);
  return [
    `Oi! Aqui é a equipe Dicas LGBT+. Seu resumo dos últimos ${dias} dias no app:`,
    '',
    ...l.map((x) => `• ${nomeEspaco(x.secao)}: ${x.exibicoes} vezes na tela, ${x.cliques} toques`),
    '',
    `Total: ${total} vezes na tela e ${toques} toques na ${nome}.`,
    'Quer trocar a frase do banner ou subir um cupom novo para aproveitar mais? É só responder aqui.',
  ].join('\n');
}
