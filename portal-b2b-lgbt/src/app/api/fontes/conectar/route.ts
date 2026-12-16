// Conecta uma fonte de ingresso (Shotgun ou Sympla) à casa. Testa a chave na hora e só guarda se a plataforma aceitar.
// POST /api/fontes/conectar  { local, plataforma: 'shotgun'|'sympla', organizador_id?, chave }  com Authorization: Bearer <token no app>
// A chave é guardada só no servidor (tabela fontes_ingresso, sem acesso pelo app) e nunca volta na resposta.
import { admin, doUsuario, tokenDoPedido } from '../../../../lib/mercadoPago';
import { lerFonte, Plataforma } from '../../../../lib/fontesIngresso';
import { gravarNaFila } from '../../../../lib/igFila';

export const maxDuration = 60;

export async function POST(req: Request) {
  const c = (await req.json().catch(() => ({}))) as { local?: string; plataforma?: string; organizador_id?: string; chave?: string };
  const jwt = tokenDoPedido(req);
  const plataforma = c.plataforma as Plataforma;
  if (!c.local || !jwt || (plataforma !== 'shotgun' && plataforma !== 'sympla') || !c.chave?.trim()) return Response.json({ erro: 'Preencha os campos.' }, { status: 400 });
  const { data: pode } = await doUsuario(jwt).rpc('pode_instagram_da_casa', { p_local: c.local });
  if (!pode) return Response.json({ erro: 'Sem acesso a esta casa.' }, { status: 403 });

  const teste = await lerFonte(plataforma, c.organizador_id || null, c.chave);
  if (!teste.ok) return Response.json({ erro: teste.erro }, { status: teste.invalida ? 422 : 502 });

  const sb = admin();
  const { error } = await sb.from('fontes_ingresso').upsert({
    local_id: c.local, plataforma, organizador_id: plataforma === 'shotgun' ? (c.organizador_id || '').trim() : null,
    chave: c.chave.trim(), conectado_em: new Date().toISOString(), sincronizado_em: new Date().toISOString(), sincronizado_erro: null,
  }, { onConflict: 'local_id,plataforma' });
  if (error) return Response.json({ erro: /fontes_ingresso/.test(error.message) ? 'Esta função ainda não está ligada (falta a migração 191).' : error.message }, { status: 500 });
  if (teste.posts.length) await gravarNaFila(sb, c.local, teste.posts);
  const futuros = teste.posts.filter((p) => !p.passado).length;
  // `diagnostico` é só para a equipe conferir os campos que a plataforma mandou (nomes, sem valores).
  return Response.json({ ok: true, eventos: teste.posts.length, futuros, diagnostico: teste.diagnostico });
}
