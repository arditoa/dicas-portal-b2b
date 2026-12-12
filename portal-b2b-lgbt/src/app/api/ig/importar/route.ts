// Puxa a imagem de um post do Instagram da casa para o storage do app (fotos-eventos/instagram/<local>/<post>.jpg)
// e devolve a URL pública + sugestões tiradas da legenda (título, data e hora).
// POST /api/ig/importar  { local, post }  com Authorization: Bearer <token da pessoa no app>
import { admin, doUsuario, tokenDoPedido } from '../../../../lib/mercadoPago';
import { sugestoesDaLegenda, tokenIgDaCasa } from '../../../../lib/instagram';
import { puxarFlyer } from '../../../../lib/igFila';

export async function POST(req: Request) {
  const { local, post } = (await req.json().catch(() => ({}))) as { local?: string; post?: string };
  const jwt = tokenDoPedido(req);
  if (!local || !post || !/^\d+$/.test(post) || !jwt) return Response.json({ erro: 'Pedido inválido.' }, { status: 400 });
  const { data: pode } = await doUsuario(jwt).rpc('pode_instagram_da_casa', { p_local: local });
  if (!pode) return Response.json({ erro: 'Sem acesso a esta casa.' }, { status: 403 });
  const sb = admin();
  const conta = await tokenIgDaCasa(sb, local);
  if (!conta) return Response.json({ erro: 'Instagram não conectado ou vencido.', conectar: true }, { status: 409 });
  const f = await puxarFlyer(sb, conta, local, post);
  if ('erro' in f) return Response.json({ erro: f.erro }, { status: f.status });
  return Response.json({ url: f.url, sugestoes: sugestoesDaLegenda(f.legenda) });
}
