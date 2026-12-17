// 14/12/2026 — Portal ADM › "+ Nova festa". Só administradores (profiles.role = 'admin').
// POST { acao: 'ler', url }  → lê a página pública do evento (Sympla, Shotgun, site…) e devolve os campos para conferir.
//   Link da página da casa no Shotgun, ou evento de várias noites → devolve várias festas (lista: true).
// POST { acao: 'legenda', texto } → lê a legenda que a casa mandou.
// POST { acao: 'publicar', ... } → baixa o flyer para o nosso armazenamento e cria a festa.
//   Casa aprovada → festa já aprovada (aparece no app). Casa em análise ou festa avulsa → pendente (vai para Aprovações;
//   na aprovação da avulsa o fluxo existente cria a "marca" do organizador). Avisa se a casa já tem festa no mesmo dia.
import { randomUUID } from 'crypto';
import { SupabaseClient } from '@supabase/supabase-js';
import { admin, tokenDoPedido } from '../../../../lib/mercadoPago';
import { lerLegenda } from '../../../../lib/lerLegenda';
import { lerLinkFesta, linkPublico } from '../../../../lib/lerLinkFesta';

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

type Publicar = {
  local_id?: string | null;
  avulsa?: { nome?: string; whatsapp?: string } | null;
  titulo?: string; descricao?: string; data?: string; hora?: string | null; dataFim?: string | null; horaFim?: string | null;
  imagem?: string | null; imagemArquivo?: string | null; // URL do flyer, ou arquivo enviado (data:image/...;base64,...)
  ondeNome?: string; ondeEndereco?: string; link?: string; precoCentavos?: number | null; forcar?: boolean;
};

const dataOk = (s?: string | null) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);
const horaOk = (s?: string | null) => !!s && /^\d{2}:\d{2}$/.test(s);

async function guardarFlyer(sb: SupabaseClient, p: Publicar): Promise<{ url: string } | { erro: string }> {
  let bytes: Uint8Array;
  let tipo = 'image/jpeg';
  if (p.imagemArquivo) {
    const m = p.imagemArquivo.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
    if (!m) return { erro: 'Use uma imagem JPG, PNG ou WEBP.' };
    tipo = m[1];
    bytes = Uint8Array.from(Buffer.from(m[2], 'base64'));
  } else if (p.imagem) {
    const u = linkPublico(p.imagem);
    if (!u) return { erro: 'Link do flyer inválido.' };
    const r = await fetch(u.toString()).catch(() => null);
    if (!r || !r.ok) return { erro: 'Não deu para baixar o flyer. Suba a imagem pelo botão.' };
    tipo = (r.headers.get('content-type') || 'image/jpeg').split(';')[0];
    if (!tipo.startsWith('image/')) return { erro: 'O link do flyer não é uma imagem.' };
    bytes = new Uint8Array(await r.arrayBuffer());
  } else {
    return { erro: 'Falta o flyer.' };
  }
  if (bytes.byteLength > 12 * 1024 * 1024) return { erro: 'Imagem grande demais (máx. 12 MB).' };
  const ext = tipo.includes('png') ? 'png' : tipo.includes('webp') ? 'webp' : 'jpg';
  const caminho = `equipe/${new Date().toISOString().slice(0, 10)}/${randomUUID()}.${ext}`;
  const { error } = await sb.storage.from('fotos-eventos').upload(caminho, bytes, { contentType: tipo, upsert: false });
  if (error) return { erro: error.message };
  return { url: sb.storage.from('fotos-eventos').getPublicUrl(caminho).data.publicUrl };
}

export async function POST(req: Request) {
  const ctx = await soAdmin(req);
  if (ctx instanceof Response) return ctx;
  const { sb, uid } = ctx;
  const corpo = (await req.json().catch(() => ({}))) as { acao?: string; url?: string; texto?: string } & Publicar;

  if (corpo.acao === 'ler') {
    const r = await lerLinkFesta(corpo.url || '');
    return Response.json(r, { status: r.ok ? 200 : 422 });
  }

  if (corpo.acao === 'legenda') {
    const t = typeof corpo.texto === 'string' ? corpo.texto.trim().slice(0, 5000) : '';
    if (t.length < 10) return Response.json({ ok: false, erro: 'Cole a legenda inteira.' }, { status: 422 });
    return Response.json({ ok: true, ...lerLegenda(t) });
  }

  if (corpo.acao !== 'publicar') return Response.json({ erro: 'Ação desconhecida.' }, { status: 400 });
  const titulo = (corpo.titulo || '').trim().slice(0, 90);
  if (!titulo) return Response.json({ erro: 'Falta o nome da festa.' }, { status: 400 });
  if (!dataOk(corpo.data)) return Response.json({ erro: 'Falta a data.' }, { status: 400 });
  const avulsa = !corpo.local_id;
  if (avulsa && !(corpo.avulsa?.nome || '').trim()) return Response.json({ erro: 'Escolha a casa ou diga quem organiza a festa avulsa.' }, { status: 400 });

  type Casa = { id: string; nome: string; status: string; classificacao_lgbt: string | null };
  let casa: Casa | null = null;
  if (!avulsa) {
    const { data } = await sb.from('locais').select('id, nome, status, classificacao_lgbt').eq('id', corpo.local_id!).maybeSingle();
    if (!data) return Response.json({ erro: 'Casa não encontrada.' }, { status: 404 });
    casa = data as Casa;
  }

  const hora = horaOk(corpo.hora) ? corpo.hora! : '22:00';
  const inicio = new Date(`${corpo.data}T${hora}:00-03:00`);
  const fim = dataOk(corpo.dataFim) ? new Date(`${corpo.dataFim}T${horaOk(corpo.horaFim) ? corpo.horaFim : '05:00'}:00-03:00`) : new Date(inicio.getTime() + 6 * 36e5);
  if (fim <= inicio) return Response.json({ erro: 'O fim precisa ser depois do início.' }, { status: 400 });

  // Mesma casa (ou mesmo organizador avulso), mesmo dia → avisa antes de duplicar.
  if (!corpo.forcar) {
    const diaIni = new Date(`${corpo.data}T00:00:00-03:00`).toISOString();
    const diaFim = new Date(`${corpo.data}T23:59:59-03:00`).toISOString();
    let q = sb.from('eventos').select('id, titulo, status').gte('data_inicio', diaIni).lte('data_inicio', diaFim).neq('status', 'rejeitado').limit(3);
    q = avulsa ? q.is('local_id', null).ilike('contato_nome', (corpo.avulsa!.nome || '').trim()) : q.eq('local_id', corpo.local_id!);
    const { data: ja } = await q;
    if (ja && ja.length) return Response.json({ duplicada: ja }, { status: 409 });
  }

  const flyer = await guardarFlyer(sb, corpo);
  if ('erro' in flyer) return Response.json({ erro: flyer.erro }, { status: 422 });

  const aprovada = !avulsa && casa?.status === 'aprovado';
  const { data, error } = await sb.from('eventos').insert({
    local_id: avulsa ? null : casa!.id,
    criado_por: uid,
    tipo: 'evento',
    titulo,
    descricao: (corpo.descricao || '').trim().slice(0, 1200) || null,
    data_inicio: inicio.toISOString(),
    data_fim: fim.toISOString(),
    foto_capa_url: flyer.url,
    link_ingresso: corpo.link && linkPublico(corpo.link) ? corpo.link : null,
    entrada_centavos: typeof corpo.precoCentavos === 'number' && corpo.precoCentavos >= 0 ? corpo.precoCentavos : null,
    onde_nome: (corpo.ondeNome || '').trim().slice(0, 120) || null,
    onde_endereco: (corpo.ondeEndereco || '').trim().slice(0, 200) || null,
    classificacao_lgbt: casa?.classificacao_lgbt || null,
    contato_nome: avulsa ? (corpo.avulsa!.nome || '').trim().slice(0, 120) : null,
    contato_whatsapp: avulsa ? ((corpo.avulsa!.whatsapp || '').replace(/\D/g, '') || null) : null,
    status: aprovada ? 'aprovado' : 'pendente',
  }).select('id').single();
  if (error || !data) return Response.json({ erro: error?.message || 'Não deu para criar a festa.' }, { status: 500 });

  const dia = corpo.data!.split('-').reverse().join('/');
  const onde = aprovada
    ? [`App › Eventos, no dia ${dia} (filtro de cidade da casa)`, `Página de ${casa!.nome} › Próximas festas`, 'Destaque pago (carrossel): só se ligar em "Festas e eventos › Destaque"']
    : [avulsa ? 'Festa avulsa: ficou em Aprovações. Ao aprovar, o organizador ganha a ficha dele.' : `${casa!.nome} ainda está em análise: a festa ficou em Aprovações.`];
  return Response.json({ ok: true, id: data.id, status: aprovada ? 'aprovado' : 'pendente', onde });
}
