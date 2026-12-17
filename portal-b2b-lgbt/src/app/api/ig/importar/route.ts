// Puxa a imagem de um post do Instagram da casa para o storage do app (fotos-eventos/instagram/<local>/<post>.jpg)
// e devolve a URL pública + sugestões tiradas da legenda (título, data e hora).
// POST /api/ig/importar  { local, post, fotos? }  (fotos = ids das fotos do carrossel; volta { fotos: { id: url } })
//  com Authorization: Bearer <token da pessoa no app>
import { admin, doUsuario, tokenDoPedido } from '../../../../lib/mercadoPago';
import { sugestoesDaLegenda, tokenIgDaCasa } from '../../../../lib/instagram';
import { puxarFlyer, puxarFotosDoCarrossel } from '../../../../lib/igFila';

export const maxDuration = 60;

export async function POST(req: Request) {
  const { local, post, fotos } = (await req.json().catch(() => ({}))) as { local?: string; post?: string; fotos?: unknown };
  const jwt = tokenDoPedido(req);
  if (!local || !post || !/^\d+$/.test(post) || !jwt) return Response.json({ erro: 'Pedido inválido.' }, { status: 400 });
  const { data: pode } = await doUsuario(jwt).rpc('pode_instagram_da_casa', { p_local: local });
  if (!pode) return Response.json({ erro: 'Sem acesso a esta casa.' }, { status: 403 });
  const sb = admin();
  const conta = await tokenIgDaCasa(sb, local);
  if (!conta) return Response.json({ erro: 'Instagram não conectado ou vencido.', conectar: true }, { status: 409 });
  const f = await puxarFlyer(sb, conta, local, post);
  if ('erro' in f) return Response.json({ erro: f.erro }, { status: f.status });
  const ids = Array.isArray(fotos) ? Array.from(new Set(fotos.filter((x): x is string => typeof x === 'string' && /^\d+$/.test(x)))).slice(0, 20) : [];
  const prontas = ids.length ? await puxarFotosDoCarrossel(sb, conta, local, post, ids) : {};
  return Response.json({ url: f.url, sugestoes: sugestoesDaLegenda(f.legenda), fotos: prontas });
}
