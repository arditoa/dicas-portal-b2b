// Volta do login do Facebook: troca o "code" pelo token curto, depois pelo token longo (60 dias), descobre o Instagram e guarda (só o servidor lê).
import { admin, APP_DEEP_LINK, paginaSimples } from '../../../../lib/mercadoPago';
import { contaInstagramDoToken, credenciaisIg, IG_TOKEN, redirectUriIg, tokenLongoFb } from '../../../../lib/instagram';

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const code = (p.get('code') || '').replace(/#_$/, '');
  const estado = p.get('state') || '';
  const voltar = { href: `${APP_DEEP_LINK}parceiro/espaco`, rotulo: 'Voltar ao app' };
  if (!code) return paginaSimples('Conexão cancelada', 'Nada foi conectado. Volte ao app quando quiser tentar de novo.', voltar);
  try {
    const sb = admin();
    const { data: est } = await sb.from('ig_oauth_estados').select('local_id, user_id, criado_em').eq('estado', estado).maybeSingle();
    const e = est as { local_id: string; user_id: string; criado_em: string } | null;
    if (!e || Date.now() - new Date(e.criado_em).getTime() > 15 * 60 * 1000) {
      return paginaSimples('Link vencido', 'Volte ao app e toque de novo em "Conectar Instagram".');
    }
    const { id, secret } = credenciaisIg();
    const q = new URLSearchParams({ client_id: id, client_secret: secret, redirect_uri: redirectUriIg(req), code });
    const r1 = await fetch(`${IG_TOKEN}?${q}`);
    const curto = await r1.json();
    if (!r1.ok || !curto.access_token) {
      return paginaSimples('Não deu para conectar', curto?.error?.message || 'O Facebook recusou a conexão. Tente de novo.', voltar);
    }
    const longo = await tokenLongoFb(curto.access_token);
    const token = longo?.token || (curto.access_token as string);
    // Token de usuário do sistema (SUAT, "nunca expira") não traz expires_in: fica sem vencimento.
    const expira: string | null = longo?.expiraEm || (curto.expires_in ? new Date(Date.now() + curto.expires_in * 1000).toISOString() : null);
    const diag: string[] = [];
    const eu = await contaInstagramDoToken(token, diag);
    if (!eu) console.error('IG sem conta:', diag.join(' | '));
    if (!eu) {
      return paginaSimples('Não achei o Instagram', 'A conta precisa ser profissional (Empresa ou Criador de conteúdo) e estar ligada a uma Página do Facebook. Na tela do Facebook, marque a Página e a conta do Instagram da sua casa.\n\n[diagnóstico] ' + diag.join(' | '), voltar);
    }
    const { error } = await sb.from('ig_contas').upsert({
      local_id: e.local_id, ig_user_id: eu.igUserId, username: eu.username,
      access_token: token, expira_em: expira, conectado_por: e.user_id, conectado_em: new Date().toISOString(), renovado_em: null,
    }, { onConflict: 'local_id' });
    await sb.from('ig_oauth_estados').delete().eq('estado', estado);
    if (error) return paginaSimples('Não deu para salvar', error.message, voltar);
    return paginaSimples('Instagram conectado!', `${eu.username ? `@${eu.username} está ligado à sua casa. ` : ''}Agora, ao criar uma festa, toque em "Puxar do Instagram" e escolha o post do flyer.`, voltar);
  } catch (err) {
    return paginaSimples('Não deu para conectar', (err as Error).message, voltar);
  }
}
