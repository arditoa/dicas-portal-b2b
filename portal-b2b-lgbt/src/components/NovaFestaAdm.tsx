'use client';
// 14/12/2026 — Portal ADM › "+ Nova festa" (botão no topo de todas as abas).
// 1) Cola o link (Sympla, Shotgun, Ingresse, site da casa…) → o portal preenche; ou "Preencher à mão".
// 2) Confere nome, data, hora, local, ingresso e flyer.  3) Escolhe a casa (ou festa avulsa) e publica.
// No fim mostra ONDE a festa vai aparecer no app.
// 16/12/2026 — link da PÁGINA DA CASA no Shotgun (ou evento de várias noites) abre uma lista para marcar e publicar de uma vez;
// e "Colar legenda" lê o texto + flyer que a casa mandou pelo WhatsApp.
import { CalendarPlus, Check, ImagePlus, Link2, Loader2, Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';

type Casa = { id: string; nome: string; cidade: string | null; status: string };
type Form = {
  titulo: string; descricao: string; data: string; hora: string; dataFim: string; horaFim: string;
  imagem: string | null; imagemArquivo: string | null; ondeNome: string; ondeEndereco: string; link: string; preco: string; origem: string;
};
const VAZIO: Form = { titulo: '', descricao: '', data: '', hora: '', dataFim: '', horaFim: '', imagem: null, imagemArquivo: null, ondeNome: '', ondeEndereco: '', link: '', preco: '', origem: 'manual' };
const campo = 'bg-[#0D0C14] border border-[#2A2937] rounded-lg px-3 py-2 text-sm text-white w-full focus:outline-none focus:border-[#E1306C]';
const rot = 'block text-[11px] font-bold uppercase tracking-wider text-[#8888A0] mb-1';
type Lida = { origem: string; titulo: string; descricao: string; data: string | null; hora: string | null; dataFim: string | null; horaFim: string | null;
  imagem: string | null; ondeNome: string; ondeEndereco: string; link: string; precoCentavos: number | null; avisos: string[] };
type Item = { chave: string; f: Form; avisos: string[]; marcado: boolean; estado: 'novo' | 'enviando' | 'ok' | 'analise' | 'repetida' | 'erro'; msg?: string };
const paraForm = (x: Lida): Form => ({ ...VAZIO, titulo: x.titulo, descricao: x.descricao, data: x.data || '', hora: x.hora || '', dataFim: x.dataFim || '', horaFim: x.horaFim || '',
  imagem: x.imagem, ondeNome: x.ondeNome, ondeEndereco: x.ondeEndereco, link: x.link, preco: x.precoCentavos != null ? (x.precoCentavos / 100).toFixed(2).replace('.', ',') : '', origem: x.origem });
const NOME_ORIGEM: Record<string, string> = { sympla: 'Sympla', shotgun: 'Shotgun', site: 'site', manual: 'à mão', legenda: 'texto da legenda' };

async function api(corpo: unknown) {
  const { data } = await supabase.auth.getSession();
  try {
  const r = await fetch('/api/admin/nova-festa', {
    method: 'POST',
    headers: { Authorization: `Bearer ${data.session?.access_token || ''}`, 'content-type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  const j = await r.json().catch(() => ({}));
  return { status: r.status, j };
  } catch { return { status: 0, j: { erro: 'Sem conexão. Tente de novo.' } }; }
}

/** Reduz para no máx. 1600 px e JPEG 85% antes de enviar (a Vercel recusa envios acima de ~4 MB). */
function reduzirImagem(fl: File): Promise<string> {
  return new Promise((ok, falha) => {
    if (!/^image\/(jpeg|png|webp)$/.test(fl.type)) { falha(new Error('Use uma imagem JPG, PNG ou WEBP.')); return; }
    const img = new Image();
    const u = URL.createObjectURL(fl);
    img.onload = () => {
      const esc = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * esc); c.height = Math.round(img.height * esc);
      c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      ok(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(u); falha(new Error('Não deu para abrir essa imagem.')); };
    img.src = u;
  });
}
const centavos = (preco: string) => {
  const n = preco.trim() ? Math.round(Number(preco.replace(/\./g, '').replace(',', '.')) * 100) : null;
  return n != null && !isNaN(n) ? n : null;
};
const corpoDaFesta = (f: Form) => ({
  titulo: f.titulo, descricao: f.descricao, data: f.data, hora: f.hora || null, dataFim: f.dataFim || null, horaFim: f.horaFim || null,
  imagem: f.imagem, imagemArquivo: f.imagemArquivo, ondeNome: f.ondeNome, ondeEndereco: f.ondeEndereco, link: f.link, precoCentavos: centavos(f.preco),
});
/** Mudou a data de começo na lista: o fim anda junto, para não ficar antes do início. */
function mudarData(f: Form, nova: string): Form {
  if (!nova || !f.data || !f.dataFim) return { ...f, data: nova };
  const dif = Date.parse(`${nova}T12:00:00Z`) - Date.parse(`${f.data}T12:00:00Z`);
  return { ...f, data: nova, dataFim: new Date(Date.parse(`${f.dataFim}T12:00:00Z`) + dif).toISOString().slice(0, 10) };
}

export default function NovaFestaAdm({ aoFechar, aoPublicar }: { aoFechar: () => void; aoPublicar?: () => void }) {
  const [passo, setPasso] = useState<'link' | 'lista' | 'conferir' | 'pronto'>('link');
  const [modo, setModo] = useState<'link' | 'legenda'>('link');
  const [legenda, setLegenda] = useState('');
  const [itens, setItens] = useState<Item[]>([]);
  const [autorizou, setAutorizou] = useState(false);
  const arquivoLista = useRef<HTMLInputElement>(null);
  const [trocando, setTrocando] = useState('');
  const [url, setUrl] = useState('');
  const [f, setF] = useState<Form>(VAZIO);
  const [avisos, setAvisos] = useState<string[]>([]);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [busca, setBusca] = useState('');
  const [casas, setCasas] = useState<Casa[]>([]);
  const [casa, setCasa] = useState<Casa | null>(null);
  const [avulsa, setAvulsa] = useState(false);
  const [org, setOrg] = useState({ nome: '', whatsapp: '' });
  const [duplicada, setDuplicada] = useState<{ id: string; titulo: string }[] | null>(null);
  const [resultado, setResultado] = useState<{ status: string; onde: string[] } | null>(null);
  const arquivo = useRef<HTMLInputElement>(null);
  const muda = (k: keyof Form, v: string | null) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    if ((passo !== 'conferir' && passo !== 'lista') || avulsa) return;
    const t = setTimeout(async () => {
      let q = supabase.from('locais').select('id, nome, cidade, status').neq('status', 'rejeitado').order('nome').limit(8);
      if (busca.trim().length >= 2) q = q.ilike('nome', `%${busca.trim()}%`);
      else if (f.ondeNome) q = q.ilike('nome', `%${f.ondeNome.split(/[ -]/)[0]}%`);
      const { data } = await q;
      setCasas((data as Casa[]) || []);
    }, 250);
    return () => clearTimeout(t);
  }, [busca, passo, avulsa, f.ondeNome]);

  const ler = async () => {
    setErro(''); setOcupado(true);
    const { j } = await api({ acao: 'ler', url });
    setOcupado(false);
    if (!j.ok) { setErro(j.erro || 'Não deu para ler o link.'); return; }
    const festas = (j.festas || []) as Lida[];
    if (j.lista) { abrirLista(festas, j.avisos || []); return; }
    const x = festas[0];
    if (!x) { setErro('Não achei um evento nesse link.'); return; }
    setF(paraForm(x));
    setAvisos(x.avisos || []);
    setPasso('conferir');
  };

  const abrirLista = (festas: Lida[], av: string[], arquivoFlyer: string | null = null) => {
    setItens(festas.map((x, i) => ({ chave: `${i}-${x.data}-${x.titulo}`, f: { ...paraForm(x), imagemArquivo: arquivoFlyer }, avisos: x.avisos || [], marcado: !!x.data && !(x.avisos || []).length, estado: 'novo' })));
    setAvisos(av); setCasa(null); setAvulsa(false); setBusca(''); setAutorizou(false);
    setPasso('lista');
  };

  const lerTexto = async () => {
    setErro(''); setOcupado(true);
    const { j } = await api({ acao: 'legenda', texto: legenda });
    setOcupado(false);
    if (!j.ok) { setErro(j.erro || 'Não deu para ler a legenda.'); return; }
    const base: Lida = { origem: 'legenda', titulo: j.titulo, descricao: j.descricao, data: j.data, hora: j.hora, dataFim: null, horaFim: null, imagem: null, ondeNome: '', ondeEndereco: '', link: j.link || '', precoCentavos: null, avisos: j.avisos || [] };
    if (j.noites?.length) {
      abrirLista((j.noites as { data: string; titulo: string; descricao: string }[]).map((n) => ({ ...base, ...n, titulo: n.titulo.slice(0, 90), avisos: [] })), j.avisos || [], f.imagemArquivo);
      return;
    }
    setF((v) => ({ ...paraForm(base), imagemArquivo: v.imagemArquivo }));
    setAvisos(base.avisos);
    setPasso('conferir');
  };

  const mudaItem = (chave: string, m: Partial<Item>) => setItens((l) => l.map((x) => (x.chave === chave ? { ...x, ...m } : x)));
  const mudaCampo = (chave: string, fn: (f: Form) => Form) => setItens((l) => l.map((x) => (x.chave === chave ? { ...x, f: fn(x.f) } : x)));

  const escolherArquivo = async (fl: File | undefined, chave = '') => {
    if (!fl) return;
    setErro('');
    try {
      const img = await reduzirImagem(fl);
      if (chave) mudaCampo(chave, (x) => ({ ...x, imagemArquivo: img, imagem: null }));
      else setF((x) => ({ ...x, imagemArquivo: img, imagem: null }));
    } catch (e) { setErro((e as Error).message); }
  };

  const publicarItem = async (it: Item, forcar: boolean) => {
    mudaItem(it.chave, { estado: 'enviando', msg: undefined });
    const { status, j } = await api({ acao: 'publicar', forcar, local_id: casa!.id, avulsa: null, ...corpoDaFesta(it.f) });
    if (status === 409) { mudaItem(it.chave, { estado: 'repetida', msg: (j.duplicada || []).map((d: { titulo: string }) => d.titulo).join(', ') }); return false; }
    if (!j.ok) { mudaItem(it.chave, { estado: 'erro', msg: j.erro || 'Não deu para publicar.' }); return false; }
    mudaItem(it.chave, { estado: j.status === 'aprovado' ? 'ok' : 'analise' });
    return true;
  };

  const prontoParaSubir = (it: Item) => it.marcado && (it.estado === 'novo' || it.estado === 'erro');
  const completo = (it: Item) => !!it.f.titulo.trim() && !!it.f.data && !!it.f.hora && !!(it.f.imagemArquivo || it.f.imagem);
  const publicarLista = async (so?: Item) => {
    setErro('');
    if (!casa) { setErro('Escolha a casa.'); return; }
    const alvo = so ? [so] : itens.filter(prontoParaSubir);
    if (alvo.some((x) => !completo(x))) { setErro('Tem festa marcada sem nome, data, hora ou flyer. Complete ou desmarque.'); return; }
    setOcupado(true);
    let subiu = false;
    for (const it of alvo) subiu = (await publicarItem(it, !!so)) || subiu; // uma por vez, para o aviso de repetida valer entre elas
    setOcupado(false);
    if (subiu) aoPublicar?.();
  };

  const publicar = async (forcar = false) => {
    setErro(''); setDuplicada(null);
    if (!avulsa && !casa) { setErro('Escolha a casa (ou marque "Festa avulsa").'); return; }
    setOcupado(true);
    const { status, j } = await api({
      acao: 'publicar', forcar, local_id: avulsa ? null : casa!.id, avulsa: avulsa ? org : null,
      ...corpoDaFesta(f),
    });
    setOcupado(false);
    if (status === 409) { setDuplicada(j.duplicada || []); return; }
    if (!j.ok) { setErro(j.erro || 'Não deu para publicar.'); return; }
    setResultado({ status: j.status, onde: j.onde || [] });
    setPasso('pronto');
    aoPublicar?.();
  };

  const flyer = f.imagemArquivo || f.imagem;
  const marcadas = itens.filter(prontoParaSubir).length;

  const escolherCasa = casa ? (
                  <div className="flex items-center justify-between bg-[#0D0C14] border border-[#E1306C]/40 rounded-lg px-3 py-2">
                    <span className="text-sm"><b>{casa.nome}</b> <span className="text-[#8888A0]">· {casa.cidade || 'sem cidade'}{casa.status !== 'aprovado' ? ' · em análise' : ''}</span></span>
                    <button onClick={() => setCasa(null)} className="text-xs text-[#A0A0B2] underline">Trocar</button>
                  </div>
                ) : (
                  <>
                    <div className="relative">
                      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#626274]" />
                      <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar casa pelo nome" className={`${campo} pl-8`} />
                    </div>
                    <div className="mt-2 space-y-1">
                      {casas.map((c) => (
                        <button key={c.id} onClick={() => setCasa(c)} className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#232230] text-sm flex justify-between">
                          <span>{c.nome}</span><span className="text-xs text-[#8888A0]">{c.cidade || ''}{c.status !== 'aprovado' ? ' · em análise' : ''}</span>
                        </button>
                      ))}
                      {casas.length === 0 && <p className="text-xs text-[#626274] px-1">Nenhuma casa com esse nome. Se não estiver no app, marque "Festa avulsa".</p>}
                    </div>
                  </>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-start justify-center overflow-y-auto p-4" role="dialog" aria-modal="true" aria-label="Nova festa">
      <div className="bg-[#161520] border border-[#232230] rounded-2xl w-full max-w-2xl my-8">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#232230]">
          <h2 className="font-black text-lg flex items-center gap-2"><CalendarPlus size={18} className="text-[#E1306C]" /> Nova festa</h2>
          <button onClick={aoFechar} className="p-1.5 rounded-lg text-[#A0A0B2] hover:text-white hover:bg-[#232230]" aria-label="Fechar"><X size={18} /></button>
        </div>

        <div className="p-5 space-y-4">
          {passo === 'link' && (
            <>
              <div className="flex gap-1 bg-[#0D0C14] border border-[#232230] rounded-lg p-1">
                {([['link', 'Link'], ['legenda', 'Colar legenda']] as const).map(([k, t]) => (
                  <button key={k} onClick={() => { setModo(k); setErro(''); }} aria-pressed={modo === k}
                    className={`flex-1 text-sm font-bold py-2 rounded-md ${modo === k ? 'bg-[#232230] text-white' : 'text-[#8888A0] hover:text-white'}`}>{t}</button>
                ))}
              </div>
              {modo === 'legenda' && (
                <div className="grid sm:grid-cols-[140px_1fr] gap-4">
                  <div>
                    <button onClick={() => arquivo.current?.click()} className="w-full aspect-[4/5] rounded-xl border border-dashed border-[#3A3950] bg-[#0D0C14] overflow-hidden flex items-center justify-center hover:border-[#E1306C]">
                      {flyer ? <img src={flyer} alt="Flyer" className="w-full h-full object-cover" /> : <span className="text-xs text-[#8888A0] flex flex-col items-center gap-1"><ImagePlus size={20} />Subir flyer</span>}
                    </button>
                    <input ref={arquivo} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void escolherArquivo(e.target.files?.[0])} />
                  </div>
                  <div className="space-y-3">
                    <p className="text-sm text-[#A0A0B2]">Cole o texto que a casa mandou e suba o flyer. O portal acha nome, data e hora para você conferir.</p>
                    <textarea value={legenda} onChange={(e) => setLegenda(e.target.value)} rows={7} maxLength={5000} placeholder="Legenda do post" aria-label="Legenda do post" className={campo} />
                    <button onClick={() => void lerTexto()} disabled={legenda.trim().length < 10 || ocupado}
                      className="bg-[#E1306C] hover:bg-[#c92a60] disabled:opacity-40 text-white text-sm font-bold px-4 py-2 rounded-lg flex items-center gap-2">
                      {ocupado ? <Loader2 size={15} className="animate-spin" /> : null} Ler legenda
                    </button>
                  </div>
                </div>
              )}
              {modo === 'link' && (<>
              <p className="text-sm text-[#A0A0B2]">Cole o link da festa na <b className="text-white">Sympla</b>, no <b className="text-white">Shotgun</b> ou no site de ingresso. Para ver todas as próximas festas, cole o link da <b className="text-white">página da casa no Shotgun</b>.</p>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Link2 size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#626274]" />
                  <input autoFocus value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && url.trim() && void ler()}
                    placeholder="https://www.sympla.com.br/evento/..." className={`${campo} pl-9`} />
                </div>
                <button onClick={() => void ler()} disabled={!url.trim() || ocupado}
                  className="bg-[#E1306C] hover:bg-[#c92a60] disabled:opacity-40 text-white text-sm font-bold px-4 rounded-lg flex items-center gap-2">
                  {ocupado ? <Loader2 size={15} className="animate-spin" /> : null} Ler link
                </button>
              </div>
              <button onClick={() => { setF(VAZIO); setAvisos([]); setPasso('conferir'); }} className="text-sm text-[#A0A0B2] underline hover:text-white">Sem link? Preencher à mão</button>
              <p className="text-xs text-[#626274]">O Instagram não deixa ler post de fora. Para ele, use "Colar legenda" ou "Festas importadas" (casa conectada).</p>
              </>)}
              {!!erro && <p className="text-sm text-[#FF6B6B]">{erro}</p>}
            </>
          )}

          {passo === 'lista' && (
            <>
              <p className="text-sm text-[#A0A0B2]">Achei <b className="text-white">{itens.length} {itens.length === 1 ? 'festa' : 'festas'}</b>. Marque as que são da casa, confira e publique.</p>
              {avisos.map((a) => <p key={a} className="text-xs text-[#F2C94C]">• {a}</p>)}
              <input ref={arquivoLista} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                onChange={(e) => { const a = e.target.files?.[0]; e.target.value = ''; void escolherArquivo(a, trocando); }} />
              <div className="space-y-2">
                {itens.map((it) => {
                  const img = it.f.imagemArquivo || it.f.imagem;
                  const feito = it.estado === 'ok' || it.estado === 'analise';
                  const trava = feito || ocupado;
                  return (
                    <div key={it.chave} className={`flex gap-3 rounded-xl border p-3 bg-[#0D0C14] ${it.marcado && !feito ? 'border-[#E1306C]/50' : 'border-[#232230]'}`}>
                      <input type="checkbox" checked={it.marcado} disabled={trava} onChange={(e) => mudaItem(it.chave, { marcado: e.target.checked })} aria-label={`Publicar ${it.f.titulo}`} className="mt-1 accent-[#E1306C] w-4 h-4 shrink-0" />
                      <button disabled={trava} onClick={() => { setTrocando(it.chave); arquivoLista.current?.click(); }} title="Trocar flyer" aria-label="Trocar flyer"
                        className="w-16 h-20 shrink-0 rounded-lg overflow-hidden border border-[#2A2937] flex items-center justify-center hover:border-[#E1306C]">
                        {img ? <img src={img} alt="" className="w-full h-full object-cover" /> : <ImagePlus size={18} className="text-[#8888A0]" />}
                      </button>
                      <div className="flex-1 min-w-0 space-y-2">
                        <input value={it.f.titulo} disabled={trava} maxLength={90} aria-label="Nome da festa" onChange={(e) => mudaCampo(it.chave, (x) => ({ ...x, titulo: e.target.value }))} className={campo} />
                        <div className="grid grid-cols-2 gap-2">
                          <input type="date" value={it.f.data} disabled={trava} aria-label="Data" onChange={(e) => mudaCampo(it.chave, (x) => mudarData(x, e.target.value))} className={campo} />
                          <input type="time" value={it.f.hora} disabled={trava} aria-label="Começa" onChange={(e) => mudaCampo(it.chave, (x) => ({ ...x, hora: e.target.value }))} className={campo} />
                        </div>
                        {!!(it.f.ondeNome || it.f.ondeEndereco) && <p className="text-xs text-[#8888A0] truncate">{it.f.ondeNome || it.f.ondeEndereco}</p>}
                        {it.avisos.map((a) => <p key={a} className="text-xs text-[#F2C94C]">• {a}</p>)}
                        {it.estado === 'enviando' && <p className="text-xs text-[#A0A0B2] flex items-center gap-1"><Loader2 size={12} className="animate-spin" /> Publicando</p>}
                        {it.estado === 'ok' && <p className="text-xs text-[#4CAF7D] flex items-center gap-1"><Check size={12} /> Publicada</p>}
                        {it.estado === 'analise' && <p className="text-xs text-[#4CAF7D] flex items-center gap-1"><Check size={12} /> Enviada para Aprovações</p>}
                        {it.estado === 'erro' && <p className="text-xs text-[#FF6B6B]">{it.msg}</p>}
                        {it.estado === 'repetida' && (
                          <p className="text-xs text-[#F2C94C]">Já existe festa neste dia: {it.msg}.{' '}
                            <button disabled={ocupado} onClick={() => void publicarLista(it)} className="font-bold text-white underline">Publicar mesmo assim</button></p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="border-t border-[#232230] pt-4">
                <span className={rot}>De qual casa são?</span>
                {escolherCasa}
              </div>
              <label className="text-sm text-[#A0A0B2] flex items-start gap-2 cursor-pointer">
                <input type="checkbox" checked={autorizou} onChange={(e) => setAutorizou(e.target.checked)} className="mt-0.5 accent-[#E1306C]" /> A casa autorizou publicar estas festas e usar os flyers
              </label>
              {!!erro && <p className="text-sm text-[#FF6B6B]">{erro}</p>}
              <div className="flex justify-between gap-2 pt-2">
                <button disabled={ocupado} onClick={() => { setPasso('link'); setErro(''); setF(VAZIO); }} className="text-sm text-[#A0A0B2] hover:text-white">‹ Voltar</button>
                {marcadas === 0 && itens.some((x) => x.estado === 'ok' || x.estado === 'analise')
                  ? <button onClick={aoFechar} className="text-sm font-bold text-white px-5 py-2.5 rounded-lg border border-[#3A3950]">Fechar</button>
                  : <button onClick={() => void publicarLista()} disabled={ocupado || !marcadas || !casa || !autorizou}
                      className="bg-[#E1306C] hover:bg-[#c92a60] disabled:opacity-40 text-white text-sm font-bold px-5 py-2.5 rounded-lg flex items-center gap-2">
                      {ocupado ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Publicar {marcadas} {marcadas === 1 ? 'festa' : 'festas'}
                    </button>}
              </div>
            </>
          )}

          {passo === 'conferir' && (
            <>
              {f.origem !== 'manual' && <p className="text-xs text-[#4CAF7D]">Lido do {NOME_ORIGEM[f.origem] || f.origem}. Confira antes de publicar.</p>}
              {avisos.map((a) => <p key={a} className="text-xs text-[#F2C94C]">• {a}</p>)}

              <div className="grid sm:grid-cols-[160px_1fr] gap-4">
                <div>
                  <span className={rot}>Flyer</span>
                  <button onClick={() => arquivo.current?.click()} className="w-full aspect-[4/5] rounded-xl border border-dashed border-[#3A3950] bg-[#0D0C14] overflow-hidden flex items-center justify-center hover:border-[#E1306C]">
                    {flyer ? <img src={flyer} alt="Flyer" className="w-full h-full object-cover" /> : <span className="text-xs text-[#8888A0] flex flex-col items-center gap-1"><ImagePlus size={20} />Subir flyer</span>}
                  </button>
                  <input ref={arquivo} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void escolherArquivo(e.target.files?.[0])} />
                  {flyer && <button onClick={() => arquivo.current?.click()} className="text-[11px] text-[#A0A0B2] underline mt-1">Trocar imagem</button>}
                </div>
                <div className="space-y-3">
                  <div><label className={rot}>Nome da festa</label><input value={f.titulo} onChange={(e) => muda('titulo', e.target.value)} maxLength={90} className={campo} /></div>
                  <div className="grid grid-cols-2 gap-2">
                    <div><label className={rot}>Data</label><input type="date" value={f.data} onChange={(e) => muda('data', e.target.value)} className={campo} /></div>
                    <div><label className={rot}>Começa</label><input type="time" value={f.hora} onChange={(e) => muda('hora', e.target.value)} className={campo} /></div>
                    <div><label className={rot}>Termina (data)</label><input type="date" value={f.dataFim} onChange={(e) => muda('dataFim', e.target.value)} className={campo} /></div>
                    <div><label className={rot}>Termina (hora)</label><input type="time" value={f.horaFim} onChange={(e) => muda('horaFim', e.target.value)} className={campo} /></div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div><label className={rot}>Onde (nome do lugar)</label><input value={f.ondeNome} onChange={(e) => muda('ondeNome', e.target.value)} className={campo} /></div>
                    <div><label className={rot}>Entrada a partir de (R$)</label><input value={f.preco} onChange={(e) => muda('preco', e.target.value)} placeholder="ex.: 40,00" className={campo} /></div>
                  </div>
                  <div><label className={rot}>Endereço</label><input value={f.ondeEndereco} onChange={(e) => muda('ondeEndereco', e.target.value)} className={campo} /></div>
                  <div><label className={rot}>Link do ingresso</label><input value={f.link} onChange={(e) => muda('link', e.target.value)} placeholder="https://..." className={campo} /></div>
                </div>
              </div>
              <div><label className={rot}>Descrição</label><textarea value={f.descricao} onChange={(e) => muda('descricao', e.target.value)} rows={3} maxLength={1200} className={campo} /></div>

              <div className="border-t border-[#232230] pt-4">
                <div className="flex items-center justify-between mb-2">
                  <span className={rot}>De qual casa é a festa?</span>
                  <label className="text-xs text-[#A0A0B2] flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={avulsa} onChange={(e) => { setAvulsa(e.target.checked); setCasa(null); }} /> Festa avulsa (sem casa no app)
                  </label>
                </div>
                {avulsa ? (
                  <div className="grid grid-cols-2 gap-2">
                    <input value={org.nome} onChange={(e) => setOrg({ ...org, nome: e.target.value })} placeholder="Quem organiza (ex.: Minhoqueens)" className={campo} />
                    <input value={org.whatsapp} onChange={(e) => setOrg({ ...org, whatsapp: e.target.value })} placeholder="WhatsApp do organizador (opcional)" className={campo} />
                  </div>
                ) : escolherCasa}
              </div>

              {duplicada && (
                <div className="bg-[#F2C94C]/10 border border-[#F2C94C]/30 rounded-lg p-3 text-sm">
                  <p className="text-[#F2C94C] font-bold mb-1">Já existe festa desta casa neste dia:</p>
                  {duplicada.map((d) => <p key={d.id} className="text-[#E0E0E8]">• {d.titulo}</p>)}
                  <button onClick={() => void publicar(true)} className="mt-2 text-xs font-bold text-white underline">Publicar mesmo assim</button>
                </div>
              )}
              {!!erro && <p className="text-sm text-[#FF6B6B]">{erro}</p>}

              <div className="flex justify-between gap-2 pt-2">
                <button onClick={() => { setPasso('link'); setErro(''); }} className="text-sm text-[#A0A0B2] hover:text-white">‹ Outro link</button>
                <button onClick={() => void publicar(false)} disabled={ocupado || !f.titulo || !f.data || !flyer}
                  className="bg-[#E1306C] hover:bg-[#c92a60] disabled:opacity-40 text-white text-sm font-bold px-5 py-2.5 rounded-lg flex items-center gap-2">
                  {ocupado ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Publicar festa
                </button>
              </div>
            </>
          )}

          {passo === 'pronto' && resultado && (
            <div className="space-y-3">
              <p className="text-lg font-black flex items-center gap-2"><Check className="text-[#4CAF7D]" /> {resultado.status === 'aprovado' ? 'Festa publicada' : 'Festa enviada para Aprovações'}</p>
              <div className="bg-[#0D0C14] border border-[#232230] rounded-xl p-4">
                <p className={rot}>Onde ela aparece</p>
                {resultado.onde.map((o) => <p key={o} className="text-sm text-[#E0E0E8] py-0.5">• {o}</p>)}
              </div>
              <div className="flex gap-2">
                <button onClick={() => { setPasso('link'); setUrl(''); setLegenda(''); setF(VAZIO); setCasa(null); setAvulsa(false); setResultado(null); }}
                  className="bg-[#E1306C] text-white text-sm font-bold px-4 py-2 rounded-lg">Subir outra</button>
                <button onClick={aoFechar} className="text-sm text-[#A0A0B2] px-4 py-2 rounded-lg border border-[#232230]">Fechar</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
