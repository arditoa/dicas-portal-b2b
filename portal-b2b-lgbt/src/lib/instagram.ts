// Migração 138 — Instagram da casa. 12/12/2026: trocado do "Login do Instagram" (não existe em apps Meta novos)
// para o Login do Facebook / Facebook Login for Business ("API setup with Unified login"): a casa entra com o Facebook,
// escolhe a conta Instagram profissional e o portal lê só o perfil e os posts (instagram_basic).
// Só roda no SERVIDOR. Variáveis na Vercel:
//   IG_APP_ID       = ID do app Meta (Configurações do app › Básico)
//   IG_APP_SECRET   = Chave secreta do app (Configurações do app › Básico) — colar direto na Vercel, nunca no chat
//   IG_CONFIG_ID    = (opcional) ID da configuração do Facebook Login for Business (tipo de token: Token de acesso do usuário)
// Redirecionamento cadastrado na Meta (Login do Facebook › URIs de redirecionamento OAuth válidos): <PORTAL_URL>/api/ig/callback
import { SupabaseClient } from '@supabase/supabase-js';
import { urlBase } from './mercadoPago';
import { tituloDaLegenda } from './igSemana';

export const FB_VERSAO = 'v24.0';
export const IG_AUTH = `https://www.facebook.com/${FB_VERSAO}/dialog/oauth`;
export const IG_TOKEN = `https://graph.facebook.com/${FB_VERSAO}/oauth/access_token`;
export const IG_GRAPH = `https://graph.facebook.com/${FB_VERSAO}`;
// Sem IG_CONFIG_ID usamos o login comum com estas permissões.
export const IG_ESCOPOS = 'instagram_basic,pages_show_list,pages_read_engagement,business_management';
export const redirectUriIg = (req: Request) => `${urlBase(req)}/api/ig/callback`;

export function credenciaisIg() {
  const id = process.env.IG_APP_ID;
  const secret = process.env.IG_APP_SECRET;
  if (!id || !secret) throw new Error('IG_APP_ID / IG_APP_SECRET não configurados na Vercel.');
  return { id, secret, config: process.env.IG_CONFIG_ID || null };
}

// Troca um token (curto ou longo) por um token longo de ~60 dias.
export async function tokenLongoFb(token: string) {
  const { id, secret } = credenciaisIg();
  const q = new URLSearchParams({ grant_type: 'fb_exchange_token', client_id: id, client_secret: secret, fb_exchange_token: token });
  const r = await fetch(`${IG_TOKEN}?${q}`);
  const j = await r.json();
  if (!r.ok || !j.access_token) return null;
  return { token: j.access_token as string, expiraEm: new Date(Date.now() + (j.expires_in || 5184000) * 1000).toISOString() };
}

// Descobre qual conta Instagram profissional a pessoa liberou (e o @usuario).
// "diag" recebe pistas (sem token) para entendermos quando não acha — mostradas só na tela de erro.
export async function contaInstagramDoToken(token: string, diag: string[] = []) {
  const { id, secret } = credenciaisIg();
  const tk = encodeURIComponent(token);
  const get = async (rota: string) => {
    try { return await (await fetch(`${IG_GRAPH}/${rota}${rota.includes('?') ? '&' : '?'}access_token=${tk}`)).json(); }
    catch (e) { return { error: { message: (e as Error).message } }; }
  };
  const resumo = (x: unknown) => JSON.stringify(x).slice(0, 220);
  const tenta = async (ig: string) => {
    const u = await get(`${ig}?fields=username`);
    if (u?.username || u?.id) return { igUserId: String(ig), username: (u.username as string) || null };
    diag.push(`ig ${ig}: ${resumo(u?.error?.message || u)}`);
    return null;
  };
  // 0) Login unificado com token de usuário do sistema (casa que entra só com o Instagram, sem Facebook): lista as contas liberadas
  const asg = await get('me/assigned_instagram_accounts?fields=id,username');
  const doAsg = (asg?.data || [])[0];
  if (doAsg?.id) return { igUserId: String(doAsg.id), username: (doAsg.username as string) || null };
  diag.push(`assigned_instagram_accounts: ${resumo(asg?.error?.message || asg)}`);
  // 1) pelas permissões granulares (vale também para Facebook Login for Business)
  try {
    const d = await (await fetch(`${IG_GRAPH}/debug_token?input_token=${tk}&access_token=${encodeURIComponent(`${id}|${secret}`)}`)).json();
    const gs = (d?.data?.granular_scopes || []) as { scope: string; target_ids?: string[] }[];
    diag.push(`tipo=${d?.data?.type || '?'} escopos=${(d?.data?.scopes || []).join(',')} granulares=${gs.map((g) => `${g.scope}:${(g.target_ids || []).join('/')}`).join(' ')}${d?.error ? ' erro=' + resumo(d.error.message) : ''}`);
    const ordenados = [...gs].sort((a, b) => Number(/instagram/.test(b.scope)) - Number(/instagram/.test(a.scope)));
    for (const g of ordenados) for (const alvo of g.target_ids || []) { const r = await tenta(String(alvo)); if (r) return r; }
  } catch (e) { diag.push('debug_token falhou: ' + (e as Error).message); }
  // 2) pelas Páginas do Facebook ligadas a um Instagram profissional
  const p = await get('me/accounts?fields=name,instagram_business_account{id,username}');
  const pag = (p?.data || []).find((x: { instagram_business_account?: { id: string } }) => x.instagram_business_account?.id);
  if (pag) return { igUserId: String(pag.instagram_business_account.id), username: (pag.instagram_business_account.username as string) || null };
  diag.push(`me/accounts: ${resumo(p?.error?.message || p)}`);
  // 3) pelos portfólios de negócios que a pessoa liberou
  const nb = await get('me/businesses?fields=id,name');
  diag.push(`me/businesses: ${resumo(nb?.error?.message || nb)}`);
  for (const b of nb?.data || []) {
    for (const edge of ['instagram_business_accounts', 'owned_instagram_accounts', 'client_instagram_accounts']) {
      const l = await get(`${b.id}/${edge}?fields=id,username`);
      const ig = (l?.data || [])[0];
      if (ig?.id) return { igUserId: String(ig.id), username: (ig.username as string) || null };
      diag.push(`${edge}: ${resumo(l?.error?.message || l)}`);
    }
  }
  return null;
}

type ContaIg = { local_id: string; ig_user_id: string; username: string | null; access_token: string; expira_em: string | null; renovado_em: string | null };

// Token da casa. O token longo vale 60 dias; renovamos quando já tem mais de 1 dia e faltam menos de 20 para vencer.
export async function tokenIgDaCasa(sb: SupabaseClient, localId: string): Promise<ContaIg | null> {
  const { data } = await sb.from('ig_contas').select('local_id, ig_user_id, username, access_token, expira_em, renovado_em').eq('local_id', localId).maybeSingle();
  const c = data as ContaIg | null;
  if (!c) return null;
  const vence = c.expira_em ? new Date(c.expira_em).getTime() : Infinity;
  if (vence < Date.now()) return null;
  if (vence - Date.now() < 20 * 864e5) {
    const t = await tokenLongoFb(c.access_token).catch(() => null);
    if (t) {
      const nova = { access_token: t.token, expira_em: t.expiraEm, renovado_em: new Date().toISOString() };
      await sb.from('ig_contas').update(nova).eq('local_id', localId);
      return { ...c, ...nova };
    }
  }
  return c;
}

export type PostIg = { id: string; caption?: string; media_type: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM'; media_url?: string; thumbnail_url?: string; permalink: string; timestamp: string;
  children?: { data?: FotoIg[] } };
/** Uma foto (ou vídeo) de dentro de um carrossel. */
export type FotoIg = { id: string; media_type: 'IMAGE' | 'VIDEO'; media_url?: string; thumbnail_url?: string };
export const imagemDaFoto = (f: FotoIg) => (f.media_type === 'VIDEO' ? f.thumbnail_url : f.media_url) || '';

// Sugestões a partir da legenda: título (1ª linha), data (dd/mm) e hora (23h, 23:30).
// `base` = data do post: a data sem ano é lida a partir dela (post antigo continua no passado, não vira "ano que vem").
// `relativo` = entende "hoje"/"amanhã" quando o post é recente (usado pela fila do Início).
export function sugestoesDaLegenda(legenda: string | undefined, base: Date = new Date(), relativo = false) {
  const txt = (legenda || '').trim();
  const titulo = tituloDaLegenda(txt);
  // Faixa "25 a 29/11" ou "25-29/11": vale o primeiro dia (a programação começa nele).
  const faixa = txt.match(/\b(\d{1,2})\s*(?:a|à|ao|-|–|até)\s*\d{1,2}\/(\d{1,2})(?:\/(\d{2,4}))?\b/i);
  const d = faixa || txt.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  const h = txt.match(/\b(\d{1,2})(?:h|:)(\d{2})?\b/i);
  const iso = (dt: Date) => dt.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  let data: string | null = null;
  if (d) {
    const dia = Number(d[1]), mes = Number(d[2]);
    let ano = d[3] ? Number(d[3].length === 2 ? '20' + d[3] : d[3]) : base.getFullYear();
    // Sem ano: só pula para o ano seguinte na virada (post de dez falando de jan/fev). Fora disso, data antes do post
    // é festa que já passou (antes virava "ano que vem" e post velho aparecia como festa nova).
    if (!d[3] && new Date(ano, mes - 1, dia).getTime() < base.getTime() - 864e5) {
      const proxima = new Date(ano + 1, mes - 1, dia).getTime();
      if (proxima - base.getTime() <= 75 * 864e5) ano += 1;
    }
    if (dia >= 1 && dia <= 31 && mes >= 1 && mes <= 12) data = `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
  } else if (relativo && Date.now() - base.getTime() < 36 * 36e5) {
    if (/\bhoje\b/i.test(txt)) data = iso(base);
    else if (/\bamanh[ãa]\b/i.test(txt)) data = iso(new Date(base.getTime() + 864e5));
  }
  const hora = h && Number(h[1]) <= 23 ? `${String(Number(h[1])).padStart(2, '0')}:${h[2] || '00'}` : null;
  return { titulo, descricao: txt.slice(0, 1200) || null, data, hora };
}

// "Cara de festa": nota de 0 a ~10 para escolher o post que provavelmente é um evento.
// Data +3, hora +2, palavras de festa até +3, preço +1, imagem/carrossel +1. 4 ou mais = "parece festa".
const PALAVRAS_FESTA = /\b(festa|line ?-?up|ingressos?|open ?bar|lista|vip|pista|dj|show|pr[eé]-?venda|lote|entrada|edi[cç][aã]o|anivers[aá]rio|noite|hoje|amanh[ãa]|sexta|s[aá]bado|domingo|agenda|semana|rol[eê]|programa[cç][aã]o|pagode|samba|karaok[eê]|sapaok[eê])\b/gi;
export function notaDeFesta(legenda: string | undefined, tipo: string, sg: { data: string | null; hora: string | null }): number {
  const txt = legenda || '';
  let nota = 0;
  if (sg.data) nota += 3;
  if (sg.hora) nota += 2;
  nota += Math.min(3, new Set((txt.match(PALAVRAS_FESTA) || []).map((x) => x.toLowerCase())).size);
  if (/R\$\s?\d/.test(txt)) nota += 1;
  if (tipo !== 'VIDEO') nota += 1;
  return nota;
}
