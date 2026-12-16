// 14/12/2026 — Portal ADM › Conectar casa (Instagram, Shotgun ou Sympla). Só administradores (profiles.role = 'admin').
// GET  /api/admin/fontes?q=nome   → casas que batem com a busca + o que já está conectado (nunca devolve chave ou token).
// POST /api/admin/fontes
//   { acao: 'conectar', local, plataforma: 'shotgun'|'sympla', organizador_id?, chave }  → testa a chave e guarda (como no app da casa)
//   { acao: 'desconectar', local, plataforma }
//   { acao: 'link_instagram', local } → link de uso único (10 min) que o DONO do Instagram abre para autorizar. O ADM não vê senha nem token.
import { admin, tokenDoPedido } from '../../../../lib/mercadoPago';
import { lerFonte, Plataforma } from '../../../../lib/fontesIngresso';
import { gravarNaFila } from '../../../../lib/igFila';
import { SupabaseClient } from '@supabase/supabase-js';

export const maxDuration = 60;

async function soAdmin(req: Request): Promise<{ sb: SupabaseClient; uid: string } | Response> {
  const jwt = tokenDoPedido(req);
  if (!jwt) return Response.json({ erro: 'Entre na sua conta.' }, { status: 401 });
  const sb = admin();
  const { data: u } = await sb.auth.getUser(jwt);
  if (!u?.user) return Response.json({ erro: 'Sessão vencida. Entre de novo.' }, { status: 401 });
  const { data: p } = await sb.from('profiles').select('role').eq('id', u.user.id).maybeSingle();
  if (p?.role !== 'admin') return Response.json({ erro: 'Só a equipe Dicas.' }, { status: 403 });
  return { sb, uid: u.user.id };
}

export async function GET(req: Request) {
  const r = await soAdmin(req);
  if (r instanceof Response) return r;
  const { sb } = r;
  const q = (new URL(req.url).searchParams.get('q') || '').replace(/[%,()_\\]/g, ' ').trim();
  if (q.length < 2) return Response.json({ casas: [] });
  const { data: locais, error } = await sb.from('locais').select('id, nome, cidade, status').ilike('nome', `%${q}%`).order('nome').limit(15);
  if (error) return Response.json({ erro: error.message }, { status: 500 });
  const ids = (locais || []).map((l) => l.id as string);
  if (!ids.length) return Response.json({ casas: [] });
  const [{ data: ig }, { data: fs }] = await Promise.all([
    sb.from('ig_contas').select('local_id, username, expira_em').in('local_id', ids),
    sb.from('fontes_ingresso').select('local_id, plataforma, sincronizado_em, sincronizado_erro').in('local_id', ids),
  ]);
  const casas = (locais || []).map((l) => {
    const c = (ig || []).find((x) => x.local_id === l.id);
    return {
      local_id: l.id, nome: l.nome, cidade: l.cidade, status: l.status,
      instagram: c ? { username: c.username, vencido: !!c.expira_em && new Date(c.expira_em as string) < new Date() } : null,
      fontes: (fs || []).filter((x) => x.local_id === l.id).map((x) => ({ plataforma: x.plataforma, sincronizado_em: x.sincronizado_em, erro: x.sincronizado_erro })),
    };
  });
  return Response.json({ casas });
}

export async function POST(req: Request) {
  const r = await soAdmin(req);
  if (r instanceof Response) return r;
  const { sb, uid } = r;
  const c = (await req.json().catch(() => ({}))) as { acao?: string; local?: string; plataforma?: string; organizador_id?: string; chave?: string };
  if (!c.local) return Response.json({ erro: 'Escolha a casa.' }, { status: 400 });
  const { data: loc } = await sb.from('locais').select('id').eq('id', c.local).maybeSingle();
  if (!loc) return Response.json({ erro: 'Casa não encontrada.' }, { status: 404 });

  if (c.acao === 'link_instagram') {
    await sb.from('ig_oauth_estados').delete().lt('criado_em', new Date(Date.now() - 864e5).toISOString());
    const estado = Array.from(crypto.getRandomValues(new Uint8Array(18))).map((b) => b.toString(16).padStart(2, '0')).join('');
    const { error } = await sb.from('ig_oauth_estados').insert({ estado, local_id: c.local, user_id: uid });
    if (error) return Response.json({ erro: error.message }, { status: 500 });
    return Response.json({ ok: true, url: `${new URL(req.url).origin}/api/ig/conectar?estado=${estado}`, minutos: 10 });
  }

  const plataforma = c.plataforma as Plataforma;
  if (plataforma !== 'shotgun' && plataforma !== 'sympla') return Response.json({ erro: 'Escolha Shotgun ou Sympla.' }, { status: 400 });

  if (c.acao === 'desconectar') {
    await sb.from('fontes_ingresso').delete().eq('local_id', c.local).eq('plataforma', plataforma);
    await sb.from('ig_posts_fila').delete().eq('local_id', c.local).eq('status', 'novo').like('post_id', `${plataforma}:%`);
    return Response.json({ ok: true });
  }

  if (c.acao === 'conectar') {
    if (!c.chave?.trim() || (plataforma === 'shotgun' && !c.organizador_id?.trim())) return Response.json({ erro: 'Preencha os campos.' }, { status: 400 });
    const teste = await lerFonte(plataforma, c.organizador_id || null, c.chave);
    if (!teste.ok) return Response.json({ erro: teste.erro }, { status: teste.invalida ? 422 : 502 });
    const { error } = await sb.from('fontes_ingresso').upsert({
      local_id: c.local, plataforma, organizador_id: plataforma === 'shotgun' ? (c.organizador_id || '').trim() : null,
      chave: c.chave.trim(), conectado_em: new Date().toISOString(), sincronizado_em: new Date().toISOString(), sincronizado_erro: null,
    }, { onConflict: 'local_id,plataforma' });
    if (error) return Response.json({ erro: /fontes_ingresso/.test(error.message) ? 'Falta rodar a migração 191.' : error.message }, { status: 500 });
    if (teste.posts.length) await gravarNaFila(sb, c.local, teste.posts);
    return Response.json({ ok: true, eventos: teste.posts.length, futuros: teste.posts.filter((p) => !p.passado).length, diagnostico: teste.diagnostico });
  }
  return Response.json({ erro: 'Ação desconhecida.' }, { status: 400 });
}
