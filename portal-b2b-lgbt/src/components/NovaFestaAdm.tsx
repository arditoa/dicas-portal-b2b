'use client';
// 14/12/2026 — Portal ADM › "+ Nova festa" (botão no topo de todas as abas).
// 1) Cola o link (Sympla, Shotgun, Ingresse, site da casa…) → o portal preenche; ou "Preencher à mão".
// 2) Confere nome, data, hora, local, ingresso e flyer.  3) Escolhe a casa (ou festa avulsa) e publica.
// No fim mostra ONDE a festa vai aparecer no app.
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
const NOME_ORIGEM: Record<string, string> = { sympla: 'Sympla', shotgun: 'Shotgun', site: 'site', manual: 'à mão' };

async function api(corpo: unknown) {
  const { data } = await supabase.auth.getSession();
  const r = await fetch('/api/admin/nova-festa', {
    method: 'POST',
    headers: { Authorization: `Bearer ${data.session?.access_token || ''}`, 'content-type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  const j = await r.json().catch(() => ({}));
  return { status: r.status, j };
}

export default function NovaFestaAdm({ aoFechar, aoPublicar }: { aoFechar: () => void; aoPublicar?: () => void }) {
  const [passo, setPasso] = useState<'link' | 'conferir' | 'pronto'>('link');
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
    if (passo !== 'conferir' || avulsa) return;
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
    const x = j.festa;
    setF({ ...VAZIO, titulo: x.titulo, descricao: x.descricao, data: x.data || '', hora: x.hora || '', dataFim: x.dataFim || '', horaFim: x.horaFim || '',
      imagem: x.imagem, ondeNome: x.ondeNome, ondeEndereco: x.ondeEndereco, link: x.link, preco: x.precoCentavos != null ? (x.precoCentavos / 100).toFixed(2).replace('.', ',') : '', origem: x.origem });
    setAvisos(x.avisos || []);
    setPasso('conferir');
  };

  // Reduz para no máx. 1600 px e JPEG 85% antes de enviar (a Vercel recusa envios acima de ~4 MB).
  const escolherArquivo = (fl: File | undefined) => {
    if (!fl) return;
    if (!/^image\/(jpeg|png|webp)$/.test(fl.type)) { setErro('Use uma imagem JPG, PNG ou WEBP.'); return; }
    const img = new Image();
    const u = URL.createObjectURL(fl);
    img.onload = () => {
      const esc = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * esc); c.height = Math.round(img.height * esc);
      c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      setF((x) => ({ ...x, imagemArquivo: c.toDataURL('image/jpeg', 0.85), imagem: null }));
    };
    img.onerror = () => { URL.revokeObjectURL(u); setErro('Não deu para abrir essa imagem.'); };
    img.src = u;
  };

  const publicar = async (forcar = false) => {
    setErro(''); setDuplicada(null);
    if (!avulsa && !casa) { setErro('Escolha a casa (ou marque "Festa avulsa").'); return; }
    setOcupado(true);
    const preco = f.preco.trim() ? Math.round(Number(f.preco.replace(/\./g, '').replace(',', '.')) * 100) : null;
    const { status, j } = await api({
      acao: 'publicar', forcar, local_id: avulsa ? null : casa!.id, avulsa: avulsa ? org : null,
      titulo: f.titulo, descricao: f.descricao, data: f.data, hora: f.hora || null, dataFim: f.dataFim || null, horaFim: f.horaFim || null,
      imagem: f.imagem, imagemArquivo: f.imagemArquivo, ondeNome: f.ondeNome, ondeEndereco: f.ondeEndereco, link: f.link,
      precoCentavos: preco != null && !isNaN(preco) ? preco : null,
    });
    setOcupado(false);
    if (status === 409) { setDuplicada(j.duplicada || []); return; }
    if (!j.ok) { setErro(j.erro || 'Não deu para publicar.'); return; }
    setResultado({ status: j.status, onde: j.onde || [] });
    setPasso('pronto');
    aoPublicar?.();
  };

  const flyer = f.imagemArquivo || f.imagem;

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
              <p className="text-sm text-[#A0A0B2]">Cole o link da festa na <b className="text-white">Sympla</b>, no <b className="text-white">Shotgun</b> ou no site de ingresso. O portal preenche o resto para você conferir.</p>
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
              <p className="text-xs text-[#626274]">Instagram não deixa ler post de fora: para ele, use "Festas importadas" (casa conectada) ou preencha à mão e suba o flyer.</p>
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
                  <input ref={arquivo} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => escolherArquivo(e.target.files?.[0])} />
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
                ) : casa ? (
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
                )}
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
                <button onClick={() => { setPasso('link'); setUrl(''); setF(VAZIO); setCasa(null); setAvulsa(false); setResultado(null); }}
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
