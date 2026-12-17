// 12/12/2026 — Fila de posts do Instagram das casas (migrações 188/189). Só roda no SERVIDOR.
// Usada por: /api/ig/posts (app da casa), /api/admin/ig-fila (Portal ADM) e /api/cron/ig-fila (sincronização diária).
import { SupabaseClient } from '@supabase/supabase-js';
import { FotoIg, IG_GRAPH, imagemDaFoto, notaDeFesta, PostIg, sugestoesDaLegenda, tokenIgDaCasa } from './instagram';
import { AgendaDaSemana, agendaDaSemana } from './igSemana';

type Conta = NonNullable<Awaited<ReturnType<typeof tokenIgDaCasa>>>;
export type PostPreparado = {
  id: string; tipo: PostIg['media_type']; imagem: string; legenda: string; link: string; quando: string;
  nota: number; parece_festa: boolean; passado: boolean;
  sugestoes: { titulo: string | null; data: string | null; hora: string | null };
  /** Post de "agenda da semana" (3+ dias na legenda): um bloco por dia, para a casa subir a semana inteira (V1, 12/12). */
  semana: AgendaDaSemana | null;
  /** 17/12/2026: fotos do carrossel, na ordem do post (a casa vê todas e escolhe; na agenda da semana, o flyer de cada dia). */
  fotos?: { id: string; imagem: string }[];
  completa: string;
};

/** Legenda de lembrança ("O Halloween passou", "Teve fantasia…", "esses registros"): sem data, não é festa nova. */
const LEMBRANCA = /\b(passou|teve|rolou|registros?|quem viveu|como foi)\b/i;
const VELHO_SEM_DATA = 7 * 864e5;

export const hojeSP = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

/** Últimos 30 posts da casa, já com nota de "cara de festa" e data/hora lidas da legenda. */
export async function lerPostsDaConta(conta: Conta): Promise<{ ok: true; posts: PostPreparado[] } | { ok: false; erro: string; conectar: boolean }> {
  const campos = 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,children{id,media_type,media_url,thumbnail_url}';
  const r = await fetch(`${IG_GRAPH}/${conta.ig_user_id}/media?fields=${campos}&limit=30&access_token=${encodeURIComponent(conta.access_token)}`);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return { ok: false, erro: j?.error?.message || 'O Instagram não respondeu.', conectar: j?.error?.code === 190 };
  const hoje = hojeSP();
  const posts = ((j.data || []) as PostIg[]).map((p) => {
    const sg = sugestoesDaLegenda(p.caption, new Date(p.timestamp), true);
    const semana = agendaDaSemana(p.caption, new Date(p.timestamp), hoje);
    // Agenda da semana vale como "festa" no cartão se ainda tem dia de hoje em diante.
    const nota = semana ? Math.max(notaDeFesta(p.caption, p.media_type, sg), 6) : notaDeFesta(p.caption, p.media_type, sg);
    return {
      id: p.id, tipo: p.media_type, imagem: (p.media_type === 'VIDEO' ? p.thumbnail_url : p.media_url) || '',
      legenda: (p.caption || '').slice(0, 300), link: p.permalink, quando: p.timestamp,
      nota, parece_festa: nota >= 4, passado: semana ? semana.dias.every((d) => d.passado) : sg.data ? sg.data < hoje : LEMBRANCA.test(p.caption || '') || Date.now() - new Date(p.timestamp).getTime() > VELHO_SEM_DATA,
      sugestoes: { titulo: sg.titulo, data: sg.data, hora: sg.hora },
      semana,
      fotos: p.media_type === 'CAROUSEL_ALBUM' ? (p.children?.data || []).map((x) => ({ id: x.id, imagem: imagemDaFoto(x) })).filter((x) => !!x.imagem) : undefined,
      completa: (p.caption || '').slice(0, 1200),
    };
  }).filter((p) => !!p.imagem);
  return { ok: true, posts };
}

export type StatusFila = { status: string; destino: string | null; por: string | null };

/** Grava na fila os posts que ainda não estavam lá (não mexe nos já subidos/ignorados) e devolve o status de cada um.
 *  A imagem da fila é atualizada a cada leitura: o link do Instagram expira em alguns dias. */
export async function gravarNaFila(sb: SupabaseClient, local: string, posts: PostPreparado[]) {
  const { status, semTabela } = await statusNaFila(sb, local, posts);
  if (!semTabela) await salvarNaFila(sb, local, posts, status);
  return { status, semTabela };
}

/** Só lê o que já aconteceu com cada post (rápido: dá para responder ao app antes de gravar). */
export async function statusNaFila(sb: SupabaseClient, local: string, posts: PostPreparado[]) {
  const status = new Map<string, StatusFila>();
  if (!posts.length) return { status, semTabela: false };
  const { data: ja, error } = await sb.from('ig_posts_fila').select('post_id,status,destino,por').eq('local_id', local).in('post_id', posts.map((p) => p.id));
  if (error) return { status, semTabela: true }; // sem a migração 188: segue sem memória
  for (const r of ja || []) status.set(r.post_id as string, r as StatusFila);
  return { status, semTabela: false };
}

export async function salvarNaFila(sb: SupabaseClient, local: string, posts: PostPreparado[], status: Map<string, StatusFila>) {
  const novos = posts.filter((p) => !status.has(p.id)).map((p) => ({
    local_id: local, post_id: p.id, link: p.link, imagem: p.imagem, legenda: p.completa, tipo: p.tipo, postado_em: p.quando,
    nota: p.nota, parece_festa: p.parece_festa && !p.passado, titulo: p.sugestoes.titulo, data_evento: p.sugestoes.data, hora: p.sugestoes.hora,
  }));
  if (novos.length) await sb.from('ig_posts_fila').upsert(novos, { onConflict: 'local_id,post_id', ignoreDuplicates: true });
  // Atualiza só a imagem dos que já estavam (link novo do Instagram).
  const velhos = posts.filter((p) => status.has(p.id));
  await Promise.all(velhos.map((p) => sb.from('ig_posts_fila').update({ imagem: p.imagem }).eq('local_id', local).eq('post_id', p.id)));
}

/** Lê o Instagram da casa e atualiza a fila. Usado pelo cron diário e pelo botão "Sincronizar" do ADM. */
export async function sincronizarCasa(sb: SupabaseClient, local: string): Promise<{ ok: boolean; novos?: number; erro?: string }> {
  const conta = await tokenIgDaCasa(sb, local);
  if (!conta) {
    await sb.from('ig_contas').update({ sincronizado_erro: 'Conexão vencida' }).eq('local_id', local).then(() => null, () => null);
    return { ok: false, erro: 'Conexão vencida' };
  }
  const r = await lerPostsDaConta(conta);
  const agora = new Date().toISOString();
  if (!r.ok) {
    await sb.from('ig_contas').update({ sincronizado_em: agora, sincronizado_erro: r.erro.slice(0, 300) }).eq('local_id', local).then(() => null, () => null);
    return { ok: false, erro: r.erro };
  }
  const { status } = await gravarNaFila(sb, local, r.posts);
  await sb.from('ig_contas').update({ sincronizado_em: agora, sincronizado_erro: null }).eq('local_id', local).then(() => null, () => null);
  return { ok: true, novos: r.posts.filter((p) => !status.has(p.id)).length };
}

/** Baixa o flyer do post (carrossel: 1ª imagem; vídeo: capa) para fotos-eventos/instagram/<local>/<post>.jpg. */
export async function puxarFlyer(sb: SupabaseClient, conta: Conta, local: string, post: string): Promise<{ url: string; legenda: string } | { erro: string; status: number }> {
  const tk = encodeURIComponent(conta.access_token);
  const r = await fetch(`${IG_GRAPH}/${post}?fields=id,caption,media_type,media_url,thumbnail_url,children{media_type,media_url}&access_token=${tk}`);
  const m = await r.json().catch(() => ({}));
  if (!r.ok) return { erro: m?.error?.message || 'Post não encontrado.', status: 502 };
  const filho = m.children?.data?.find((c: { media_type: string }) => c.media_type === 'IMAGE');
  const url: string | undefined = m.media_type === 'CAROUSEL_ALBUM' ? filho?.media_url : m.media_type === 'VIDEO' ? m.thumbnail_url : m.media_url;
  if (!url) return { erro: 'Este post não tem imagem para usar como flyer.', status: 422 };
  const g = await guardarImagem(sb, url, `instagram/${local}/${post}.jpg`);
  return 'erro' in g ? g : { url: g.url, legenda: (m.caption as string) || '' };
}

/** 17/12/2026 — baixa fotos escolhidas de um carrossel (o flyer de cada dia). Só aceita foto que é mesmo deste post.
 *  Foto que falhar fica de fora: o app usa a capa naquele dia. */
export async function puxarFotosDoCarrossel(sb: SupabaseClient, conta: Conta, local: string, post: string, ids: string[]): Promise<Record<string, string>> {
  const r = await fetch(`${IG_GRAPH}/${post}?fields=children{id,media_type,media_url,thumbnail_url}&access_token=${encodeURIComponent(conta.access_token)}`);
  const m = (await r.json().catch(() => ({}))) as { children?: { data?: FotoIg[] } };
  if (!r.ok) return {};
  const fotos = (m.children?.data || []).filter((x) => ids.includes(x.id) && !!imagemDaFoto(x));
  const prontas = await Promise.all(fotos.map(async (x) => {
    const g = await guardarImagem(sb, imagemDaFoto(x), `instagram/${local}/${post}-${x.id}.jpg`).catch(() => null);
    return g && 'url' in g ? ([x.id, g.url] as const) : null;
  }));
  return Object.fromEntries(prontas.filter((x): x is readonly [string, string] => !!x));
}

async function guardarImagem(sb: SupabaseClient, url: string, caminho: string): Promise<{ url: string } | { erro: string; status: number }> {
  const img = await fetch(url);
  if (!img.ok) return { erro: 'Não deu para baixar a imagem.', status: 502 };
  const bytes = new Uint8Array(await img.arrayBuffer());
  if (bytes.byteLength > 12 * 1024 * 1024) return { erro: 'Imagem grande demais.', status: 413 };
  const { error } = await sb.storage.from('fotos-eventos').upload(caminho, bytes, { contentType: img.headers.get('content-type') || 'image/jpeg', upsert: true });
  if (error) return { erro: error.message, status: 500 };
  const { data: pub } = sb.storage.from('fotos-eventos').getPublicUrl(caminho);
  return { url: `${pub.publicUrl}?v=${Date.now()}` };
}
