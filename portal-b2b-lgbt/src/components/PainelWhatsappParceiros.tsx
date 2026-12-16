'use client';
// 16/12/2026 — Portal ADM › Comunicação › WhatsApp dos parceiros.
// Grupos calculados na hora (sem foto, sem descrição…). Um clique: cria a senha provisória (se for o primeiro acesso),
// monta a mensagem, abre o WhatsApp e marca como enviado. A pessoa da equipe só aperta enviar na conversa.
import { Check, ChevronDown, ChevronUp, KeyRound, Loader2, MessageCircle, RefreshCw, Search, Undo2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { GRUPOS, montarMensagem, NOMES_MODELO, type ChaveModelo, type Grupo, type Parceiro } from '../lib/whatsappParceiros';

type Lista = { parceiros: Parceiro[]; modelos: Record<ChaveModelo, string>; pendentes: number; semBanco: boolean };
type Ver = 'enviar' | 'enviados' | 'todos';
const POR_DIA = 30;

async function api<T>(corpo: object): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const r = await fetch('/api/admin/whatsapp-parceiros', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session?.access_token ?? ''}` },
    body: JSON.stringify(corpo),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || 'Não deu certo agora. Tente de novo.');
  return j as T;
}
const dia = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const caixa = 'bg-[#161520] border border-[#232230] rounded-2xl';
const botaoLeve = 'inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-lg border border-[#232230] text-xs font-semibold text-[#A0A0B2] hover:text-white transition disabled:opacity-50';

export default function PainelWhatsappParceiros({ onAprovacoes }: { onAprovacoes: () => void }) {
  const [d, setD] = useState<Lista | null>(null);
  const [erro, setErro] = useState('');
  const [grupo, setGrupo] = useState<Grupo | 'todos'>('todos');
  const [ver, setVer] = useState<Ver>('enviar');
  const [busca, setBusca] = useState('');
  const [aberto, setAberto] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [textos, setTextos] = useState(false);

  const carregar = useCallback(async () => {
    setErro('');
    try { setD(await api<Lista>({ acao: 'listar' })); } catch (e) { setErro((e as Error).message); }
  }, []);
  useEffect(() => { void carregar(); }, [carregar]);

  const mudar = (id: string, p: Partial<Parceiro>) =>
    setD((x) => x && { ...x, parceiros: x.parceiros.map((l) => (l.owner_id === id ? { ...l, ...p } : l)) });

  const marcar = async (p: Parceiro, situacao: 'enviado' | 'nao_quer' | null) => {
    const r = await api<{ situacao: Parceiro['situacao']; vezes: number; enviadoEm: string | null }>({ acao: 'marcar', owner_id: p.owner_id, situacao, grupo: p.grupo });
    mudar(p.owner_id, { situacao: r.situacao, vezes: r.vezes, enviadoEm: r.enviadoEm });
  };

  const enviar = async (p: Parceiro, novaSenha = false) => {
    if (!d || ocupado) return;
    const geraSenha = p.primeiroAcesso || novaSenha;
    if (novaSenha && !p.primeiroAcesso && !window.confirm(`Criar outra senha para ${p.nome}? A senha atual para de funcionar. Faça isso só se a pessoa pediu.`)) return;
    if (!novaSenha && p.situacao && !window.confirm(`${p.nome} já ${p.situacao === 'nao_quer' ? 'pediu para não receber' : 'recebeu a mensagem'}. Enviar de novo?${geraSenha ? ' A senha provisória anterior deixa de valer.' : ''}`)) return;
    // Abre a aba já no clique: depois da resposta do servidor, o navegador bloquearia.
    const aba = window.open('', '_blank');
    if (!aba) { setErro('O navegador bloqueou a nova aba. Libere os pop-ups deste site e tente de novo.'); return; }
    aba.opener = null;
    setOcupado(p.owner_id);
    setErro('');
    try {
      const senha = geraSenha ? (await api<{ senha: string }>({ acao: 'senha', owner_id: p.owner_id, trocar: novaSenha })).senha : null;
      if (geraSenha) mudar(p.owner_id, { primeiroAcesso: true });
      aba.location.href = `https://api.whatsapp.com/send?phone=${p.telefone}&text=${encodeURIComponent(montarMensagem(p, d.modelos, senha))}`;
    } catch (e) {
      aba.close();
      setErro((e as Error).message);
      setOcupado(null);
      return;
    }
    try { await marcar(p, 'enviado'); } catch (e) { setErro(`A conversa abriu, mas não ficou marcada como enviada. ${(e as Error).message}`); }
    setOcupado(null);
  };

  const mudarSituacao = async (p: Parceiro, s: 'nao_quer' | null) => {
    setOcupado(p.owner_id);
    setErro('');
    try { await marcar(p, s); } catch (e) { setErro((e as Error).message); }
    setOcupado(null);
  };

  const lista = useMemo(() => {
    const q = norm(busca.trim());
    const ordem = GRUPOS.map((g) => g.id);
    return (d?.parceiros || [])
      .filter((p) => (grupo === 'todos' || p.grupo === grupo) && (ver === 'todos' || (ver === 'enviar') === !p.situacao))
      .filter((p) => !q || norm(`${p.nome} ${p.contato}`).includes(q) || (q.replace(/\D/g, '').length >= 4 && p.telefone.includes(q.replace(/\D/g, ''))))
      .sort((a, b) => ordem.indexOf(a.grupo) - ordem.indexOf(b.grupo) || a.nome.localeCompare(b.nome, 'pt-BR'));
  }, [d, grupo, ver, busca]);

  if (!d) {
    return erro
      ? <div className={`${caixa} p-5 text-sm`}><p className="text-[#FF8A8A] mb-3">{erro}</p><button onClick={() => void carregar()} className={botaoLeve}><RefreshCw size={14} /> Tentar de novo</button></div>
      : <div className="flex justify-center py-16"><Loader2 className="animate-spin text-[#E1306C]" /></div>;
  }

  const ps = d.parceiros;
  const hoje = new Date().toDateString();
  const enviadosHoje = ps.filter((p) => p.situacao === 'enviado' && p.enviadoEm && new Date(p.enviadoEm).toDateString() === hoje).length;
  const enviados = ps.filter((p) => p.situacao === 'enviado');
  const entraram = enviados.filter((p) => p.ultimoAcesso && p.enviadoEm && p.ultimoAcesso > p.enviadoEm).length;
  const numeros = [
    { r: 'A enviar', v: ps.filter((p) => !p.situacao).length },
    { r: 'Enviados', v: enviados.length },
    { r: 'Entraram depois da mensagem', v: entraram },
    { r: `Hoje (ideal até ${POR_DIA})`, v: enviadosHoje },
  ];
  const textoVencido = new Date() >= new Date('2027-01-18T00:00:00-03:00') && d.modelos.abertura.includes('segunda semana de janeiro');

  return (
    <div className="space-y-4">
      {d.semBanco && <p className="text-xs rounded-xl border border-[#5C4400] bg-[#2A2000] text-[#FFD466] p-3">Falta rodar o SQL 195 no Supabase. As mensagens abrem, mas ainda não ficam marcadas como enviadas.</p>}
      {textoVencido && <p className="text-xs rounded-xl border border-[#5C4400] bg-[#2A2000] text-[#FFD466] p-3">O lançamento já passou e a abertura ainda fala na segunda semana de janeiro. Atualize em &quot;Editar textos&quot;.</p>}
      {enviadosHoje >= POR_DIA && <p className="text-xs rounded-xl border border-[#5C4400] bg-[#2A2000] text-[#FFD466] p-3">Já foram {enviadosHoje} mensagens hoje. Continue amanhã para o WhatsApp não tratar como spam.</p>}
      {erro && <p role="alert" className="text-sm rounded-xl border border-[#5C1F1F] bg-[#2A1010] text-[#FF8A8A] p-3">{erro}</p>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {numeros.map((n) => (
          <div key={n.r} className={`${caixa} p-4`}><p className="text-2xl font-black">{n.v}</p><p className="text-xs text-[#A0A0B2]">{n.r}</p></div>
        ))}
      </div>

      {d.pendentes > 0 && (
        <button onClick={onAprovacoes} className={`${caixa} w-full text-left p-3 text-xs text-[#A0A0B2] hover:text-white`}>
          {d.pendentes === 1 ? '1 cadastro espera' : `${d.pendentes} cadastros esperam`} aprovação e ainda não {d.pendentes === 1 ? 'aparece' : 'aparecem'} aqui. <span className="text-[#FF7AA8] font-semibold">Ver aprovações</span>
        </button>
      )}

      <div className="flex flex-wrap gap-2">
        {[{ id: 'todos' as const, nome: 'Todos' }, ...GRUPOS].map((g) => {
          const n = ps.filter((p) => (g.id === 'todos' || p.grupo === g.id) && (ver === 'todos' || (ver === 'enviar') === !p.situacao)).length;
          const on = grupo === g.id;
          return (
            <button key={g.id} onClick={() => setGrupo(g.id)} aria-pressed={on} className={`px-3 min-h-[40px] rounded-full text-xs font-semibold border transition ${on ? 'bg-[#E1306C] border-[#E1306C] text-white' : 'border-[#232230] text-[#A0A0B2] hover:text-white'}`}>
              {g.nome} · {n}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 bg-[#0B0B0E] border border-[#232230] rounded-lg px-3 min-h-[40px] flex-1 min-w-[200px]">
          <Search size={14} className="text-[#8888A0]" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por local, nome ou número" className="bg-transparent text-sm flex-1 min-w-0 focus:outline-none" />
        </label>
        <select value={ver} onChange={(e) => setVer(e.target.value as Ver)} aria-label="Situação" className="bg-[#0B0B0E] border border-[#232230] rounded-lg text-xs px-2.5 min-h-[40px] text-white">
          <option value="enviar">A enviar</option>
          <option value="enviados">Já tratados</option>
          <option value="todos">Todos</option>
        </select>
        <button onClick={() => setTextos(!textos)} aria-expanded={textos} className={botaoLeve}>Editar textos {textos ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</button>
        <button onClick={() => void carregar()} className={botaoLeve} aria-label="Atualizar a lista"><RefreshCw size={14} /></button>
      </div>

      {textos && <Textos modelos={d.modelos} onSalvo={(k, t) => setD((x) => x && { ...x, modelos: { ...x.modelos, [k]: t } })} />}

      {lista.length === 0 && <p className={`${caixa} p-6 text-center text-sm text-[#A0A0B2]`}>{busca ? 'Nenhum parceiro com essa busca.' : ver === 'enviar' ? 'Tudo enviado neste grupo.' : 'Nada por aqui ainda.'}</p>}

      <div className="space-y-2">
        {lista.map((p) => {
          const entrou = p.situacao === 'enviado' && !!p.ultimoAcesso && !!p.enviadoEm && p.ultimoAcesso > p.enviadoEm;
          const preso = ocupado !== null;
          return (
            <div key={p.owner_id} className={`${caixa} p-4`}>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-[200px]">
                  <p className="font-bold text-sm">{p.nome}</p>
                  <p className="text-xs text-[#A0A0B2]">{p.contato || 'Sem nome de contato'} · {p.login || 'sem login'} · {GRUPOS.find((g) => g.id === p.grupo)?.nome}</p>
                  <div className="flex flex-wrap gap-1.5 mt-1.5 text-[11px] font-semibold">
                    {p.faltas.map((f) => <span key={f} className="px-2 py-0.5 rounded-full bg-[#2A2000] text-[#FFD466]">Falta {f}</span>)}
                    <span className="px-2 py-0.5 rounded-full bg-[#232230] text-[#A0A0B2]">{p.primeiroAcesso ? 'Senha vai na mensagem' : 'Já criou senha'}</span>
                    {p.situacao === 'enviado' && <span className="px-2 py-0.5 rounded-full bg-[#0F2A1F] text-[#5EE0A0]">Enviado{p.enviadoEm ? ` ${dia(p.enviadoEm)}` : ''}{p.vezes > 1 ? ` · ${p.vezes}x` : ''}</span>}
                    {entrou && <span className="px-2 py-0.5 rounded-full bg-[#0F2A1F] text-[#5EE0A0]">Entrou no app</span>}
                    {p.situacao === 'nao_quer' && <span className="px-2 py-0.5 rounded-full bg-[#2A1010] text-[#FF8A8A]">Não quer receber</span>}
                  </div>
                </div>
                {p.telefoneOk ? (
                  <button onClick={() => void enviar(p)} disabled={preso} className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl bg-[#E1306C] text-white text-sm font-bold hover:opacity-90 disabled:opacity-50">
                    {ocupado === p.owner_id ? <Loader2 size={16} className="animate-spin" /> : <MessageCircle size={16} />} {p.situacao ? 'Enviar de novo' : 'Enviar WhatsApp'}
                  </button>
                ) : <span className="text-xs text-[#FF8A8A] font-semibold max-w-[220px]">WhatsApp incompleto: corrija em Locais e marcas e em Acessos ao portal.</span>}
                <button onClick={() => setAberto(aberto === p.owner_id ? null : p.owner_id)} aria-expanded={aberto === p.owner_id} className={botaoLeve}>Ver mensagem {aberto === p.owner_id ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</button>
              </div>
              {aberto === p.owner_id && (
                <div className="mt-3 pt-3 border-t border-[#232230]">
                  <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed text-[#D0D0DC] max-w-[640px]">{montarMensagem(p, d.modelos, null)}</p>
                  <div className="flex flex-wrap gap-2 mt-3">
                    {!p.primeiroAcesso && p.telefoneOk && <button disabled={preso} onClick={() => void enviar(p, true)} className={botaoLeve}><KeyRound size={14} /> Pediu senha nova</button>}
                    {p.situacao !== 'nao_quer' && <button disabled={preso} onClick={() => void mudarSituacao(p, 'nao_quer')} className={botaoLeve}>Não quer receber</button>}
                    {p.situacao && <button disabled={preso} onClick={() => void mudarSituacao(p, null)} className={botaoLeve}><Undo2 size={14} /> Voltar para &quot;A enviar&quot;</button>}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Textos({ modelos, onSalvo }: { modelos: Record<ChaveModelo, string>; onSalvo: (k: ChaveModelo, t: string) => void }) {
  const [chave, setChave] = useState<ChaveModelo>('abertura');
  const [texto, setTexto] = useState(modelos.abertura);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [ok, setOk] = useState(false);
  const escolher = (k: ChaveModelo) => {
    if (texto !== modelos[chave] && !window.confirm('Sair sem salvar este texto?')) return;
    setChave(k); setTexto(modelos[k]); setAviso(''); setOk(false);
  };
  const salvar = async (t: string) => {
    setSalvando(true); setAviso(''); setOk(false);
    try {
      const r = await api<{ texto: string }>({ acao: 'modelo', chave, texto: t });
      setTexto(r.texto); onSalvo(chave, r.texto); setOk(true);
    } catch (e) { setAviso((e as Error).message); }
    setSalvando(false);
  };
  return (
    <div className={`${caixa} p-4 space-y-3`}>
      <p className="text-xs text-[#A0A0B2]">A mensagem junta quatro partes: abertura, pedido do grupo, como entrar e fechamento. O que está entre chaves é preenchido sozinho: {'{nome}, {local}, {falta}, {login}, {senha}'}.</p>
      <select value={chave} onChange={(e) => escolher(e.target.value as ChaveModelo)} aria-label="Parte da mensagem" className="w-full bg-[#0B0B0E] border border-[#232230] rounded-lg text-sm px-3 min-h-[44px] text-white">
        {(Object.keys(NOMES_MODELO) as ChaveModelo[]).map((k) => <option key={k} value={k}>{NOMES_MODELO[k]}</option>)}
      </select>
      <textarea value={texto} onChange={(e) => { setTexto(e.target.value); setOk(false); }} rows={9} maxLength={3000} aria-label={NOMES_MODELO[chave]} className="w-full bg-[#0B0B0E] border border-[#232230] rounded-lg text-sm p-3 text-white focus:outline-none focus:border-[#E1306C]" />
      {aviso && <p role="alert" className="text-xs text-[#FF8A8A]">{aviso}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button disabled={salvando || !texto.trim() || texto === modelos[chave]} onClick={() => void salvar(texto)} className="px-4 min-h-[40px] rounded-lg bg-[#E1306C] text-white text-xs font-bold disabled:opacity-40">Salvar texto</button>
        <button disabled={salvando} onClick={() => { if (window.confirm('Voltar ao texto original?')) void salvar(''); }} className={botaoLeve}>Voltar ao original</button>
        {ok && <span className="inline-flex items-center gap-1 text-xs text-[#5EE0A0]"><Check size={14} /> Salvo</span>}
      </div>
    </div>
  );
}
