// Modo equipe (dez/2026): vencimento do plano pago (locais.plano_vence_em, migração 180).
export const PLANOS_PAGOS = ['fundador', 'premium', 'intermediario'];
export type CasaVence = { plano_comercial: string | null; plano_comercial_status: string | null; plano_vence_em?: string | null; status?: string };
export const pagaAtivo = (c: CasaVence) => PLANOS_PAGOS.includes(c.plano_comercial || '') && (c.plano_comercial_status ?? 'ativo') === 'ativo';
export const diasParaVencer = (c: CasaVence) => (c.plano_vence_em ? Math.ceil((new Date(c.plano_vence_em).getTime() - Date.now()) / 864e5) : null);
/** 'vencido' | 'vencendo' (até 7 dias) | 'semdata' | 'ok' | null (não é plano pago ativo). */
export function situacaoVencimento(c: CasaVence): 'vencido' | 'vencendo' | 'semdata' | 'ok' | null {
  if (!pagaAtivo(c)) return null;
  const d = diasParaVencer(c);
  if (d === null) return 'semdata';
  if (d < 0) return 'vencido';
  if (d <= 7) return 'vencendo';
  return 'ok';
}
export const dataCurta = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
export function textoVencimento(c: CasaVence): string {
  const d = diasParaVencer(c);
  if (d === null || !c.plano_vence_em) return 'Sem data de vencimento';
  if (d < 0) return `Venceu em ${dataCurta(c.plano_vence_em)} (há ${-d} dia${d === -1 ? '' : 's'})`;
  if (d === 0) return 'Vence hoje';
  return `Vence em ${dataCurta(c.plano_vence_em)} (em ${d} dia${d === 1 ? '' : 's'})`;
}
