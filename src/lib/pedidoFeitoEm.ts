// 05/12/2026 — quando a pessoa fez o pedido (reserva). Mostra para quem reservou e para a casa:
// "hoje às 11:47", "ontem às 21:10" ou "qui, 03/12 às 09:00" (horário de Brasília, como o banco).
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const pad = (n: number) => String(n).padStart(2, '0');
const dataBR = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

export function pedidoFeitoEm(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const partes = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
  const hoje = new Date();
  const ontem = new Date(hoje.getTime() - 86400000);
  const k = dataBR(d);
  if (k === dataBR(hoje)) return `hoje às ${partes}`;
  if (k === dataBR(ontem)) return `ontem às ${partes}`;
  const [y, m, dd] = k.split('-').map(Number);
  const dia = new Date(y, m - 1, dd);
  return `${DIAS[dia.getDay()]}, ${pad(dd)}/${pad(m)} às ${partes}`;
}
