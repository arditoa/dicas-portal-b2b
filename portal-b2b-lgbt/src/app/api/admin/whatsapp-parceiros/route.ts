// 16/12/2026 — Portal ADM › WhatsApp dos parceiros. Só a equipe (role admin + código do autenticador).
// POST { acao: 'listar' }                          → parceiros por grupo, textos e o que já foi enviado
// POST { acao: 'senha', owner_id, trocar? }        → cria a senha provisória (dicas + 4 números) e devolve UMA vez
// POST { acao: 'marcar', owner_id, situacao, grupo } → 'enviado' | 'nao_quer' | null (desfazer)
// POST { acao: 'modelo', chave, texto }            → salva um texto (texto vazio volta ao padrão)
import { SupabaseClient, User } from '@supabase/supabase-js';
import { admin, tokenDoPedido } from '../../../../lib/mercadoPago';
import { comSenhaInicial, normalizarTelefoneBR } from '../../../../lib/parceiroAuth';
import { GRUPOS, MODELOS_PADRAO, type ChaveModelo, type Grupo, type Parceiro } from '../../../../lib/whatsappParceiros';

export const maxDuration = 60;

async function soAdmin(req: Request): Promise<{ sb: SupabaseClient; uid: string } | Response> {
  const jwt = tokenDoPedido(req);
  if (!jwt) return Response.json({ erro: 'Entre na sua conta.' }, { status: 401 });
  const sb = admin();
  const { data: u } = await sb.auth.getUser(jwt); // confere a assinatura; só depois lemos o conteúdo
  if (!u?.user) return Response.json({ erro: 'Sessão vencida. Entre de novo.' }, { status: 401 });
  let aal = '';
  try { aal = JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString('utf8')).aal; } catch { /* sem aal */ }
  const { data: p } = await sb.from('profiles').select('role').eq('id', u.user.id).maybeSingle();
  if (p?.role !== 'admin' || aal !== 'aal2') return Response.json({ erro: 'Só a equipe Dicas, com o código do autenticador.' }, { status: 403 });
  return { sb, uid: u.user.id };
}

const semTabela = (m?: string) => /whatsapp_parceiros_/.test(m || '');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function todasAsContas(sb: SupabaseClient): Promise<Map<string, User>> {
  const mapa = new Map<string, User>();
  for (let page = 1; page <= 100; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(error.message);
    data.users.forEach((u) => mapa.set(u.id, u));
    if (data.users.length < 1000) break;
  }
  return mapa;
}

// Celular no Brasil: 55 + DDD + 9 dígitos. Com 8 dígitos começando em 6–9, falta um número.
const celularOk = (t: string) => /^55[1-9]\d9\d{8}$/.test(t) || /^55[1-9]\d[2-5]\d{7}$/.test(t);
const bonito = (t: string) => {
  const n = t.startsWith('55') && t.length >= 12 ? t.slice(2) : t;
  return n.length >= 10 ? `${n.slice(0, 2)} ${n.slice(2, -4)}-${n.slice(-4)}` : n;
};
const primeiroNome = (s: string | null) => {
  const p = (s || '').trim().split(/\s+/);
  const n = /^(dra?|sr|sra)\.?$/i.test(p[0] || '') && p[1] ? `${p[0]} ${p[1]}` : p[0] || '';
  return /^[a-zà-ÿ]/.test(n) ? n[0].toUpperCase() + n.slice(1) : n;
};

type Local = {
  id: string; nome: string; owner_id: string; contato_nome: string | null; contato_telefone: string | null; foto_capa_url: string | null;
  descricao: string | null; plano_comercial: string | null; plano_comercial_status: string | null; fundador_numero: number | null;
};
type Envio = { owner_id: string; situacao: 'enviado' | 'nao_quer'; vezes: number; enviado_em: string | null };

async function listar(sb: SupabaseClient) {
  const [locais, pend, admins, envios, textos, contas] = await Promise.all([
    sb.from('locais').select('id, nome, owner_id, contato_nome, contato_telefone, foto_capa_url, descricao, plano_comercial, plano_comercial_status, fundador_numero')
      .eq('status', 'aprovado').not('owner_id', 'is', null).order('nome').limit(5000),
    sb.from('locais').select('id', { count: 'exact', head: true }).eq('status', 'pendente'),
    sb.from('profiles').select('id').eq('role', 'admin'),
    sb.from('whatsapp_parceiros_envios').select('owner_id, situacao, vezes, enviado_em'),
    sb.from('whatsapp_parceiros_modelos').select('chave, texto'),
    todasAsContas(sb),
  ]);
  if (locais.error) throw new Error(locais.error.message);
  if (admins.error) throw new Error(admins.error.message);
  const daEquipe = new Set((admins.data || []).map((a) => a.id));
  const enviados = new Map(((envios.data || []) as Envio[]).map((e) => [e.owner_id, e]));

  // Uma mensagem por pessoa, mesmo com vários locais.
  const porDono = new Map<string, Local[]>();
  for (const l of (locais.data || []) as Local[]) {
    if (daEquipe.has(l.owner_id)) continue;
    porDono.set(l.owner_id, [...(porDono.get(l.owner_id) || []), l]);
  }
  const parceiros: Parceiro[] = [];
  for (const [owner_id, ls] of porDono) {
    const conta = contas.get(owner_id);
    const loginTel = /^parceiro\.(\d+)@/.exec(conta?.email || '')?.[1] || '';
    const doContato = ls.map((l) => normalizarTelefoneBR(l.contato_telefone || '')).find(Boolean) || '';
    const telefone = doContato || loginTel;
    const semFoto = ls.some((l) => !l.foto_capa_url?.trim());
    const semDescricao = ls.some((l) => !l.descricao?.trim());
    const fundador = ls.some((l) => l.fundador_numero != null || (l.plano_comercial === 'fundador' && (l.plano_comercial_status ?? 'ativo') === 'ativo'));
    const grupo: Grupo = fundador ? 'fundador' : semFoto ? 'sem_foto' : semDescricao ? 'sem_descricao' : 'completa';
    const nomes = ls.map((l) => l.nome.trim());
    const e = enviados.get(owner_id);
    parceiros.push({
      owner_id,
      nome: nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}` : nomes[0],
      locais: ls.map((l) => ({ id: l.id, nome: l.nome.trim() })),
      contato: primeiroNome(ls.find((l) => l.contato_nome?.trim())?.contato_nome ?? null),
      telefone,
      // O login por WhatsApp também precisa estar certo, senão a pessoa não consegue entrar.
      telefoneOk: celularOk(telefone) && (!loginTel || celularOk(loginTel)),
      login: loginTel ? bonito(loginTel) : conta?.email || '',
      grupo,
      faltas: [semFoto && 'foto de capa', semDescricao && 'descrição'].filter(Boolean) as string[],
      primeiroAcesso: !!loginTel && conta?.user_metadata?.senha_trocada !== true,
      ultimoAcesso: conta?.last_sign_in_at || null,
      situacao: e?.situacao ?? null,
      vezes: e?.vezes ?? 0,
      enviadoEm: e?.enviado_em ?? null,
    });
  }
  const modelos = { ...MODELOS_PADRAO };
  for (const m of textos.data || []) if (m.chave in modelos) modelos[m.chave as ChaveModelo] = m.texto;
  return { parceiros, modelos, pendentes: pend.count ?? 0, semBanco: !!(envios.error || textos.error) };
}

export async function POST(req: Request) {
  try {
    const q = await soAdmin(req);
    if (q instanceof Response) return q;
    const { sb, uid } = q;
    const b = await req.json().catch(() => ({}));

    if (b.acao === 'listar') return Response.json(await listar(sb), { headers: { 'Cache-Control': 'no-store' } });

    if (b.acao === 'modelo') {
      if (typeof b.chave !== 'string' || !Object.hasOwn(MODELOS_PADRAO, b.chave)) return Response.json({ erro: 'Texto desconhecido.' }, { status: 400 });
      const texto = String(b.texto ?? '').trim();
      if (texto.length > 3000) return Response.json({ erro: 'Texto grande demais.' }, { status: 400 });
      if (texto && b.chave === 'primeiro_acesso' && !(texto.includes('{login}') && texto.includes('{senha}'))) {
        return Response.json({ erro: 'Este texto precisa ter {login} e {senha}.' }, { status: 400 });
      }
      const { error } = texto
        ? await sb.from('whatsapp_parceiros_modelos').upsert({ chave: b.chave, texto, atualizado_em: new Date().toISOString(), atualizado_por: uid })
        : await sb.from('whatsapp_parceiros_modelos').delete().eq('chave', b.chave);
      if (error) return Response.json({ erro: semTabela(error.message) ? 'Falta rodar o SQL 195 no Supabase.' : error.message }, { status: 500 });
      return Response.json({ ok: true, texto: texto || MODELOS_PADRAO[b.chave as ChaveModelo] });
    }

    // Daqui para baixo, sempre sobre um parceiro aprovado que não seja da equipe.
    const owner = String(b.owner_id || '');
    if (!UUID.test(owner)) return Response.json({ erro: 'Parceiro inválido.' }, { status: 400 });
    const [{ data: perfil, error: e1 }, { count, error: e2 }] = await Promise.all([
      sb.from('profiles').select('role').eq('id', owner).maybeSingle(),
      sb.from('locais').select('id', { count: 'exact', head: true }).eq('owner_id', owner).eq('status', 'aprovado'),
    ]);
    if (e1 || e2) return Response.json({ erro: 'Não deu para conferir o parceiro. Tente de novo.' }, { status: 500 });
    if (!perfil || !count) return Response.json({ erro: 'Este parceiro não tem local aprovado.' }, { status: 404 });
    if (perfil.role === 'admin') return Response.json({ erro: 'Esta conta é da equipe: a senha não muda por aqui.' }, { status: 403 });

    if (b.acao === 'senha') {
      const { data: c, error } = await sb.auth.admin.getUserById(owner);
      if (error || !c?.user) return Response.json({ erro: 'Conta não encontrada.' }, { status: 404 });
      if (!/^parceiro\.\d+@/.test(c.user.email || '')) return Response.json({ erro: 'Esta conta entra por e-mail: use "Esqueci minha senha".' }, { status: 400 });
      // Quem já criou a própria senha só recebe outra quando pede.
      if (c.user.user_metadata?.senha_trocada === true && b.trocar !== true) {
        return Response.json({ erro: 'Este parceiro já criou a própria senha. Atualize a página.' }, { status: 409 });
      }
      const r = await comSenhaInicial((password) =>
        sb.auth.admin.updateUserById(owner, { password, email_confirm: true, user_metadata: { senha_trocada: false } }));
      if (r.error) return Response.json({ erro: r.error.message }, { status: 500 });
      return Response.json({ senha: r.senha }, { headers: { 'Cache-Control': 'no-store' } });
    }

    if (b.acao === 'marcar') {
      if (b.situacao === null) {
        const { error } = await sb.from('whatsapp_parceiros_envios').delete().eq('owner_id', owner);
        if (error) return Response.json({ erro: semTabela(error.message) ? 'Falta rodar o SQL 195 no Supabase.' : error.message }, { status: 500 });
        return Response.json({ ok: true, situacao: null, vezes: 0, enviadoEm: null });
      }
      if (b.situacao !== 'enviado' && b.situacao !== 'nao_quer') return Response.json({ erro: 'Situação inválida.' }, { status: 400 });
      const { data: antes } = await sb.from('whatsapp_parceiros_envios').select('vezes, enviado_em').eq('owner_id', owner).maybeSingle();
      const envio = b.situacao === 'enviado';
      const linha = {
        owner_id: owner, situacao: b.situacao, grupo: GRUPOS.some((g) => g.id === b.grupo) ? b.grupo : null,
        vezes: (antes?.vezes ?? 0) + (envio ? 1 : 0), enviado_em: envio ? new Date().toISOString() : antes?.enviado_em ?? null, enviado_por: uid,
      };
      const { error } = await sb.from('whatsapp_parceiros_envios').upsert(linha);
      if (error) return Response.json({ erro: semTabela(error.message) ? 'Falta rodar o SQL 195 no Supabase.' : error.message }, { status: 500 });
      return Response.json({ ok: true, situacao: linha.situacao, vezes: linha.vezes, enviadoEm: linha.enviado_em });
    }
    return Response.json({ erro: 'Ação desconhecida.' }, { status: 400 });
  } catch (e) {
    console.error('[whatsapp-parceiros]', e instanceof Error ? e.message : 'erro');
    return Response.json({ erro: 'Não deu certo agora. Tente de novo.' }, { status: 500 });
  }
}
