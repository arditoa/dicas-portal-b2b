// 14/12/2026 — Fontes de ingresso (Shotgun e Sympla): leem os eventos do organizador e os colocam na MESMA fila do Instagram
// (ig_posts_fila, post_id "shotgun:<id>" / "sympla:<id>"). Só roda no SERVIDOR. A chave fica em fontes_ingresso (sem acesso pelo app).
// Os campos das duas APIs foram lidos de forma "defensiva" (vários nomes possíveis): na 1ª conexão real, o campo
// `diagnostico` mostra o que veio, e ajustamos se faltar flyer, hora ou link.
import { SupabaseClient } from '@supabase/supabase-js';
import { hojeSP, PostPreparado, gravarNaFila } from './igFila';

export type Plataforma = 'shotgun' | 'sympla';
export const PLATAFORMAS: Plataforma[] = ['shotgun', 'sympla'];
export const ehIdDeFonte = (id: string) => /^(shotgun|sympla):[\w.-]+$/.test(id);

type Cru = Record<string, unknown>;
const SHOTGUN_API = 'https://smartboard-api.shotgun.live/api/shotgun/organizers';
const SYMPLA_API = 'https://api.sympla.com.br/public/v3/events';

/** Primeiro valor preenchido entre vários caminhos possíveis ("a.b.c"). */
function pega(o: unknown, caminhos: string[]): unknown {
  for (const c of caminhos) {
    let v: unknown = o;
    for (const k of c.split('.')) v = v && typeof v === 'object' ? (v as Cru)[k] : undefined;
    if (v !== undefined && v !== null && v !== '') return v;
  }
  return undefined;
}
const texto = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const limpaHtml = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

/** "2026-12-21T16:00:00Z" / "2026-12-21 13:00:00" → { data: '2026-12-21', hora: '13:00' } no horário de São Paulo. */
function dataHoraSP(v: unknown): { data: string | null; hora: string | null; quando: string | null } {
  const s = texto(v);
  if (!s) return { data: null, hora: null, quando: null };
  const semZona = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?(\.\d+)?$/.test(s); // sem fuso: já é horário de SP
  const d = new Date(semZona ? `${s.replace(' ', 'T')}-03:00` : s);
  if (isNaN(d.getTime())) return { data: null, hora: null, quando: null };
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(d).reduce<Record<string, string>>((a, x) => { a[x.type] = x.value; return a; }, {});
  return { data: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}`, quando: d.toISOString() };
}

function paraFila(plataforma: Plataforma, e: Cru, hoje: string): PostPreparado | null {
  const idBruto = texto(pega(e, ['id', 'eventId', 'event_id', 'uuid']));
  const titulo = limpaHtml(texto(pega(e, ['name', 'title', 'nome', 'titulo']))).slice(0, 90);
  const imagem = texto(pega(e, plataforma === 'sympla'
    ? ['image', 'imageUrl', 'cover', 'coverUrl']
    : ['coverUrl', 'cover', 'cover.url', 'image', 'imageUrl', 'picture', 'poster', 'pictures.0.url', 'images.0.url']));
  if (!idBruto || !titulo) return null;
  const ini = dataHoraSP(pega(e, plataforma === 'sympla' ? ['start_date', 'startDate', 'start'] : ['startTime', 'start_time', 'startsAt', 'startDate', 'start_date', 'date', 'start']));
  const link = texto(pega(e, plataforma === 'sympla' ? ['url', 'link'] : ['url', 'link', 'shotgunUrl', 'ticketUrl', 'publicUrl', 'eventUrl']));
  const detalhe = limpaHtml(texto(pega(e, ['detail', 'description', 'descricao', 'about', 'summary']))).slice(0, 1100);
  const local = texto(pega(e, ['address.name', 'venue.name', 'venue', 'location.name', 'place.name']));
  const completa = [titulo, local && `📍 ${local}`, detalhe].filter(Boolean).join('\n\n').slice(0, 1200);
  const cancelado = pega(e, ['cancelled', 'canceled', 'isCancelled']) === true;
  const rascunho = pega(e, ['published']) === false;
  if (cancelado || rascunho) return null;
  return {
    id: `${plataforma}:${idBruto}`, tipo: 'IMAGE', imagem, legenda: completa.slice(0, 300), link, quando: ini.quando || new Date().toISOString(),
    // Evento com ingresso é festa de verdade: nota alta; some se a data já passou.
    nota: 9, parece_festa: true, passado: !!ini.data && ini.data < hoje,
    sugestoes: { titulo, data: ini.data, hora: ini.hora }, semana: null, completa,
  };
}

async function pedir(url: string, cabecalhos: Record<string, string> = {}): Promise<{ ok: true; json: unknown } | { ok: false; erro: string; invalida: boolean }> {
  try {
    const r = await fetch(url, { headers: { accept: 'application/json', ...cabecalhos }, signal: AbortSignal.timeout(20_000) });
    if (r.status === 401 || r.status === 403) return { ok: false, erro: 'A chave não foi aceita. Confira o ID e a chave.', invalida: true };
    if (r.status === 404) return { ok: false, erro: 'Organizador não encontrado. Confira o ID.', invalida: true };
    if (!r.ok) return { ok: false, erro: `A plataforma respondeu ${r.status}. Tente de novo em instantes.`, invalida: false };
    return { ok: true, json: await r.json().catch(() => null) };
  } catch {
    return { ok: false, erro: 'A plataforma não respondeu agora.', invalida: false };
  }
}
const lista = (j: unknown): Cru[] => {
  if (Array.isArray(j)) return j as Cru[];
  const d = pega(j, ['data', 'events', 'results', 'items']);
  return Array.isArray(d) ? (d as Cru[]) : [];
};

export type Leitura = { ok: true; posts: PostPreparado[]; diagnostico: { total: number; campos: string[] } } | { ok: false; erro: string; invalida: boolean };

export async function lerShotgun(organizador: string, chave: string): Promise<Leitura> {
  if (!/^\d{1,12}$/.test(organizador.trim())) return { ok: false, erro: 'O ID do organizador tem só números.', invalida: true };
  const r = await pedir(`${SHOTGUN_API}/${organizador.trim()}/events?key=${encodeURIComponent(chave.trim())}`);
  if (!r.ok) return r;
  const eventos = lista(r.json);
  const hoje = hojeSP();
  const posts = eventos.map((e) => paraFila('shotgun', e, hoje)).filter((p): p is PostPreparado => !!p);
  return { ok: true, posts, diagnostico: { total: eventos.length, campos: Object.keys(eventos[0] || {}).slice(0, 40) } };
}

export async function lerSympla(token: string): Promise<Leitura> {
  const t = token.trim();
  // A documentação pública mostra o cabeçalho "s_token"; versões antigas usavam "Authorization: Bearer". Tenta os dois.
  let r = await pedir(SYMPLA_API, { s_token: t });
  if (!r.ok && r.invalida) r = await pedir(SYMPLA_API, { authorization: `Bearer ${t}` });
  if (!r.ok) return r;
  const eventos = lista(r.json);
  const hoje = hojeSP();
  const posts = eventos.map((e) => paraFila('sympla', e, hoje)).filter((p): p is PostPreparado => !!p);
  return { ok: true, posts, diagnostico: { total: eventos.length, campos: Object.keys(eventos[0] || {}).slice(0, 40) } };
}

export const lerFonte = (plataforma: Plataforma, organizador: string | null, chave: string) =>
  plataforma === 'shotgun' ? lerShotgun(organizador || '', chave) : lerSympla(chave);

/** Lê todas as fontes conectadas da casa, grava na fila e devolve os posts (já com status). */
export async function sincronizarFontes(sb: SupabaseClient, local: string): Promise<{ posts: (PostPreparado & { status: string; destino: string | null; por: string | null })[]; erros: { plataforma: Plataforma; erro: string }[] }> {
  const { data: fontes } = await sb.from('fontes_ingresso').select('plataforma, organizador_id, chave').eq('local_id', local);
  const todos: PostPreparado[] = [];
  const erros: { plataforma: Plataforma; erro: string }[] = [];
  for (const f of fontes || []) {
    const plataforma = f.plataforma as Plataforma;
    const r = await lerFonte(plataforma, f.organizador_id as string | null, f.chave as string);
    const agora = new Date().toISOString();
    if (!r.ok) {
      erros.push({ plataforma, erro: r.erro });
      await sb.from('fontes_ingresso').update({ sincronizado_em: agora, sincronizado_erro: r.erro.slice(0, 300) }).eq('local_id', local).eq('plataforma', plataforma);
      continue;
    }
    await sb.from('fontes_ingresso').update({ sincronizado_em: agora, sincronizado_erro: null }).eq('local_id', local).eq('plataforma', plataforma);
    todos.push(...r.posts);
  }
  if (!todos.length) return { posts: [], erros };
  const { status } = await gravarNaFila(sb, local, todos);
  const posts = todos.map((p) => ({ ...p, status: status.get(p.id)?.status || 'novo', destino: status.get(p.id)?.destino || null, por: status.get(p.id)?.por || null }));
  return { posts, erros };
}

/** Copia o flyer do evento para fotos-eventos/fontes/<local>/<id>.jpg (o link da plataforma pode mudar). */
export async function flyerDaFonte(sb: SupabaseClient, local: string, postId: string): Promise<{ url: string; legenda: string; link: string } | { erro: string; status: number }> {
  if (!ehIdDeFonte(postId)) return { erro: 'Evento inválido.', status: 400 };
  const { data: f } = await sb.from('ig_posts_fila').select('imagem, legenda, link').eq('local_id', local).eq('post_id', postId).maybeSingle();
  if (!f?.imagem) return { erro: 'Este evento não tem imagem para usar como flyer.', status: 422 };
  const img = await fetch(f.imagem as string).catch(() => null);
  if (!img || !img.ok) return { erro: 'Não deu para baixar a imagem.', status: 502 };
  const bytes = new Uint8Array(await img.arrayBuffer());
  if (bytes.byteLength > 12 * 1024 * 1024) return { erro: 'Imagem grande demais.', status: 413 };
  const caminho = `fontes/${local}/${postId.replace(':', '-')}.jpg`;
  const { error } = await sb.storage.from('fotos-eventos').upload(caminho, bytes, { contentType: img.headers.get('content-type') || 'image/jpeg', upsert: true });
  if (error) return { erro: error.message, status: 500 };
  const { data: pub } = sb.storage.from('fotos-eventos').getPublicUrl(caminho);
  return { url: `${pub.publicUrl}?v=${Date.now()}`, legenda: (f.legenda as string) || '', link: (f.link as string) || '' };
}
