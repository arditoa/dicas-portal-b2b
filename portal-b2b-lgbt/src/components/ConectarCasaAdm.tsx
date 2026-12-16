'use client';
// 14/12/2026 — /admin › Instagram das casas › "Conectar casa": a equipe conecta Instagram, Shotgun ou Sympla pela casa.
// Chaves e tokens ficam só no servidor (nunca voltam para a tela). Instagram: gera um link de 10 min para o DONO do perfil abrir.
import { Check, Copy, Instagram, Loader2, Search, Tag, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { supabase } from '../lib/supabase';

type Casa = {
  local_id: string; nome: string; cidade: string; status: string;
  instagram: { username: string; vencido: boolean } | null;
  fontes: { plataforma: 'shotgun' | 'sympla'; sincronizado_em: string | null; erro: string | null }[];
};
type Aba = 'instagram' | 'shotgun' | 'sympla';

const campo = 'bg-[#0D0C14] border border-[#2A2937] rounded-lg px-3 py-2 text-sm text-white w-full';

async function api(metodo: 'GET' | 'POST', qs: string, corpo?: unknown) {
  const { data } = await supabase.auth.getSession();
  const r = await fetch(`/api/admin/fontes${qs}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${data.session?.access_token || ''}`, ...(corpo ? { 'content-type': 'application/json' } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || 'Não deu agora.');
  return j;
}

export default function ConectarCasaAdm({ aoFechar, aoMudar }: { aoFechar: () => void; aoMudar: () => void }) {
  const [busca, setBusca] = useState('');
  const [achadas, setAchadas] = useState<Casa[]>([]);
  const [casa, setCasa] = useState<Casa | null>(null);
  const [aba, setAba] = useState<Aba>('instagram');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [link, setLink] = useState('');
  const [copiado, setCopiado] = useState(false);
  const [orgId, setOrgId] = useState('');
  const [chave, setChave] = useState('');

  const buscar = async () => {
    setErro(''); setOcupado(true);
    try { const j = await api('GET', `?q=${encodeURIComponent(busca)}`); setAchadas(j.casas || []); if (!(j.casas || []).length) setErro('Nenhuma casa com esse nome.'); }
    catch (e) { setErro((e as Error).message); }
    setOcupado(false);
  };
  const recarregar = async (id: string) => {
    const j = await api('GET', `?q=${encodeURIComponent(busca)}`).catch(() => null);
    const nova = (j?.casas as Casa[] | undefined)?.find((c) => c.local_id === id);
    if (nova) { setCasa(nova); setAchadas(j.casas); }
    aoMudar();
  };
  const escolher = (c: Casa) => { setCasa(c); setLink(''); setErro(''); setAviso(''); setOrgId(''); setChave(''); setAba('instagram'); };

  const gerarLink = async () => {
    if (!casa) return;
    setErro(''); setAviso(''); setOcupado(true);
    try { const j = await api('POST', '', { acao: 'link_instagram', local: casa.local_id }); setLink(j.url); setCopiado(false); }
    catch (e) { setErro((e as Error).message); }
    setOcupado(false);
  };
  const copiar = async () => { try { await navigator.clipboard.writeText(link); setCopiado(true); } catch { setErro('Não deu para copiar. Selecione o link e copie.'); } };

  const conectar = async () => {
    if (!casa || aba === 'instagram') return;
    setErro(''); setAviso(''); setOcupado(true);
    try {
      const j = await api('POST', '', { acao: 'conectar', local: casa.local_id, plataforma: aba, organizador_id: orgId, chave });
      setChave('');
      setAviso(`Conectado. ${j.eventos} evento(s) lido(s), ${j.futuros} futuro(s).${j.eventos ? '' : ' A conta não tem eventos publicados ainda.'}`);
      await recarregar(casa.local_id);
    } catch (e) { setErro((e as Error).message); }
    setOcupado(false);
  };
  const desconectar = async (plataforma: 'shotgun' | 'sympla') => {
    if (!casa || !confirm(`Desconectar ${plataforma} de ${casa.nome}? Os eventos ainda não subidos saem da fila.`)) return;
    setErro(''); setAviso(''); setOcupado(true);
    try { await api('POST', '', { acao: 'desconectar', local: casa.local_id, plataforma }); await recarregar(casa.local_id); }
    catch (e) { setErro((e as Error).message); }
    setOcupado(false);
  };

  const fonteAtual = casa?.fontes.find((f) => f.plataforma === aba);

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-start justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true">
      <div className="bg-[#161520] border border-[#232230] rounded-2xl w-full max-w-xl p-5 flex flex-col gap-4 mt-8">
        <header className="flex items-center gap-2">
          <h2 className="font-black text-lg flex-1">Conectar casa</h2>
          <button onClick={aoFechar} aria-label="Fechar" className="text-[#A0A0B2] hover:text-white"><X size={18} /></button>
        </header>

        <div className="flex gap-2">
          <input className={campo} placeholder="Nome da casa (ex.: Agrada Gregos)" value={busca} onChange={(e) => setBusca(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && buscar()} />
          <button onClick={buscar} disabled={ocupado || busca.trim().length < 2} className="px-3 rounded-lg bg-[#E1306C] disabled:opacity-40" aria-label="Buscar">
            {ocupado && !casa ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
          </button>
        </div>

        {!casa && achadas.length > 0 && (
          <ul className="flex flex-col gap-1.5">
            {achadas.map((c) => (
              <li key={c.local_id}>
                <button onClick={() => escolher(c)} className="w-full text-left rounded-lg border border-[#232230] hover:border-[#E1306C] px-3 py-2 flex items-center gap-2">
                  <b className="text-sm flex-1">{c.nome}</b>
                  <span className="text-[11px] text-[#A0A0B2]">{c.cidade}</span>
                  {c.instagram && <Instagram size={12} className="text-[#E1306C]" />}
                  {c.fontes.map((f) => <Tag key={f.plataforma} size={12} className="text-[#E1306C]" />)}
                </button>
              </li>
            ))}
          </ul>
        )}

        {casa && (
          <>
            <div className="flex items-center gap-2 text-sm">
              <b className="flex-1">{casa.nome} <span className="font-normal text-[#A0A0B2]">· {casa.cidade}</span></b>
              <button onClick={() => { setCasa(null); setLink(''); }} className="text-xs text-[#A0A0B2] hover:text-white">trocar casa</button>
            </div>
            <div className="flex gap-1.5">
              {(['instagram', 'shotgun', 'sympla'] as Aba[]).map((a) => (
                <button key={a} onClick={() => { setAba(a); setErro(''); setAviso(''); }}
                  className={`flex-1 text-xs font-bold capitalize py-2 rounded-lg border ${aba === a ? 'border-[#E1306C] bg-[#E1306C1A]' : 'border-[#232230] text-[#A0A0B2]'}`}>{a}</button>
              ))}
            </div>

            {aba === 'instagram' ? (
              <div className="flex flex-col gap-3 text-sm">
                {casa.instagram
                  ? <p className="flex items-center gap-2 text-[#7BD88F]"><Check size={14} /> Conectado: @{casa.instagram.username}{casa.instagram.vencido ? ' (vencido — gere novo link)' : ''}</p>
                  : <p className="text-[#A0A0B2]">Ainda não conectado.</p>}
                <p className="text-xs text-[#A0A0B2] leading-relaxed">
                  O Instagram precisa ser aberto <b>pelo dono do perfil</b> (ele entra com a própria senha — a equipe nunca vê). Antes, o @ da casa precisa estar como
                  Testador no Meta e ter aceitado o convite. O link vale <b>10 minutos</b> e é de uso único: gere só quando a pessoa estiver pronta.
                </p>
                {!link ? (
                  <button onClick={gerarLink} disabled={ocupado} className="py-2 rounded-lg bg-[#E1306C] font-bold text-sm disabled:opacity-40 flex items-center justify-center gap-2">
                    {ocupado ? <Loader2 size={14} className="animate-spin" /> : <Instagram size={14} />} Gerar link para o dono
                  </button>
                ) : (
                  <div className="flex flex-col gap-2">
                    <input readOnly value={link} className={`${campo} text-xs`} onFocus={(e) => e.currentTarget.select()} />
                    <div className="flex gap-2">
                      <button onClick={copiar} className="flex-1 py-2 rounded-lg border border-[#2A2937] text-xs flex items-center justify-center gap-1.5">{copiado ? <Check size={13} /> : <Copy size={13} />} {copiado ? 'Copiado' : 'Copiar link'}</button>
                      <a target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`Oi! Para conectar o Instagram da ${casa.nome} ao Dicas LGBT+, abra este link agora (vale 10 min) e entre com o Instagram da casa:\n${link}`)}`}
                        className="flex-1 py-2 rounded-lg border border-[#2A2937] text-xs text-center">Enviar no WhatsApp</a>
                    </div>
                    <p className="text-[11px] text-[#F2C94C]">Dica: este link dá acesso à conexão desta casa — mande só para o dono do perfil.</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-3 text-sm">
                {fonteAtual
                  ? <p className="flex items-center gap-2 text-[#7BD88F]"><Check size={14} /> Conectado{fonteAtual.erro ? ` · último erro: ${fonteAtual.erro}` : ''}
                      <button onClick={() => desconectar(aba)} disabled={ocupado} className="ml-auto text-xs text-[#FF6B6B] flex items-center gap-1"><Trash2 size={12} /> Desconectar</button></p>
                  : <p className="text-[#A0A0B2]">Ainda não conectado.</p>}
                <p className="text-xs text-[#A0A0B2] leading-relaxed">
                  {aba === 'shotgun'
                    ? 'Produtor: Shotgun › Configurações › Integrações › Shotgun APIs. Peça o ID do organizador e a chave.'
                    : 'Produtor: Sympla › Integrações › Token de API. Peça o token.'}
                  {' '}Cole direto aqui — a chave fica só no servidor e não volta para a tela. Nunca mande por chat.
                </p>
                {aba === 'shotgun' && <input className={campo} placeholder="ID do organizador" value={orgId} onChange={(e) => setOrgId(e.target.value)} autoComplete="off" />}
                <input className={campo} type="password" placeholder={aba === 'shotgun' ? 'Chave (key)' : 'Token'} value={chave} onChange={(e) => setChave(e.target.value)} autoComplete="new-password" />
                <button onClick={conectar} disabled={ocupado || !chave.trim() || (aba === 'shotgun' && !orgId.trim())}
                  className="py-2 rounded-lg bg-[#E1306C] font-bold text-sm disabled:opacity-40 flex items-center justify-center gap-2">
                  {ocupado ? <Loader2 size={14} className="animate-spin" /> : <Tag size={14} />} {fonteAtual ? 'Trocar chave e testar' : 'Testar e conectar'}
                </button>
              </div>
            )}
          </>
        )}

        {aviso && <p className="text-sm text-[#7BD88F]">{aviso}</p>}
        {erro && <p className="text-sm text-[#FF6B6B]">{erro}</p>}
      </div>
    </div>
  );
}
