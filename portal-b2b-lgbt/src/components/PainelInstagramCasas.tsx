'use client';
// 12/12/2026 — /admin › Instagram das casas (migrações 188/189).
// Fila imediata dos posts que as casas conectadas publicaram. A equipe Dicas marca com o tick e sobe no lugar da casa
// (Agenda do bar ou Festa), só quando a casa deixou ("Deixar o Dicas subir meus eventos se eu esquecer").
// A casa vê no Início do app o aviso "A equipe Dicas subiu…".
import { AlertTriangle, Check, ExternalLink, Instagram, Link2, Loader2, RefreshCw, Upload, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import ConectarCasaAdm from './ConectarCasaAdm';

type Post = {
  local_id: string; post_id: string; link: string | null; imagem: string | null; legenda: string | null; tipo: string | null;
  postado_em: string | null; nota: number; parece_festa: boolean; titulo: string | null; data_evento: string | null; hora: string | null;
  status: 'novo' | 'subido' | 'ignorado'; destino: 'agenda' | 'festa' | null; por: 'casa' | 'equipe' | null; destino_sugerido: 'agenda' | 'festa';
};
type Casa = {
  local_id: string; nome: string; cidade: string; categoria: string; plano: string; aprovada: boolean; username: string | null;
  fontes?: string[]; equipe_pode_subir: boolean; vencido: boolean; sincronizado_em: string | null; sincronizado_erro: string | null;
  pode_agenda: boolean; pode_festa: boolean; destino_sugerido: 'agenda' | 'festa'; esperando: number; posts: Post[];
};
type Edicao = { destino: 'agenda' | 'festa'; titulo: string; data: string; hora: string };
type Resultado = { local: string; post: string; ok: boolean; erro?: string; aviso?: string };

const chave = (p: { local_id: string; post_id: string }) => `${p.local_id}:${p.post_id}`;
const campo = 'bg-[#0D0C14] border border-[#2A2937] rounded-lg px-2 py-1.5 text-xs text-white w-full';
const PLANO: Record<string, string> = { fundador: 'Fundador', premium: 'Premium', intermediario: 'Intermediário', freemium: 'Grátis' };
const dataBR = (d: string | null) => (d ? d.split('-').reverse().slice(0, 2).join('/') : '');
const haQuanto = (iso: string | null) => {
  if (!iso) return 'nunca';
  const h = Math.round((Date.now() - new Date(iso).getTime()) / 36e5);
  return h < 1 ? 'agora há pouco' : h < 24 ? `há ${h} h` : `há ${Math.round(h / 24)} d`;
};

async function api(metodo: 'GET' | 'POST', qs: string, corpo?: unknown) {
  const { data } = await supabase.auth.getSession();
  const r = await fetch(`/api/admin/ig-fila${qs}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${data.session?.access_token || ''}`, ...(corpo ? { 'content-type': 'application/json' } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || 'Não deu agora.');
  return j;
}

export default function PainelInstagramCasas() {
  const [casas, setCasas] = useState<Casa[]>([]);
  const [cidades, setCidades] = useState<string[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [soFesta, setSoFesta] = useState(true);
  const [soEsperando, setSoEsperando] = useState(false);
  const [todos, setTodos] = useState(false);
  const [cidade, setCidade] = useState('');
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [edicoes, setEdicoes] = useState<Record<string, Edicao>>({});
  const [ocupado, setOcupado] = useState<'' | 'subir' | 'ignorar' | 'sinc'>('');
  const [resultados, setResultados] = useState<Resultado[]>([]);
  const [conectando, setConectando] = useState(false);

  const carregar = useCallback(async () => {
    setCarregando(true); setErro('');
    try {
      const qs = `?festa=${soFesta ? 1 : 0}&esperando=${soEsperando ? 1 : 0}&todos=${todos ? 1 : 0}${cidade ? `&cidade=${encodeURIComponent(cidade)}` : ''}`;
      const j = await api('GET', qs);
      setCasas(j.casas || []); setCidades(j.cidades || []);
      setMarcados(new Set());
    } catch (e) { setErro((e as Error).message); }
    setCarregando(false);
  }, [soFesta, soEsperando, todos, cidade]);
  useEffect(() => { void carregar(); }, [carregar]);

  const posts = useMemo(() => casas.flatMap((c) => c.posts), [casas]);
  const casaDe = useMemo(() => new Map(casas.map((c) => [c.local_id, c])), [casas]);
  const edicao = (p: Post): Edicao => edicoes[chave(p)] || { destino: p.destino_sugerido, titulo: p.titulo || '', data: p.data_evento || '', hora: p.hora || '' };
  const mudar = (p: Post, e: Partial<Edicao>) => setEdicoes((x) => ({ ...x, [chave(p)]: { ...edicao(p), ...e } }));
  const podeMarcar = (p: Post) => p.status === 'novo' && !!casaDe.get(p.local_id)?.equipe_pode_subir && !casaDe.get(p.local_id)?.vencido;
  const alternar = (p: Post) => setMarcados((s) => { const n = new Set(s); if (n.has(chave(p))) n.delete(chave(p)); else n.add(chave(p)); return n; });
  const marcarCasa = (c: Casa, sim: boolean) => setMarcados((s) => { const n = new Set(s); c.posts.filter(podeMarcar).forEach((p) => (sim ? n.add(chave(p)) : n.delete(chave(p)))); return n; });
  const selecionados = posts.filter((p) => marcados.has(chave(p)));
  const semData = selecionados.filter((p) => !edicao(p).data);

  const subir = async () => {
    if (!selecionados.length) return;
    if (semData.length) return setErro(`${semData.length} post(s) sem data. Preencha a data antes de subir.`);
    setOcupado('subir'); setErro(''); setResultados([]);
    try {
      const itens = selecionados.map((p) => { const e = edicao(p); return { local: p.local_id, post: p.post_id, destino: e.destino, titulo: e.titulo, data: e.data, hora: e.hora || null }; });
      const j = await api('POST', '', { acao: 'subir', itens });
      setResultados(j.resultados || []);
      await carregar();
    } catch (e) { setErro((e as Error).message); }
    setOcupado('');
  };
  const ignorar = async () => {
    if (!selecionados.length) return;
    setOcupado('ignorar'); setErro('');
    try { await api('POST', '', { acao: 'ignorar', itens: selecionados.map((p) => ({ local: p.local_id, post: p.post_id })) }); await carregar(); }
    catch (e) { setErro((e as Error).message); }
    setOcupado('');
  };
  const sincronizar = async (locais?: string[]) => {
    setOcupado('sinc'); setErro('');
    try { await api('POST', '', { acao: 'sincronizar', locais }); await carregar(); }
    catch (e) { setErro((e as Error).message); }
    setOcupado('');
  };

  const porCidade = useMemo(() => {
    const m = new Map<string, Casa[]>();
    for (const c of casas) m.set(c.cidade, [...(m.get(c.cidade) || []), c]);
    return Array.from(m.entries());
  }, [casas]);
  const nomeDoPost = (r: Resultado) => { const c = casaDe.get(r.local); return c ? c.nome : r.local; };

  return (
    <div className="flex flex-col gap-4 max-w-6xl">
      {conectando && <ConectarCasaAdm aoFechar={() => setConectando(false)} aoMudar={() => void carregar()} />}
      {/* Filtros e ações */}
      <section className="bg-[#161520] border border-[#232230] rounded-2xl p-4 flex flex-wrap items-center gap-3 sticky top-0 z-10">
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={soFesta} onChange={(e) => setSoFesta(e.target.checked)} /> Só “parece festa”</label>
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={soEsperando} onChange={(e) => setSoEsperando(e.target.checked)} /> Só casas com festa esperando</label>
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={todos} onChange={(e) => setTodos(e.target.checked)} /> Mostrar subidos e ignorados</label>
        <select className={`${campo} !w-44`} value={cidade} onChange={(e) => setCidade(e.target.value)}>
          <option value="">Todas as cidades</option>
          {cidades.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <div className="flex-1" />
        <button onClick={() => setConectando(true)} className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg border border-[#2A2937] hover:border-[#E1306C]">
          <Link2 size={14} /> Conectar casa
        </button>
        <button onClick={() => sincronizar()} disabled={!!ocupado} className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg border border-[#2A2937] hover:border-[#E1306C] disabled:opacity-50">
          {ocupado === 'sinc' ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} Ler Instagram de todas
        </button>
        <button onClick={ignorar} disabled={!selecionados.length || !!ocupado} className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg border border-[#2A2937] hover:border-[#FF6B6B] disabled:opacity-40">
          <X size={14} /> Não é festa ({selecionados.length})
        </button>
        <button onClick={subir} disabled={!selecionados.length || !!ocupado} className="flex items-center gap-1.5 text-xs font-bold px-4 py-2 rounded-lg bg-[#E1306C] disabled:opacity-40">
          {ocupado === 'subir' ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} Subir selecionados ({selecionados.length})
        </button>
      </section>

      {erro && <p className="text-sm text-[#FF6B6B]">{erro}</p>}
      {resultados.length > 0 && (
        <section className="bg-[#12121A] border border-[#232230] rounded-xl p-3 text-xs flex flex-col gap-1">
          <b className="mb-1">Resultado: {resultados.filter((r) => r.ok).length} subido(s), {resultados.filter((r) => !r.ok).length} com problema</b>
          {resultados.map((r) => (
            <span key={`${r.local}:${r.post}`} className={r.ok ? 'text-[#7BD88F]' : 'text-[#FF6B6B]'}>
              {r.ok ? '✓' : '✗'} {nomeDoPost(r)}{r.erro ? `: ${r.erro}` : ''}{r.aviso ? <span className="text-[#F2C94C]"> · {r.aviso}</span> : null}
            </span>
          ))}
        </section>
      )}

      {carregando ? <p className="text-sm text-[#A0A0B2] flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> Carregando…</p>
        : !casas.length ? <p className="text-sm text-[#A0A0B2]">Nenhuma casa com Instagram conectado{cidade ? ` em ${cidade}` : ''} com esses filtros.</p>
        : porCidade.map(([nomeCidade, lista]) => (
          <div key={nomeCidade} className="flex flex-col gap-3">
            <h3 className="text-sm font-black text-[#A0A0B2] uppercase tracking-wide mt-2">{nomeCidade} <span className="font-normal">· {lista.length} casa(s)</span></h3>
            {lista.map((c) => {
              const marcaveis = c.posts.filter(podeMarcar);
              const todosMarcados = marcaveis.length > 0 && marcaveis.every((p) => marcados.has(chave(p)));
              return (
                <section key={c.local_id} className="bg-[#161520] border border-[#232230] rounded-2xl p-4">
                  <header className="flex flex-wrap items-center gap-2 mb-3">
                    <Instagram size={16} className="text-[#E1306C]" />
                    <b>{c.nome}</b>
                    {c.username && <a href={`https://instagram.com/${c.username}`} target="_blank" rel="noreferrer" className="text-xs text-[#A0A0B2] hover:text-white">@{c.username}</a>}
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#232230]">{PLANO[c.plano] || c.plano}</span>
                    {c.esperando > 0 && <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#E1306C33] text-[#FF8FB8]">{c.esperando} festa(s) esperando</span>}
                    {(c.fontes || []).map((f) => <span key={f} className="text-[10px] px-2 py-0.5 rounded-full bg-[#C1358422] text-[#E1306C] capitalize">{f}</span>)}
                    {!c.equipe_pode_subir && <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F2C94C22] text-[#F2C94C]">{c.username ? 'Casa desligou “Deixar o Dicas subir”' : 'Sem autorização da casa para a equipe subir'}</span>}
                    {c.vencido && <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#FF6B6B22] text-[#FF6B6B]">Conexão vencida</span>}
                    <div className="flex-1" />
                    <span className="text-[11px] text-[#626274]" title={c.sincronizado_erro || ''}>
                      {c.sincronizado_erro ? <AlertTriangle size={12} className="inline text-[#F2C94C] mr-1" /> : null}lido {haQuanto(c.sincronizado_em)}
                    </span>
                    <button onClick={() => sincronizar([c.local_id])} disabled={!!ocupado} className="text-[11px] text-[#A0A0B2] hover:text-white" title="Ler o Instagram desta casa agora"><RefreshCw size={13} /></button>
                    {marcaveis.length > 0 && (
                      <label className="flex items-center gap-1.5 text-[11px] text-[#A0A0B2]"><input type="checkbox" checked={todosMarcados} onChange={(e) => marcarCasa(c, e.target.checked)} /> marcar todos</label>
                    )}
                  </header>
                  {!c.posts.length ? <p className="text-xs text-[#626274]">Nada na fila com esses filtros.</p> : (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                      {c.posts.map((p) => {
                        const e = edicao(p);
                        const marcavel = podeMarcar(p);
                        const sel = marcados.has(chave(p));
                        return (
                          <div key={p.post_id} className={`rounded-xl border p-2.5 flex gap-2.5 ${sel ? 'border-[#E1306C] bg-[#E1306C0D]' : 'border-[#232230] bg-[#12121A]'} ${p.status !== 'novo' ? 'opacity-60' : ''}`}>
                            <div className="flex flex-col items-center gap-2">
                              <input type="checkbox" disabled={!marcavel} checked={sel} onChange={() => alternar(p)} className="w-4 h-4 accent-[#E1306C]" aria-label="Selecionar post" />
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              {p.imagem ? <img src={p.imagem} alt="" className="w-20 h-24 object-cover rounded-lg bg-[#232230]" onError={(ev) => { (ev.target as HTMLImageElement).style.visibility = 'hidden'; }} /> : <div className="w-20 h-24 rounded-lg bg-[#232230]" />}
                              <span className={`text-[10px] px-1.5 rounded ${p.parece_festa ? 'bg-[#E1306C33] text-[#FF8FB8]' : 'bg-[#232230] text-[#A0A0B2]'}`} title="Nota de cara de festa (0 a 10)">nota {p.nota}</span>
                            </div>
                            <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                              {p.status !== 'novo' ? (
                                <span className="text-[11px] font-bold flex items-center gap-1">
                                  {p.status === 'subido' ? <><Check size={12} className="text-[#7BD88F]" /> Subido {p.por === 'equipe' ? 'pela equipe' : 'pela casa'} ({p.destino === 'agenda' ? 'Agenda' : 'Festa'})</> : <><X size={12} /> Ignorado {p.por === 'equipe' ? 'pela equipe' : 'pela casa'}</>}
                                </span>
                              ) : null}
                              <input className={campo} placeholder="Título" value={e.titulo} disabled={!marcavel} onChange={(x) => mudar(p, { titulo: x.target.value })} />
                              <div className="flex gap-1.5">
                                <input type="date" className={campo} value={e.data} disabled={!marcavel} onChange={(x) => mudar(p, { data: x.target.value })} />
                                <input type="time" className={`${campo} !w-24`} value={e.hora} disabled={!marcavel} onChange={(x) => mudar(p, { hora: x.target.value })} />
                              </div>
                              <select className={campo} value={e.destino} disabled={!marcavel} onChange={(x) => mudar(p, { destino: x.target.value as Edicao['destino'] })}>
                                {c.pode_agenda && <option value="agenda">Agenda do bar{p.destino_sugerido === 'agenda' ? ' (sugerido)' : ''}</option>}
                                {(c.pode_festa || !c.pode_agenda) && <option value="festa">Festa em Eventos{p.destino_sugerido === 'festa' ? ' (sugerido)' : ''}</option>}
                              </select>
                              <p className="text-[11px] text-[#A0A0B2] line-clamp-3 whitespace-pre-line">{(p.legenda || '').slice(0, 220)}</p>
                              <div className="flex items-center gap-2 text-[10px] text-[#626274]">
                                <span>post de {p.postado_em ? new Date(p.postado_em).toLocaleDateString('pt-BR') : '?'}</span>
                                {p.data_evento && <span>· legenda diz {dataBR(p.data_evento)}{p.hora ? ` ${p.hora}` : ''}</span>}
                                {p.link && <a href={p.link} target="_blank" rel="noreferrer" className="ml-auto hover:text-white flex items-center gap-0.5">abrir <ExternalLink size={10} /></a>}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        ))}
    </div>
  );
}
