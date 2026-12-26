// 26/12/2026 — "Compre seu ingresso": festas com venda aberta pelo Dicas (migration 200, função festas_com_ingresso).
// A mesma lista aparece no site dicaslgbt.com.br/compreseuingresso.
import { supabase } from './supabase';

export type FestaComIngresso = {
  id: string;
  titulo: string;
  data_inicio: string;
  foto_capa_url: string | null;
  onde: string | null;
  bairro: string | null;
  cidade: string | null;
  a_partir_centavos: number | null;
  abre_em: string | null;
};

const norm = (c?: string | null) => (c || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

// Festas da cidade escolhida primeiro; depois as das outras cidades. Dentro de cada grupo, por data.
export async function festasComIngresso(cidade?: string | null): Promise<FestaComIngresso[]> {
  const { data, error } = await supabase.rpc('festas_com_ingresso');
  if (error || !Array.isArray(data)) return [];
  const lista = data as FestaComIngresso[];
  const alvo = norm(cidade);
  if (!alvo) return lista;
  return [...lista.filter((f) => norm(f.cidade) === alvo), ...lista.filter((f) => norm(f.cidade) !== alvo)];
}

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const SP = 'America/Sao_Paulo';

export function quandoFesta(iso: string): string {
  const d = new Date(iso);
  const dia = new Intl.DateTimeFormat('pt-BR', { timeZone: SP, day: '2-digit', month: '2-digit' }).format(d);
  const hora = new Intl.DateTimeFormat('pt-BR', { timeZone: SP, hour: '2-digit', minute: '2-digit' }).format(d);
  const semana = new Intl.DateTimeFormat('en-US', { timeZone: SP, weekday: 'short' }).format(d);
  const idx = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(semana);
  return `${(DIAS[idx] || '').toUpperCase()} ${dia} · ${hora.replace(':00', 'h').replace(':', 'h')}`;
}

export const reaisCurto = (c: number) => (c % 100 === 0 ? `R$ ${c / 100}` : `R$ ${(c / 100).toFixed(2).replace('.', ',')}`);

// "A partir de R$ 30" · "Vendas abrem 05/01" · "Esgotado"
export function situacaoFesta(f: FestaComIngresso): { texto: string; aVenda: boolean } {
  if (f.a_partir_centavos != null) return { texto: f.a_partir_centavos === 0 ? 'Grátis com ingresso' : `A partir de ${reaisCurto(f.a_partir_centavos)}`, aVenda: true };
  if (f.abre_em) {
    const dia = new Intl.DateTimeFormat('pt-BR', { timeZone: SP, day: '2-digit', month: '2-digit' }).format(new Date(f.abre_em));
    return { texto: `Vendas abrem ${dia}`, aVenda: false };
  }
  return { texto: 'Esgotado', aVenda: false };
}
