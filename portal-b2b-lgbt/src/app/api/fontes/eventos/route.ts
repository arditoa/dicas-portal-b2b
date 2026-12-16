// Eventos das fontes de ingresso conectadas da casa (Shotgun/Sympla), já na fila. Mesmo formato dos posts do Instagram.
// GET /api/fontes/eventos?local=<id>  com Authorization: Bearer <token no app>
import { admin, doUsuario, tokenDoPedido } from '../../../../lib/mercadoPago';
import { sincronizarFontes } from '../../../../lib/fontesIngresso';

export const maxDuration = 60;

export async function GET(req: Request) {
  const local = new URL(req.url).searchParams.get('local') || '';
  const jwt = tokenDoPedido(req);
  if (!local || !jwt) return Response.json({ erro: 'Entre na sua conta.' }, { status: 401 });
  const { data: pode } = await doUsuario(jwt).rpc('pode_instagram_da_casa', { p_local: local });
  if (!pode) return Response.json({ erro: 'Sem acesso a esta casa.' }, { status: 403 });
  const r = await sincronizarFontes(admin(), local);
  const posts = r.posts.map(({ completa: _c, ...p }) => p);
  return Response.json({ posts, erros: r.erros });
}
