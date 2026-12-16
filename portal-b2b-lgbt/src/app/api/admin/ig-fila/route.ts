// 12/12/2026 — Portal ADM › Instagram das casas. Só administradores (profiles.role = 'admin').
// GET  /api/admin/ig-fila?festa=1&esperando=1&todos=0&cidade=São Paulo
//      → casas conectadas, agrupáveis por cidade, cada uma com os posts da fila (ig_posts_fila).
// POST /api/admin/ig-fila  { acao: 'subir', itens: [{ local, post, destino, titulo, data, hora }] }
//      { acao: 'ignorar', itens: [{ local, post }] }   { acao: 'sincronizar', locais?: [id] }
// Regras: só sobe se a casa deixou (ig_contas.equipe_pode_subir). Agenda do bar sobe direto; festa entra como
// aprovada se a casa já está aprovada (senão fica pendente, na fila de Aprovações). Marca "por: equipe" e a casa
// vê o aviso no Início do app (migração 189).
import { admin, tokenDoPedido } from '../../../../lib/mercadoPago';
import { tokenIgDaCasa } from '../../../../lib/instagram';
import { hojeSP, puxarFlyer, sincronizarCasa } from '../../../../lib/igFila';
import { ehIdDeFonte, flyerDaFonte, sincronizarFontes } from '../../../../lib/fontesIngresso';
import { recursosDaLocal } from '../../../../lib/parceiro';
import { SupabaseClient } from '@supabase/supabase-js';

export const maxDuration = 60;

async function soAdmin(req: Request): Promise<SupabaseClient | Response> {
  const jwt = tokenDoPedido(req);
  if (!jwt) return Response.json({ erro: 'Entre na sua conta.' }, { status: 401 });
  const sb = admin();
  const { data: u } = await sb.auth.getUser(jwt);
  if (!u?.user) return Response.json({ erro: 'Sessão vencida. Entre de novo.' }, { status: 401 });
  const { data: p } = await sb.from('profiles').select('role').eq('id', u.user.id).maybeSingle();
  if (p?.role !== 'admin') return Response.json({ erro: 'Só a equipe Dicas.' }, { status: 403 });
  return sb;
}

type Linha = {
  local_id: string; post_id: string; link: string | null; imagem: string | null; legenda: string | null; tipo: string | null;
  postado_em: string | null; nota: number; parece_festa: boolean; titulo: string | null; data_evento: string | null; hora: string | null;
  status: string; destino: string | null; por: string | null; atualizado_em: string;
};

export async function GET(req: Request) {
  const sb = await soAdmin(req);
  if (sb instanceof Response) return sb;
  const q = new URL(req.url).searchParams;
  const soFesta = q.get('festa') === '1';
  const soEsperando = q.get('esperando') === '1';
  const todos = q.get('todos') === '1'; // inclui subidos e ignorados
  const cidade = (q.get('cidade') || '').trim();
  const hoje = hojeSP();

  const { data: contas, error: eC } = await sb.from('ig_contas').select('local_id, username, expira_em, equipe_pode_subir, sincronizado_em, sincronizado_erro');
  if (eC) return Response.json({ erro: 'Rode as migrações 188 e 189 no Supabase.' }, { status: 500 });
  // 14/12/2026: casas que só conectaram Shotgun/Sympla (sem Instagram) também entram na fila da equipe.
  const { data: fontes } = await sb.from('fontes_ingresso').select('local_id, plataforma, sincronizado_em, sincronizado_erro');
  const soFonte = Array.from(new Set((fontes || []).map((f) => f.local_id as string))).filter((id) => !(contas || []).some((c) => c.local_id === id));
  const contasTodas = [...(contas || []), ...soFonte.map((id) => ({ local_id: id, username: null, expira_em: null, equipe_pode_subir: false, sincronizado_em: null, sincronizado_erro: null }))];
  const plataformasDa = (id: string) => (fontes || []).filter((f) => f.local_id === id).map((f) => f.plataforma as string);
  const ids = contasTodas.map((c) => c.local_id as string);
  if (!ids.length) return Response.json({ casas: [], cidades: [] });

  const { data: locais } = await sb.from('locais').select('id, nome, cidade, categoria, subcategoria, status, plano_comercial, plano_comercial_status').in('id', ids);
  const porLocal = new Map((locais || []).map((l) => [l.id as string, l]));

  let fq = sb.from('ig_posts_fila')
    .select('local_id, post_id, link, imagem, legenda, tipo, postado_em, nota, parece_festa, titulo, data_evento, hora, status, destino, por, atualizado_em')
    .in('local_id', ids).order('postado_em', { ascending: false }).limit(1500);
  if (!todos) fq = fq.eq('status', 'novo');
  if (soFesta) fq = fq.eq('parece_festa', true);
  const { data: fila, error: eF } = await fq;
  if (eF) return Response.json({ erro: 'Rode as migrações 188 e 189 no Supabase.' }, { status: 500 });

  const postsPorCasa = new Map<string, Linha[]>();
  for (const r of (fila || []) as Linha[]) {
    // Festa que já passou não interessa mais (só aparece em "Mostrar subidos e ignorados").
    if (!todos && r.data_evento && r.data_evento < hoje) continue;
    const l = postsPorCasa.get(r.local_id) || [];
    l.push(r);
    postsPorCasa.set(r.local_id, l);
  }

  const casas = contasTodas.map((c) => {
    const l = porLocal.get(c.local_id as string);
    const posts = postsPorCasa.get(c.local_id as string) || [];
    const recursos = l ? recursosDaLocal({ categoria: l.categoria as string, subcategoria: l.subcategoria as string | null }) : null;
    const destinoSugerido = recursos?.agenda ? 'agenda' : 'festa';
    const esperando = posts.filter((p) => p.status === 'novo' && p.parece_festa && (!p.data_evento || p.data_evento >= hoje)).length;
    return {
      local_id: c.local_id, nome: (l?.nome as string) || '(casa sem nome)', cidade: (l?.cidade as string) || 'Sem cidade',
      categoria: (l?.categoria as string) || '', plano: (l?.plano_comercial as string) || 'freemium', aprovada: l?.status === 'aprovado',
      username: c.username, fontes: plataformasDa(c.local_id as string), equipe_pode_subir: c.equipe_pode_subir !== false,
      vencido: !!c.expira_em && new Date(c.expira_em as string).getTime() < Date.now(),
      sincronizado_em: c.sincronizado_em, sincronizado_erro: c.sincronizado_erro,
      pode_agenda: !!recursos?.agenda, pode_festa: !!recursos?.eventos, destino_sugerido: destinoSugerido, esperando,
      posts: posts.map((p) => ({ ...p, destino_sugerido: p.destino || destinoSugerido })),
    };
  })
    .filter((c) => !cidade || c.cidade === cidade)
    .filter((c) => !soEsperando || c.esperando > 0)
    .sort((a, b) => a.cidade.localeCompare(b.cidade) || b.esperando - a.esperando || a.nome.localeCompare(b.nome));

  const cidades = Array.from(new Set((locais || []).map((l) => (l.cidade as string) || 'Sem cidade'))).sort();
  return Response.json({ casas, cidades });
}

type Item = { local: string; post: string; destino?: 'agenda' | 'festa'; titulo?: string; data?: string; hora?: string | null };
const dataOk = (d?: string) => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d);
const horaOk = (h?: string | null) => !h || /^\d{2}:\d{2}$/.test(h);

async function subirUm(sb: SupabaseClient, it: Item): Promise<{ ok: true; ref: string; destino: string; aviso?: string } | { ok: false; erro: string }> {
  const deFonte = ehIdDeFonte(it.post || '');
  if (!it.local || !(deFonte || /^\d+$/.test(it.post || ''))) return { ok: false, erro: 'Post inválido.' };
  if (it.destino !== 'agenda' && it.destino !== 'festa') return { ok: false, erro: 'Escolha Agenda ou Festa.' };
  if (!dataOk(it.data)) return { ok: false, erro: 'Falta a data.' };
  if (!horaOk(it.hora)) return { ok: false, erro: 'Hora no formato 23:00.' };
  const { data: c } = await sb.from('ig_contas').select('equipe_pode_subir').eq('local_id', it.local).maybeSingle();
  if (!c) return { ok: false, erro: deFonte ? 'Sem autorização da casa: só sobe por ela quem conectou o Instagram e deixou "Dicas sobe se eu esquecer".' : 'Instagram desconectado.' };
  if (c.equipe_pode_subir === false) return { ok: false, erro: 'A casa desligou "Deixar o Dicas subir".' };
  const { data: fila } = await sb.from('ig_posts_fila').select('status, link, legenda, titulo').eq('local_id', it.local).eq('post_id', it.post).maybeSingle();
  if (fila?.status === 'subido') return { ok: false, erro: 'Já foi subido.' };
  let f: { url: string; legenda: string };
  if (deFonte) {
    const ff = await flyerDaFonte(sb, it.local, it.post);
    if ('erro' in ff) return { ok: false, erro: ff.erro };
    f = ff;
  } else {
    const conta = await tokenIgDaCasa(sb, it.local);
    if (!conta) return { ok: false, erro: 'Conexão vencida: a casa precisa reconectar.' };
    const pf = await puxarFlyer(sb, conta, it.local, it.post);
    if ('erro' in pf) return { ok: false, erro: pf.erro };
    f = pf;
  }

  const titulo = (it.titulo || fila?.titulo || '').trim().slice(0, 90) || 'Programação do dia';
  const descricao = ((fila?.legenda as string) || f.legenda || '').slice(0, 1200) || null;
  const link = (fila?.link as string) || null;
  let ref: string;
  let aviso: string | undefined;

  if (it.destino === 'agenda') {
    const [a, m, d] = it.data!.split('-').map(Number);
    const diaSemana = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
    const campos = { titulo, horario: it.hora || null, descricao, foto_url: f.url, link, ativo: true };
    const { data: ja } = await sb.from('agenda_semanal').select('id').eq('local_id', it.local).eq('tipo', 'dia').eq('data', it.data).limit(1);
    if (ja && ja[0]) {
      const { error } = await sb.from('agenda_semanal').update(campos).eq('id', ja[0].id);
      if (error) return { ok: false, erro: error.message };
      ref = ja[0].id as string;
      aviso = 'Já havia agenda neste dia: foi atualizada.';
    } else {
      const { data, error } = await sb.from('agenda_semanal').insert({ local_id: it.local, tipo: 'dia', dia_semana: diaSemana, data: it.data, ...campos }).select('id').single();
      if (error || !data) return { ok: false, erro: error?.message || 'Não subiu na agenda.' };
      ref = data.id as string;
    }
  } else {
    const { data: l } = await sb.from('locais').select('status, classificacao_lgbt').eq('id', it.local).maybeSingle();
    const hora = it.hora || '22:00';
    if (!it.hora) aviso = 'Sem hora na legenda: entrou às 22:00. Confira.';
    const inicio = new Date(`${it.data}T${hora}:00-03:00`);
    const fim = new Date(inicio.getTime() + 6 * 36e5);
    const aprovada = l?.status === 'aprovado';
    const { data, error } = await sb.from('eventos').insert({
      local_id: it.local, titulo, descricao, data_inicio: inicio.toISOString(), data_fim: fim.toISOString(),
      foto_capa_url: f.url, link_ingresso: deFonte ? ((fila?.link as string) || null) : null, classificacao_lgbt: l?.classificacao_lgbt || null,
      status: aprovada ? 'aprovado' : 'pendente',
    }).select('id').single();
    if (error || !data) return { ok: false, erro: error?.message || 'Não subiu a festa.' };
    ref = data.id as string;
    if (!aprovada) aviso = [aviso, 'Casa ainda em análise: a festa ficou em Aprovações.'].filter(Boolean).join(' ');
  }

  await sb.from('ig_posts_fila').upsert({
    local_id: it.local, post_id: it.post, status: 'subido', destino: it.destino, ref_id: ref, por: 'equipe',
    titulo, data_evento: it.data, hora: it.hora || null, casa_viu_em: null, atualizado_em: new Date().toISOString(),
  }, { onConflict: 'local_id,post_id' });
  return { ok: true, ref, destino: it.destino, aviso };
}

export async function POST(req: Request) {
  const sb = await soAdmin(req);
  if (sb instanceof Response) return sb;
  const corpo = (await req.json().catch(() => ({}))) as { acao?: string; itens?: Item[]; locais?: string[] };
  const itens = (corpo.itens || []).slice(0, 40);

  if (corpo.acao === 'subir') {
    const resultados = [];
    for (const it of itens) resultados.push({ local: it.local, post: it.post, ...(await subirUm(sb, it).catch((e) => ({ ok: false as const, erro: (e as Error).message }))) });
    return Response.json({ resultados });
  }
  if (corpo.acao === 'ignorar') {
    for (const it of itens) {
      await sb.from('ig_posts_fila').update({ status: 'ignorado', por: 'equipe', atualizado_em: new Date().toISOString() })
        .eq('local_id', it.local).eq('post_id', it.post).eq('status', 'novo');
    }
    return Response.json({ ok: true });
  }
  if (corpo.acao === 'sincronizar') {
    let alvos = corpo.locais || [];
    if (!alvos.length) {
      const { data } = await sb.from('ig_contas').select('local_id');
      const { data: fs } = await sb.from('fontes_ingresso').select('local_id');
      alvos = Array.from(new Set([...(data || []), ...(fs || [])].map((d) => d.local_id as string)));
    }
    const resultados = [];
    for (const local of alvos.slice(0, 40)) {
      const r = await sincronizarCasa(sb, local).catch((e) => ({ ok: false, erro: (e as Error).message }));
      await sincronizarFontes(sb, local).catch(() => null); // Shotgun/Sympla da casa, se houver
      resultados.push({ local, ...r });
    }
    return Response.json({ resultados });
  }
  return Response.json({ erro: 'Ação desconhecida.' }, { status: 400 });
}
