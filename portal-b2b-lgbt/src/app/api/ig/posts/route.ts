// Lista os últimos posts do Instagram da casa (para escolher o flyer). Só para quem pode cuidar das festas da casa.
// GET /api/ig/posts?local=<id>  com Authorization: Bearer <token da pessoa no app>
// 12/12/2026: a leitura e a gravação na fila moraram em lib/igFila.ts (o ADM e o cron usam as mesmas).
import { after } from 'next/server';
import { admin, doUsuario, tokenDoPedido } from '../../../../lib/mercadoPago';
import { tokenIgDaCasa } from '../../../../lib/instagram';
import { lerPostsDaConta, salvarNaFila, statusNaFila } from '../../../../lib/igFila';

export async function GET(req: Request) {
  const local = new URL(req.url).searchParams.get('local') || '';
  const jwt = tokenDoPedido(req);
  if (!local || !jwt) return Response.json({ erro: 'Entre na sua conta.' }, { status: 401 });
  const { data: pode } = await doUsuario(jwt).rpc('pode_instagram_da_casa', { p_local: local });
  if (!pode) return Response.json({ erro: 'Sem acesso a esta casa.' }, { status: 403 });
  const sb = admin();
  const conta = await tokenIgDaCasa(sb, local);
  if (!conta) return Response.json({ erro: 'Instagram não conectado ou vencido. Conecte de novo em Meu espaço.', conectar: true }, { status: 409 });
  const r = await lerPostsDaConta(conta);
  if (!r.ok) {
    await sb.from('ig_contas').update({ sincronizado_em: new Date().toISOString(), sincronizado_erro: r.erro.slice(0, 300) }).eq('local_id', local).then(() => null, () => null);
    return Response.json({ erro: r.erro, conectar: r.conectar }, { status: 502 });
  }
  const { status, semTabela } = await statusNaFila(sb, local, r.posts);
  // 17/12/2026: responde já e grava a fila depois (gravar antes fazia a grade demorar de 8 a 13 segundos).
  after(async () => {
    if (!semTabela) await salvarNaFila(sb, local, r.posts, status);
    await sb.from('ig_contas').update({ sincronizado_em: new Date().toISOString(), sincronizado_erro: null }).eq('local_id', local).then(() => null, () => null);
  });
  const posts = r.posts.map(({ completa: _c, ...p }) => ({
    ...p, status: status.get(p.id)?.status || 'novo', destino: status.get(p.id)?.destino || null, por: status.get(p.id)?.por || null,
  }));
  return Response.json({ username: conta.username, posts });
}
