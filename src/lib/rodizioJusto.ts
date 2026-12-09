// Dez/2026 — Rodízio que se compensa sozinho (migração 181).
// O rodízio por horário continua igual (cada casa tem as mesmas horas no ar, como diz o contrato). Por cima dele:
//   1) dentro dos cartões da hora, quem apareceu MENOS nos últimos 7 dias vai primeiro (o 1º cartão é o mais visto);
//   2) a casa em compensação (ligada pela equipe no Recibo de entrega) ganha um cartão A MAIS, na frente —
//      ninguém perde a vez.
// O app só recebe a ordem e quem está em compensação, nunca as contagens. Sem a migração, nada muda.
import { useEffect, useState } from 'react';
import { supabase } from './supabase';

export type OrdemJusta = { pos: Record<string, number>; compensar: Set<string> };
const VAZIA: OrdemJusta = { pos: {}, compensar: new Set() };
const cache = new Map<string, { em: number; v: OrdemJusta }>();
const VALIDADE_MS = 10 * 60 * 1000;
const MAX_EXTRAS = 2;

export async function lerOrdemJusta(secao: string): Promise<OrdemJusta> {
  const c = cache.get(secao);
  if (c && Date.now() - c.em < VALIDADE_MS) return c.v;
  try {
    const { data, error } = await supabase.rpc('vitrine_ordem_justa', { p_secao: secao });
    if (error || !data) return VAZIA;
    const v: OrdemJusta = { pos: {}, compensar: new Set() };
    for (const r of data as { local_id: string; posicao: number; compensar: boolean }[]) {
      v.pos[r.local_id] = r.posicao;
      if (r.compensar) v.compensar.add(r.local_id);
    }
    cache.set(secao, { em: Date.now(), v });
    return v;
  } catch {
    return VAZIA;
  }
}

export function useOrdemJusta(secao: string | null): OrdemJusta {
  const [v, setV] = useState<OrdemJusta>(VAZIA);
  useEffect(() => {
    let vivo = true;
    if (!secao) { setV(VAZIA); return; }
    void lerOrdemJusta(secao).then((x) => { if (vivo) setV(x); });
    return () => { vivo = false; };
  }, [secao]);
  return v;
}

/** Ordena os cartões da hora (quem apareceu menos primeiro) e põe na frente, a mais, quem está em compensação. */
export function aplicarOrdemJusta<T>(janela: T[], pool: T[], id: (x: T) => string, ordem: OrdemJusta): T[] {
  if (!janela.length && !ordem.compensar.size) return janela;
  const naJanela = new Set(janela.map(id));
  const extras = pool.filter((x) => ordem.compensar.has(id(x)) && !naJanela.has(id(x))).slice(0, MAX_EXTRAS);
  const comp = (x: T) => (ordem.compensar.has(id(x)) ? 0 : 1);
  // Quem nunca apareceu (sem posição) conta como o que menos apareceu.
  const ord = janela.slice().sort((a, b) => comp(a) - comp(b) || (ordem.pos[id(a)] ?? 0) - (ordem.pos[id(b)] ?? 0));
  return [...extras, ...ord];
}
