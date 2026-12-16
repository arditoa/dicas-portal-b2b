// Copia o flyer de um evento do Shotgun/Sympla para o storage do app e devolve a URL + sugestões (título, data, hora) + link do ingresso.
// POST /api/fontes/importar  { local, post: "shotgun:123" | "sympla:456" }  com Authorization: Bearer <token no app>
import { admin, doUsuario, tokenDoPedido } from '../../../../lib/mercadoPago';
import { ehIdDeFonte, flyerDaFonte } from '../../../../lib/fontesIngresso';

export async function POST(req: Request) {
  const { local, post } = (await req.json().catch(() => ({}))) as { local?: string; post?: string };
  const jwt = tokenDoPedido(req);
  if (!local || !post || !ehIdDeFonte(post) || !jwt) return Response.json({ erro: 'Pedido inválido.' }, { status: 400 });
  const { data: pode } = await doUsuario(jwt).rpc('pode_instagram_da_casa', { p_local: local });
  if (!pode) return Response.json({ erro: 'Sem acesso a esta casa.' }, { status: 403 });
  const sb = admin();
  const f = await flyerDaFonte(sb, local, post);
  if ('erro' in f) return Response.json({ erro: f.erro }, { status: f.status });
  const { data: fila } = await sb.from('ig_posts_fila').select('titulo, data_evento, hora').eq('local_id', local).eq('post_id', post).maybeSingle();
  return Response.json({
    url: f.url, link: f.link,
    sugestoes: { titulo: fila?.titulo || null, descricao: f.legenda || null, data: fila?.data_evento || null, hora: fila?.hora || null },
  });
}
