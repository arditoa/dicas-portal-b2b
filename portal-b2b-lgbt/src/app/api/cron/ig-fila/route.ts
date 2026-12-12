// 12/12/2026 — Sincronização diária do Instagram das casas (cron da Vercel, ver vercel.json).
// Lê os posts de cada casa conectada e grava na fila, para a fila do ADM existir mesmo se a casa não abrir o app.
// A Vercel manda "Authorization: Bearer <CRON_SECRET>" sozinha. Crie CRON_SECRET em Vercel › Settings ›
// Environment Variables (qualquer texto longo e aleatório; você cola lá, nunca no chat).
import { admin } from '../../../../lib/mercadoPago';
import { sincronizarCasa } from '../../../../lib/igFila';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || req.headers.get('authorization') !== `Bearer ${segredo}`) return Response.json({ erro: 'Não autorizado.' }, { status: 401 });
  const sb = admin();
  const { data: contas, error } = await sb.from('ig_contas').select('local_id, expira_em');
  if (error) return Response.json({ erro: error.message }, { status: 500 });
  const vivas = (contas || []).filter((c) => !c.expira_em || new Date(c.expira_em as string).getTime() > Date.now()).map((c) => c.local_id as string);
  const inicio = Date.now();
  let ok = 0, falhas = 0, novos = 0, pulou = 0;
  // 4 casas por vez; para antes de 4 min e 30 s (o resto fica para amanhã, as mais antigas primeiro).
  for (let i = 0; i < vivas.length; i += 4) {
    if (Date.now() - inicio > 270_000) { pulou = vivas.length - i; break; }
    const lote = await Promise.all(vivas.slice(i, i + 4).map((l) => sincronizarCasa(sb, l).catch((e) => ({ ok: false, erro: (e as Error).message, novos: 0 }))));
    for (const r of lote) { if (r.ok) { ok++; novos += r.novos || 0; } else falhas++; }
  }
  return Response.json({ casas: vivas.length, ok, falhas, novos, pulou });
}
