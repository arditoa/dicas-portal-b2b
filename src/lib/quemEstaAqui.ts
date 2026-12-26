// 26/12/2026 — "Quem está aqui agora" (fase 2a, migração 198). Tudo pelo banco, por funções que nunca devolvem
// nome, idade ou id de outra pessoa: só o id opaco da sessão. Fotos no balde PRIVADO fotos-visivel, nome aleatório.
// Liberado só em casa com a chave ligada (Modo equipe) ou para contas da equipe (teste).
import { supabase } from './supabase';
import { minhaPosicao } from './seguranca';

export const VERSAO_TEXTO = 'v1-2026-12';
export type FotoModo = 'foto' | 'so_conexao' | 'avatar';
export type Vibe = 'dancar' | 'curtindo' | 'conhecer' | 'solteira_aberta' | 'com_amigas' | 'casal';
export const VIBES: { k: Vibe; t: string; e: string }[] = [
  { k: 'dancar', t: 'Quero dançar', e: '💃' },
  { k: 'curtindo', t: 'Só curtindo', e: '🍹' },
  { k: 'conhecer', t: 'Conhecer gente', e: '👋' },
  { k: 'solteira_aberta', t: 'Solteira(o) e aberta(o)', e: '💘' },
  { k: 'com_amigas', t: 'Com as amigas', e: '👯' },
  { k: 'casal', t: 'Viemos em casal', e: '💑' },
];
export const MOTIVOS: { k: string; t: string }[] = [
  { k: 'assedio', t: 'Assédio ou insistência' }, { k: 'foto_falsa', t: 'Foto falsa' }, { k: 'menor_de_idade', t: 'Parece menor de idade' },
  { k: 'ofensa', t: 'Ofensa ou preconceito' }, { k: 'spam', t: 'Propaganda ou golpe' }, { k: 'outro', t: 'Outro motivo' },
];

export type Status = { liberado: boolean; precisaConta?: boolean; equipe?: boolean; visiveis?: number; minha_sessao?: string | null; visivel_em_outra?: boolean };
export type Pessoa = { sessao_id: string; foto_path: string | null; vibe: Vibe; grupo: number; chegou_em: string; eu_acenei: boolean; conexao_id: string | null; url?: string | null };
export type Conversa = { conexao_id: string; casa: string; foto_outro: string | null; ativa: boolean; expira_em: string; eu_salvei: boolean; salva: boolean };
export type Mensagem = { id: string; minha: boolean; texto: string; criada_em: string };

const erro = (e: any, padrao: string) => {
  const m: string = e?.message || '';
  if (/function .* does not exist|Could not find the function/i.test(m)) return 'Esta função ainda não está ligada. Tente mais tarde.';
  return m || padrao;
};

export async function statusDaCasa(localId: string): Promise<Status> {
  // 26/12/2026 — sem conta, a função do banco não responde: aí olha só se a casa está ligada e pede para entrar.
  const { data: sessao } = await supabase.auth.getSession();
  if (sessao.session) {
    const { data, error } = await supabase.rpc('quem_esta_aqui_status', { p_local: localId });
    if (!error && data) return data as Status;
  }
  const { data: l } = await (supabase.from('locais') as any).select('quem_esta_aqui_ativo').eq('id', localId).maybeSingle();
  return l?.quem_esta_aqui_ativo ? { liberado: true, precisaConta: !sessao.session } : { liberado: false };
}

/** Sobe a foto (já reduzida) com nome aleatório e devolve o caminho no balde. */
export async function subirFoto(uri: string): Promise<string> {
  const buf = await (await fetch(uri)).arrayBuffer();
  if (buf.byteLength > 6 * 1024 * 1024) throw new Error('A foto passou de 6 MB. Escolha outra.');
  const aleatorio = `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
  const caminho = `${aleatorio}.jpg`;
  const up = await supabase.storage.from('fotos-visivel').upload(caminho, buf, { contentType: 'image/jpeg', upsert: false });
  if (up.error) throw new Error('Não deu para enviar a foto agora. Tente de novo.');
  return caminho;
}

export async function ligar(p: { localId: string; fotoModo: FotoModo; fotoPath: string | null; vibe: Vibe; grupo: number }): Promise<string> {
  const pos = await minhaPosicao(true);
  const { data, error } = await supabase.rpc('ligar_modo_visivel', {
    p_local: p.localId, p_lat: pos?.lat ?? null, p_lng: pos?.lng ?? null,
    p_foto_modo: p.fotoModo, p_foto_path: p.fotoPath, p_vibe: p.vibe, p_grupo: p.grupo, p_versao_texto: VERSAO_TEXTO,
  });
  if (error) throw new Error(erro(error, 'Não deu para ligar agora.'));
  return data as string;
}

export async function sumirAgora() {
  const { error } = await supabase.rpc('sumir_agora');
  if (error) throw new Error(erro(error, 'Não deu agora. Tente de novo.'));
}

/** Gera links temporários (1 h) só para as fotos que o banco deixou ver. */
async function comUrls<T extends { url?: string | null }>(lista: T[], caminho: (x: T) => string | null): Promise<T[]> {
  const paths = Array.from(new Set(lista.map(caminho).filter(Boolean) as string[]));
  if (!paths.length) return lista;
  const { data } = await supabase.storage.from('fotos-visivel').createSignedUrls(paths, 3600);
  const mapa = new Map((data || []).filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]));
  return lista.map((x) => ({ ...x, url: caminho(x) ? mapa.get(caminho(x) as string) || null : null }));
}

export async function listar(localId: string): Promise<Pessoa[]> {
  const { data, error } = await supabase.rpc('listar_visiveis', { p_local: localId });
  if (error) throw new Error(erro(error, 'Não deu para carregar.'));
  return comUrls((data || []) as Pessoa[], (p) => p.foto_path);
}

export async function acenar(sessaoId: string): Promise<{ status: 'acenado' | 'conexao'; conexao_id?: string }> {
  const { data, error } = await supabase.rpc('acenar', { p_para: sessaoId });
  if (error) throw new Error(erro(error, 'Não deu para acenar agora.'));
  return data as { status: 'acenado' | 'conexao'; conexao_id?: string };
}

export async function minhaFoto(path: string | null): Promise<string | null> {
  if (!path) return null;
  const { data } = await supabase.storage.from('fotos-visivel').createSignedUrl(path, 3600);
  return data?.signedUrl || null;
}

export async function conversa(conexaoId: string): Promise<(Conversa & { url?: string | null }) | null> {
  const { data, error } = await supabase.rpc('minha_conexao', { p_conexao: conexaoId });
  if (error || !data?.[0]) return null;
  const [c] = await comUrls([data[0] as Conversa & { url?: string | null }], (x) => x.foto_outro);
  return c;
}
export async function mensagens(conexaoId: string): Promise<Mensagem[]> {
  const { data, error } = await supabase.rpc('listar_mensagens', { p_conexao: conexaoId });
  if (error) throw new Error(erro(error, 'Não deu para carregar a conversa.'));
  return (data || []) as Mensagem[];
}
export async function enviar(conexaoId: string, texto: string) {
  const { error } = await supabase.rpc('enviar_mensagem', { p_conexao: conexaoId, p_texto: texto });
  if (error) throw new Error(erro(error, 'Não deu para enviar.'));
}
export async function salvarContato(conexaoId: string) {
  const { error } = await supabase.rpc('salvar_conexao', { p_conexao: conexaoId });
  if (error) throw new Error(erro(error, 'Não deu para salvar.'));
}
export async function bloquear(alvo: { sessao?: string; conexao?: string }) {
  const { error } = await supabase.rpc('bloquear_pessoa', { p_sessao: alvo.sessao ?? null, p_conexao: alvo.conexao ?? null });
  if (error) throw new Error(erro(error, 'Não deu para bloquear.'));
}
export async function denunciar(alvo: { sessao?: string; conexao?: string }, motivo: string, detalhe = '') {
  const { error } = await supabase.rpc('denunciar_pessoa', { p_motivo: motivo, p_detalhe: detalhe, p_sessao: alvo.sessao ?? null, p_conexao: alvo.conexao ?? null });
  if (error) throw new Error(erro(error, 'Não deu para denunciar.'));
}

export const chegouAgora = (iso: string) => Date.now() - new Date(iso).getTime() < 15 * 60 * 1000;
export const vibeDe = (k: string) => VIBES.find((v) => v.k === k) || VIBES[1];

/** Conversas com mensagem que eu ainda não li (migração 199): { conexao_id: quantas }. */
export async function novidades(): Promise<Record<string, number>> {
  const { data, error } = await supabase.rpc('minhas_novidades');
  if (error || !data) return {};
  return Object.fromEntries((data as { conexao_id: string; novas: number }[]).map((x) => [x.conexao_id, x.novas]));
}
export async function marcarLida(conexaoId: string) {
  await supabase.rpc('marcar_conversa_lida', { p_conexao: conexaoId });
}
