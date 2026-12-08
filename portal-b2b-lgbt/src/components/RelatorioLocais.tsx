'use client';
// 02/12/2026 — /admin › Relatórios › Locais cadastrados (pedido da Andrea).
// Lista completa dos locais com números no topo, filtros, alertas para a equipe e exportação (Excel/CSV).
// Dados: RPC relatorio_locais_admin() (migration 171, só admin). Só consulta: para editar, toque no local.
import { AlertTriangle, Download, FileSpreadsheet, Loader2, MessageCircle, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { CLASSIFICACOES_LGBT } from '../lib/classificacaoLgbt';
import { rotuloCategoria } from '../lib/limitesCategoria';
import { baixar, gerarCsv, gerarXlsx } from '../lib/planilhaSimples';

type Linha = {
  id: string; nome: string; razao_social: string | null; cnpj: string | null; categoria: string; subcategorias: string[] | null;
  categorias_extra: { categoria: string; subcategorias: string[] | null }[]; cidade: string | null; bairro: string | null;
  classificacao_lgbt: string | null; plano_comercial: string | null; plano_comercial_status: string | null; fundador: boolean;
  status: string; contato_nome: string | null; contato_telefone: string | null; contato_email: string | null; instagram: string | null;
  foto_capa_url: string | null; endereco: string | null; horario: boolean; created_at: string; ultimo_acesso: string | null;
  visualizacoes_30d: number; cliques_30d: number;
};

const PLANO: Record<string, string> = { freemium: 'Gratuito', starter: 'Starter', intermediario: 'Intermediário', premium: 'Premium', fundador: 'Fundador' };
const SITUACAO: Record<string, string> = { ativo: 'Ativo', interesse: 'Pediu o plano', aguardando_pagamento: 'Aguardando pagamento', cancelado: 'Cancelado' };
const STATUS: Record<string, string> = { aprovado: 'Aprovado', pendente: 'Aguardando', rejeitado: 'Recusado', recusado: 'Recusado', inativo: 'Inativo', suspenso: 'Inativo', cancelado: 'Inativo' };
const RELACAO: Record<string, string> = Object.fromEntries(CLASSIFICACOES_LGBT.map((c) => [c.value, c.label]));
const pago = (l: Linha) => !!l.plano_comercial && !['freemium', 'starter'].includes(l.plano_comercial) && l.plano_comercial_status === 'ativo';
const DIA = 86400000;
const dias = (iso: string | null) => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / DIA) : Infinity);
const data = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '');
const norm = (s?: string | null) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const soDigitos = (s?: string | null) => (s || '').replace(/\D/g, '');
const docFmt = (d?: string | null) => {
  const x = soDigitos(d);
  if (x.length === 14) return x.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
  if (x.length === 11) return x.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
  return d || '';
};

function faltas(l: Linha): string[] {
  const f: string[] = [];
  if (!l.foto_capa_url) f.push('sem foto');
  if (!l.endereco) f.push('sem endereço');
  if (!l.horario) f.push('sem horário');
  if (!l.classificacao_lgbt) f.push('sem relação c/ comunidade');
  if (l.nome && !/[a-zà-ÿ]/.test(l.nome)) f.push('nome em CAIXA ALTA');
  return f;
}
const categoriasTexto = (l: Linha) =>
  [rotuloCategoria(l.categoria), ...(l.categorias_extra || []).map((x) => rotuloCategoria(x.categoria))].join(', ');
const subsTexto = (l: Linha) =>
  [...(l.subcategorias || []), ...(l.categorias_extra || []).flatMap((x) => x.subcategorias || [])].join(', ');

type Filtros = {
  busca: string; status: string; categoria: string; soPrincipal: boolean; cidade: string; bairro: string; plano: string;
  relacao: string; de: string; ate: string; incompleto: boolean; semAcesso: boolean;
};
const VAZIO: Filtros = { busca: '', status: '', categoria: '', soPrincipal: false, cidade: '', bairro: '', plano: '', relacao: '', de: '', ate: '', incompleto: false, semAcesso: false };
type Atencao = '' | 'duplicados' | 'esperando' | 'incompletos' | 'gratuitos';

const sel = 'bg-[#0B0B0E] border border-[#232230] rounded-lg text-xs px-2.5 py-2 text-white focus:outline-none focus:border-[#E1306C]';

export default function RelatorioLocais({ onAbrirLocal }: { onAbrirLocal: (id: string, nome: string) => void }) {
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [f, setF] = useState<Filtros>(VAZIO);
  const [atencao, setAtencao] = useState<Atencao>('');
  const [ordem, setOrdem] = useState<{ col: string; asc: boolean }>({ col: 'created_at', asc: false });
  const [mostrar, setMostrar] = useState(50);
  const [avisoLgpd, setAvisoLgpd] = useState<null | 'xlsx' | 'csv'>(null);

  useEffect(() => {
    (async () => {
      const { data: d, error } = await supabase.rpc('relatorio_locais_admin');
      if (error) setErro(/relatorio_locais_admin/.test(error.message) ? 'Rode a migration 171 no Supabase.' : error.message);
      else setLinhas(((d as Linha[]) || []).map((l) => ({ ...l, visualizacoes_30d: Number(l.visualizacoes_30d) || 0, cliques_30d: Number(l.cliques_30d) || 0 })));
      setCarregando(false);
    })();
  }, []);

  // Possíveis duplicados: mesmo nome+cidade, mesmo WhatsApp ou mesmo CNPJ/CPF.
  const duplicados = useMemo(() => {
    const grupos = new Map<string, string[]>();
    const add = (k: string, id: string) => { if (!k) return; grupos.set(k, [...(grupos.get(k) || []), id]); };
    for (const l of linhas) {
      add(`n:${norm(l.nome)}|${norm(l.cidade)}`, l.id);
      const tel = soDigitos(l.contato_telefone).slice(-9);
      if (tel.length >= 8) add(`t:${tel}`, l.id);
      const doc = soDigitos(l.cnpj);
      if (doc.length >= 11) add(`d:${doc}`, l.id);
    }
    const ids = new Set<string>();
    for (const g of grupos.values()) if (new Set(g).size > 1) g.forEach((id) => ids.add(id));
    return ids;
  }, [linhas]);

  const opcoes = useMemo(() => {
    const u = (xs: (string | null | undefined)[]) => Array.from(new Set(xs.filter(Boolean) as string[])).sort((a, b) => a.localeCompare(b, 'pt-BR'));
    return {
      cidades: u(linhas.map((l) => l.cidade)),
      bairros: u(linhas.filter((l) => !f.cidade || l.cidade === f.cidade).map((l) => l.bairro)),
      categorias: u(linhas.flatMap((l) => [l.categoria, ...(l.categorias_extra || []).map((x) => x.categoria)])),
    };
  }, [linhas, f.cidade]);

  const filtradas = useMemo(() => {
    const q = norm(f.busca);
    const qd = soDigitos(f.busca);
    let r = linhas.filter((l) => {
      if (q && !(norm(l.nome).includes(q) || norm(l.razao_social).includes(q) || (qd.length >= 4 && (soDigitos(l.cnpj).includes(qd) || soDigitos(l.contato_telefone).includes(qd))))) return false;
      if (f.status && (STATUS[l.status] || l.status) !== f.status) return false;
      if (f.categoria && l.categoria !== f.categoria && (f.soPrincipal || !(l.categorias_extra || []).some((x) => x.categoria === f.categoria))) return false;
      if (f.cidade && l.cidade !== f.cidade) return false;
      if (f.bairro && l.bairro !== f.bairro) return false;
      if (f.plano && (l.plano_comercial || 'freemium') !== f.plano) return false;
      if (f.relacao && (l.classificacao_lgbt || '__sem') !== f.relacao) return false;
      if (f.de && new Date(l.created_at) < new Date(f.de + 'T00:00:00')) return false;
      if (f.ate && new Date(l.created_at) > new Date(f.ate + 'T23:59:59')) return false;
      if (f.incompleto && faltas(l).length === 0) return false;
      if (f.semAcesso && dias(l.ultimo_acesso) <= 30) return false;
      if (atencao === 'duplicados' && !duplicados.has(l.id)) return false;
      if (atencao === 'esperando' && !(l.status === 'pendente' && dias(l.created_at) > 2)) return false;
      if (atencao === 'incompletos' && faltas(l).length === 0) return false;
      if (atencao === 'gratuitos' && (pago(l) || l.status !== 'aprovado')) return false;
      return true;
    });
    if (atencao === 'gratuitos') return r.sort((a, b) => b.visualizacoes_30d - a.visualizacoes_30d).slice(0, 20);
    if (atencao === 'duplicados') return r.sort((a, b) => norm(a.nome).localeCompare(norm(b.nome)));
    const val = (l: Linha): string | number => {
      switch (ordem.col) {
        case 'nome': return norm(l.nome);
        case 'categoria': return rotuloCategoria(l.categoria);
        case 'cidade': return norm(l.cidade) + '|' + norm(l.bairro);
        case 'plano': return ['fundador', 'premium', 'intermediario', 'starter', 'freemium'].indexOf(l.plano_comercial || 'freemium');
        case 'status': return l.status;
        case 'vis': return l.visualizacoes_30d;
        case 'cli': return l.cliques_30d;
        case 'acesso': return l.ultimo_acesso ? new Date(l.ultimo_acesso).getTime() : 0;
        default: return new Date(l.created_at).getTime();
      }
    };
    r = [...r].sort((a, b) => { const x = val(a), y = val(b); const c = x < y ? -1 : x > y ? 1 : 0; return ordem.asc ? c : -c; });
    return r;
  }, [linhas, f, atencao, ordem, duplicados]);

  const kpi = useMemo(() => {
    const r = filtradas;
    return {
      total: r.length,
      aprovados: r.filter((l) => l.status === 'aprovado').length,
      aguardando: r.filter((l) => l.status === 'pendente').length,
      outros: r.filter((l) => !['aprovado', 'pendente'].includes(l.status)).length,
      pagantes: r.filter(pago).length,
      fundadores: r.filter((l) => l.fundador).length,
      novos7: r.filter((l) => dias(l.created_at) < 7).length,
      novos30: r.filter((l) => dias(l.created_at) < 30).length,
    };
  }, [filtradas]);

  const barras = useMemo(() => {
    const contar = (chave: (l: Linha) => string[]) => {
      const m = new Map<string, number>();
      for (const l of filtradas) for (const k of chave(l)) m.set(k, (m.get(k) || 0) + 1);
      return Array.from(m.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);
    };
    return [
      { titulo: 'Por categoria (principal)', itens: contar((l) => [rotuloCategoria(l.categoria)]) },
      { titulo: 'Por cidade', itens: contar((l) => [l.cidade || '—']) },
      { titulo: 'Por plano', itens: contar((l) => [PLANO[l.plano_comercial || 'freemium'] || l.plano_comercial || '—']) },
      { titulo: 'Relação com a comunidade', itens: contar((l) => [l.classificacao_lgbt ? RELACAO[l.classificacao_lgbt] || l.classificacao_lgbt : 'Não informada']) },
    ];
  }, [filtradas]);

  const contAtencao = useMemo(() => ({
    duplicados: duplicados.size,
    esperando: linhas.filter((l) => l.status === 'pendente' && dias(l.created_at) > 2).length,
    incompletos: linhas.filter((l) => faltas(l).length > 0).length,
  }), [linhas, duplicados]);

  const exportar = (tipo: 'xlsx' | 'csv') => {
    const cab = ['Nome no app', 'Razão social', 'CNPJ/CPF', 'Categoria principal', 'Outras categorias', 'Subcategorias', 'Cidade', 'Bairro',
      'Relação com a comunidade LGBT+', 'Plano', 'Situação do plano', 'Fundador', 'Status', 'Responsável', 'WhatsApp', 'E-mail', 'Instagram',
      'Cadastro', 'Último acesso', 'Visualizações 30 dias', 'Cliques 30 dias', 'O que falta no perfil', 'Possível duplicado'];
    const rows = filtradas.map((l) => [
      l.nome, l.razao_social || '', docFmt(l.cnpj), rotuloCategoria(l.categoria), (l.categorias_extra || []).map((x) => rotuloCategoria(x.categoria)).join(', '),
      subsTexto(l), l.cidade || '', l.bairro || '', l.classificacao_lgbt ? RELACAO[l.classificacao_lgbt] || l.classificacao_lgbt : '',
      PLANO[l.plano_comercial || 'freemium'] || l.plano_comercial || '', SITUACAO[l.plano_comercial_status || ''] || l.plano_comercial_status || '',
      l.fundador ? 'Sim' : 'Não', STATUS[l.status] || l.status, l.contato_nome || '', l.contato_telefone || '', l.contato_email || '', l.instagram || '',
      data(l.created_at), data(l.ultimo_acesso), l.visualizacoes_30d, l.cliques_30d, faltas(l).join(', '), duplicados.has(l.id) ? 'Sim' : '',
    ]);
    const nome = `locais-dicaslgbt-${new Date().toISOString().slice(0, 10)}`;
    baixar(tipo === 'xlsx' ? gerarXlsx(cab, rows) : gerarCsv(cab, rows), `${nome}.${tipo}`);
    setAvisoLgpd(null);
  };

  const Th = ({ col, children }: { col: string; children: React.ReactNode }) => (
    <th
      onClick={() => setOrdem((o) => ({ col, asc: o.col === col ? !o.asc : col === 'nome' || col === 'categoria' || col === 'cidade' }))}
      className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wide text-[#A0A0B2] cursor-pointer select-none whitespace-nowrap hover:text-white"
    >
      {children}{ordem.col === col ? (ordem.asc ? ' ↑' : ' ↓') : ''}
    </th>
  );

  if (carregando) return <div className="py-16 flex justify-center"><Loader2 className="animate-spin text-[#E1306C]" /></div>;
  if (erro) return <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl text-sm">{erro}</div>;

  const filtrosAtivos = JSON.stringify(f) !== JSON.stringify(VAZIO) || atencao !== '';
  const set = (p: Partial<Filtros>) => { setF((x) => ({ ...x, ...p })); setMostrar(50); };

  return (
    <div className="space-y-5">
      {/* Números no topo (respeitam os filtros) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
        {([
          ['Total', kpi.total], ['Aprovados', kpi.aprovados], ['Aguardando', kpi.aguardando], ['Recusados/inativos', kpi.outros],
          ['Pagantes', kpi.pagantes], ['Fundadores', kpi.fundadores], ['Novos 7 dias', kpi.novos7], ['Novos 30 dias', kpi.novos30],
        ] as [string, number][]).map(([t, n]) => (
          <div key={t} className="bg-[#161520] border border-[#232230] rounded-xl p-3">
            <p className="text-[10px] font-bold uppercase text-[#A0A0B2]">{t}</p>
            <p className="text-2xl font-black mt-1">{n}</p>
          </div>
        ))}
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-3">
        {barras.map((b) => {
          const max = Math.max(1, ...b.itens.map((i) => i[1]));
          return (
            <div key={b.titulo} className="bg-[#161520] border border-[#232230] rounded-xl p-3">
              <p className="text-xs font-bold mb-2">{b.titulo}</p>
              <div className="space-y-1.5">
                {b.itens.map(([k, n]) => (
                  <div key={k} className="text-[11px]">
                    <div className="flex justify-between gap-2"><span className="truncate text-[#CFCFE0]">{k}</span><span className="font-bold">{n}</span></div>
                    <div className="h-1.5 rounded-full bg-[#232230] mt-0.5"><div className="h-1.5 rounded-full bg-[#E1306C]" style={{ width: `${(n / max) * 100}%` }} /></div>
                  </div>
                ))}
                {b.itens.length === 0 && <p className="text-[11px] text-[#626274]">Sem dados.</p>}
              </div>
            </div>
          );
        })}
      </div>

      {/* Precisa de atenção */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-[#A0A0B2] inline-flex items-center gap-1"><AlertTriangle size={13} /> Precisa de atenção:</span>
        {([
          ['duplicados', `Possíveis duplicados (${contAtencao.duplicados})`],
          ['esperando', `Aguardando há +2 dias (${contAtencao.esperando})`],
          ['incompletos', `Perfil incompleto (${contAtencao.incompletos})`],
          ['gratuitos', 'Gratuitos mais vistos no mês (top 20) — para vendas'],
        ] as [Atencao, string][]).map(([id, t]) => (
          <button key={id} onClick={() => { setAtencao((a) => (a === id ? '' : id)); setMostrar(50); }}
            className={`text-[11px] font-semibold rounded-full px-3 py-1.5 border ${atencao === id ? 'bg-[#E1306C] border-[#E1306C] text-white' : 'border-[#33324A] text-[#CFCFE0] hover:border-[#E1306C]/50'}`}>
            {t}
          </button>
        ))}
      </div>

      {/* Filtros */}
      <div className="bg-[#161520] border border-[#232230] rounded-xl p-3 space-y-2">
        <div className="flex flex-wrap gap-2 items-center">
          <div className="relative flex-1 min-w-[220px]">
            <Search size={14} className="absolute left-2.5 top-2.5 text-[#626274]" />
            <input value={f.busca} onChange={(e) => set({ busca: e.target.value })} placeholder="Buscar por nome, razão social, CNPJ/CPF ou WhatsApp"
              className={`${sel} w-full pl-8`} />
          </div>
          <select className={sel} value={f.status} onChange={(e) => set({ status: e.target.value })}>
            <option value="">Status: todos</option>{['Aprovado', 'Aguardando', 'Recusado', 'Inativo'].map((s) => <option key={s}>{s}</option>)}
          </select>
          <select className={sel} value={f.categoria} onChange={(e) => set({ categoria: e.target.value })}>
            <option value="">Categoria: todas</option>{opcoes.categorias.map((c) => <option key={c} value={c}>{rotuloCategoria(c)}</option>)}
          </select>
          {f.categoria && (
            <select className={sel} value={f.soPrincipal ? 's' : 'n'} onChange={(e) => set({ soPrincipal: e.target.value === 's' })}>
              <option value="n">incluir extras</option><option value="s">só principal</option>
            </select>
          )}
          <select className={sel} value={f.cidade} onChange={(e) => set({ cidade: e.target.value, bairro: '' })}>
            <option value="">Cidade: todas</option>{opcoes.cidades.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select className={sel} value={f.bairro} onChange={(e) => set({ bairro: e.target.value })}>
            <option value="">Bairro: todos</option>{opcoes.bairros.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select className={sel} value={f.plano} onChange={(e) => set({ plano: e.target.value })}>
            <option value="">Plano: todos</option>{Object.entries(PLANO).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
          </select>
          <select className={sel} value={f.relacao} onChange={(e) => set({ relacao: e.target.value })}>
            <option value="">Relação c/ comunidade: todas</option>
            {CLASSIFICACOES_LGBT.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            <option value="__sem">Não informada</option>
          </select>
        </div>
        <div className="flex flex-wrap gap-3 items-center text-xs text-[#CFCFE0]">
          <span>Cadastro de</span><input type="date" className={sel} value={f.de} onChange={(e) => set({ de: e.target.value })} />
          <span>até</span><input type="date" className={sel} value={f.ate} onChange={(e) => set({ ate: e.target.value })} />
          <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" className="accent-[#E1306C]" checked={f.incompleto} onChange={(e) => set({ incompleto: e.target.checked })} /> Perfil incompleto</label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" className="accent-[#E1306C]" checked={f.semAcesso} onChange={(e) => set({ semAcesso: e.target.checked })} /> Sem acesso há +30 dias</label>
          {filtrosAtivos && <button onClick={() => { setF(VAZIO); setAtencao(''); }} className="inline-flex items-center gap-1 text-[#F9A8C9] font-semibold"><X size={12} /> Limpar filtros</button>}
          <div className="ml-auto flex gap-2">
            <button onClick={() => setAvisoLgpd('xlsx')} className="inline-flex items-center gap-1.5 bg-[#E1306C] hover:bg-[#C2285C] text-white font-bold px-3 py-2 rounded-lg"><FileSpreadsheet size={14} /> Baixar Excel</button>
            <button onClick={() => setAvisoLgpd('csv')} className="inline-flex items-center gap-1.5 bg-[#232230] hover:bg-[#2D2B3D] text-white font-bold px-3 py-2 rounded-lg"><Download size={14} /> CSV</button>
          </div>
        </div>
      </div>

      {avisoLgpd && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 text-xs text-amber-200 flex flex-wrap items-center gap-3">
          <span className="flex-1">Contém dados de contato dos parceiros (LGPD). Use só para trabalho da equipe. Vão {filtradas.length} locais, exatamente como estão filtrados.</span>
          <button onClick={() => exportar(avisoLgpd)} className="bg-amber-400 text-black font-bold px-3 py-1.5 rounded-lg">Entendi, baixar</button>
          <button onClick={() => setAvisoLgpd(null)} className="text-amber-200 font-semibold">Cancelar</button>
        </div>
      )}

      {/* Tabela */}
      <div className="bg-[#161520] border border-[#232230] rounded-xl overflow-auto max-h-[70vh]">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-[#1B1A26] z-10">
            <tr>
              <Th col="nome">Local</Th><Th col="categoria">Categorias</Th><Th col="cidade">Cidade · bairro</Th>
              <th className="px-3 py-2 text-left text-[10px] font-bold uppercase text-[#A0A0B2]">Comunidade</th>
              <Th col="plano">Plano</Th><Th col="status">Status</Th>
              <th className="px-3 py-2 text-left text-[10px] font-bold uppercase text-[#A0A0B2]">Responsável</th>
              <Th col="created_at">Cadastro</Th><Th col="acesso">Último acesso</Th><Th col="vis">Vis. 30d</Th><Th col="cli">Cliques 30d</Th>
              <th className="px-3 py-2 text-left text-[10px] font-bold uppercase text-[#A0A0B2]">Perfil</th>
            </tr>
          </thead>
          <tbody>
            {filtradas.slice(0, mostrar).map((l) => {
              const fl = faltas(l);
              const wa = soDigitos(l.contato_telefone);
              return (
                <tr key={l.id} onClick={() => onAbrirLocal(l.id, l.nome)} className="border-t border-[#232230] hover:bg-[#1D1C2A] cursor-pointer align-top">
                  <td className="px-3 py-2 min-w-[180px]">
                    <p className="font-bold text-white">{l.nome}{l.fundador && <span className="ml-1 text-[#FFD54F]">★</span>}</p>
                    {l.razao_social && <p className="text-[10px] text-[#8888A0]">{l.razao_social}</p>}
                    <p className="text-[10px] text-[#626274]">{docFmt(l.cnpj)}</p>
                    {duplicados.has(l.id) && <span className="text-[10px] font-bold text-amber-400">possível duplicado</span>}
                  </td>
                  <td className="px-3 py-2 min-w-[150px]">
                    <p className="font-semibold">{rotuloCategoria(l.categoria)}</p>
                    {(l.categorias_extra || []).length > 0 && <p className="text-[10px] text-[#A0A0B2]">+ {(l.categorias_extra || []).map((x) => rotuloCategoria(x.categoria)).join(', ')}</p>}
                    {subsTexto(l) && <p className="text-[10px] text-[#626274]">{subsTexto(l)}</p>}
                  </td>
                  <td className="px-3 py-2">{l.cidade || '—'}<p className="text-[10px] text-[#8888A0]">{l.bairro}</p></td>
                  <td className="px-3 py-2 text-[11px]">{l.classificacao_lgbt ? RELACAO[l.classificacao_lgbt] : <span className="text-amber-400">—</span>}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{PLANO[l.plano_comercial || 'freemium']}<p className="text-[10px] text-[#8888A0]">{l.plano_comercial && l.plano_comercial !== 'freemium' ? SITUACAO[l.plano_comercial_status || ''] || '' : ''}</p></td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${l.status === 'aprovado' ? 'bg-emerald-500/15 text-emerald-400' : l.status === 'pendente' ? 'bg-amber-500/15 text-amber-400' : 'bg-[#232230] text-[#A0A0B2]'}`}>{STATUS[l.status] || l.status}</span>
                  </td>
                  <td className="px-3 py-2 min-w-[150px]" onClick={(e) => e.stopPropagation()}>
                    <p>{l.contato_nome || '—'}</p>
                    {wa && <a href={`https://wa.me/${wa.length <= 11 ? '55' + wa : wa}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] text-emerald-400 font-semibold"><MessageCircle size={11} /> {l.contato_telefone}</a>}
                    {l.contato_email && <p className="text-[10px] text-[#8888A0] truncate max-w-[180px]">{l.contato_email}</p>}
                    {l.instagram && <p className="text-[10px] text-[#8888A0]">@{l.instagram.replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/$/, '')}</p>}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">{data(l.created_at)}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{l.ultimo_acesso ? data(l.ultimo_acesso) : <span className="text-[#626274]">nunca</span>}</td>
                  <td className="px-3 py-2 text-right font-semibold">{l.visualizacoes_30d}</td>
                  <td className="px-3 py-2 text-right font-semibold">{l.cliques_30d}</td>
                  <td className="px-3 py-2 min-w-[130px]">
                    {fl.length === 0 ? <span className="text-[10px] font-bold text-emerald-400">completo</span> : <span className="text-[10px] text-amber-400">{fl.join(' · ')}</span>}
                  </td>
                </tr>
              );
            })}
            {filtradas.length === 0 && <tr><td colSpan={12} className="px-3 py-8 text-center text-[#626274]">Nenhum local com esses filtros.</td></tr>}
          </tbody>
        </table>
      </div>
      {filtradas.length > mostrar && (
        <div className="flex justify-center">
          <button onClick={() => setMostrar((m) => m + 50)} className="text-xs font-bold text-[#E1306C]">Mostrar mais ({filtradas.length - mostrar} restantes)</button>
        </div>
      )}
      <p className="text-[11px] text-[#626274]">
        Toque em um local para abrir a ficha dele em Locais e marcas. &ldquo;Último acesso&rdquo; = último login do dono no portal/app. Visualizações e cliques contam os últimos 30 dias.
      </p>
    </div>
  );
}
