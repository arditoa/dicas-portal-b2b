'use client';
// 02/12/2026 — Andrea: o local pode marcar mais de uma categoria (até 3) e mais de uma subcategoria
// em cada (até 3). A PRIMEIRA marcada é a principal: é nela que o local ganha destaque (banners,
// vagas pagas, ofertas). Nas outras ele aparece só na lista. Usado no cadastro, na Minha Página e no /admin.
import { Star } from 'lucide-react';
import { SUBCATEGORIAS_APP } from '../../lib/subcategoriasApp';
import {
  CATEGORIAS_CADASTRO,
  EscolhaCategoria,
  MAX_CATEGORIAS,
  MAX_SUBCATEGORIAS_POR_CATEGORIA,
  rotuloCategoria,
  temListaSub,
} from '../../lib/limitesCategoria';
import Tick from './Tick';

const inputClass =
  'w-full bg-[#161520] border border-[#232230] rounded-xl py-2.5 px-3 text-white text-sm focus:outline-none focus:border-[#E1306C] disabled:opacity-60';

export default function SeletorCategorias({
  escolhas,
  onChange,
  disabled,
  semLimite = false,
  onFestaAvulsa,
  erro = false,
}: {
  escolhas: EscolhaCategoria[];
  onChange: (e: EscolhaCategoria[]) => void;
  disabled?: boolean;
  /** /admin: pode passar de 3 categorias / 3 subcategorias (mostra aviso). */
  semLimite?: boolean;
  /** Cadastro público: pílula "Festa avulsa" em Festas & Eventos troca a tela para o cadastro de festa. */
  onFestaAvulsa?: () => void;
  erro?: boolean;
}) {
  const maxCat = semLimite ? 99 : MAX_CATEGORIAS;
  const maxSub = semLimite ? 99 : MAX_SUBCATEGORIAS_POR_CATEGORIA;
  const marcadas = escolhas.map((e) => e.categoria);
  const cheio = escolhas.length >= maxCat;

  const alternarCategoria = (cat: string) => {
    if (marcadas.includes(cat)) onChange(escolhas.filter((e) => e.categoria !== cat));
    else if (!cheio) onChange([...escolhas, { categoria: cat, subcategorias: [], livre: '' }]);
  };
  const tornarPrincipal = (cat: string) => {
    const e = escolhas.find((x) => x.categoria === cat);
    if (e) onChange([e, ...escolhas.filter((x) => x.categoria !== cat)]);
  };
  const atualizar = (cat: string, mudar: (e: EscolhaCategoria) => EscolhaCategoria) =>
    onChange(escolhas.map((e) => (e.categoria === cat ? mudar(e) : e)));
  const alternarSub = (cat: string, sub: string) =>
    atualizar(cat, (e) => {
      if (e.subcategorias.includes(sub)) return { ...e, subcategorias: e.subcategorias.filter((s) => s !== sub) };
      if (e.subcategorias.length >= maxSub) return e;
      return { ...e, subcategorias: [...e.subcategorias, sub] };
    });

  return (
    <div className="space-y-4">
      <div>
        <p className="text-[11px] font-bold text-[#A0A0B2] uppercase mb-1">Em quais categorias seu local aparece? *</p>
        <p className="text-xs text-[#CFCFE0] leading-relaxed">
          Marque até {MAX_CATEGORIAS}. A <b className="text-white">principal</b> é onde seu local ganha destaque (banners e ofertas do
          plano); nas outras ele aparece na lista da categoria.
        </p>
        {semLimite && escolhas.length > MAX_CATEGORIAS && (
          <p className="text-xs text-amber-400 mt-1">Acima do limite do parceiro ({MAX_CATEGORIAS}) — só a equipe pode fazer isso.</p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {CATEGORIAS_CADASTRO.map((c) => {
          const idx = marcadas.indexOf(c.value);
          const ativo = idx >= 0;
          const bloqueado = !ativo && cheio;
          return (
            <div
              key={c.value}
              className={`rounded-xl border-2 transition ${
                ativo ? 'border-[#E1306C] bg-[#E1306C]/10' : 'border-[#232230] bg-[#161520]'
              } ${bloqueado ? 'opacity-40' : ''}`}
            >
              <button
                type="button"
                role="checkbox"
                aria-checked={ativo}
                disabled={disabled || bloqueado}
                onClick={() => alternarCategoria(c.value)}
                className="w-full flex items-center gap-3 px-3 py-2.5 text-left"
              >
                <Tick marcado={ativo} quadrado />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-white">{c.label}</span>
                  {c.emBreve && <span className="block text-[10px] text-[#D8B4FE]">em breve no app — já pode se cadastrar</span>}
                </span>
                {idx === 0 && (
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#E1306C] px-2 py-0.5 text-[10px] font-bold text-white">
                    <Star className="w-3 h-3" /> Principal · destaque
                  </span>
                )}
                {idx > 0 && (
                  <span className="shrink-0 rounded-full bg-[#2A2A38] px-2 py-0.5 text-[10px] font-semibold text-[#CFCFE0]">Aparece na lista</span>
                )}
              </button>
              {idx > 0 && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => tornarPrincipal(c.value)}
                  className="w-full border-t border-[#E1306C]/20 px-3 py-1.5 text-left text-[11px] font-semibold text-[#F9A8C9] hover:text-white"
                >
                  Tornar principal
                </button>
              )}
            </div>
          );
        })}
      </div>
      {cheio && !semLimite && (
        <p className="text-xs text-[#A0A0B2]">Limite de {MAX_CATEGORIAS} categorias. Desmarque uma para trocar.</p>
      )}

      {escolhas.map((e, i) => {
        const lista = SUBCATEGORIAS_APP[e.categoria]?.itens ?? [];
        const comLista = temListaSub(e.categoria);
        const cheioSub = e.subcategorias.length >= maxSub;
        return (
          <div key={e.categoria} className="rounded-xl border border-[#232230] bg-[#0B0B0E] p-3">
            <p className="text-xs font-bold text-white mb-0.5">
              {rotuloCategoria(e.categoria)} — tipos {i === 0 && <span className="text-[#F9A8C9] font-semibold">(principal)</span>}
            </p>
            {comLista ? (
              <>
                <p className="text-[11px] text-[#8888A0] mb-2">Marque até {MAX_SUBCATEGORIAS_POR_CATEGORIA}. Seu local aparece em cada tipo marcado.</p>
                <div className="flex flex-wrap gap-2">
                  {lista.map((s) => {
                    const on = e.subcategorias.includes(s.rotulo);
                    const off = !on && cheioSub;
                    return (
                      <button
                        key={s.chave}
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        disabled={disabled || off}
                        onClick={() => alternarSub(e.categoria, s.rotulo)}
                        className={`inline-flex items-center gap-2 rounded-full border-2 px-3 py-1.5 text-xs font-semibold transition ${
                          on ? 'border-[#E1306C] bg-[#E1306C]/15 text-white' : 'border-[#232230] bg-[#161520] text-[#CFCFE0]'
                        } ${off ? 'opacity-40' : ''}`}
                      >
                        <Tick marcado={on} tamanho={16} />
                        {s.rotulo}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={e.subcategorias.includes('__outros__')}
                    disabled={disabled || (!e.subcategorias.includes('__outros__') && cheioSub)}
                    onClick={() => alternarSub(e.categoria, '__outros__')}
                    className={`inline-flex items-center gap-2 rounded-full border-2 border-dashed px-3 py-1.5 text-xs font-semibold ${
                      e.subcategorias.includes('__outros__') ? 'border-[#E1306C] text-white' : 'border-[#3A3A4C] text-[#A0A0B2]'
                    }`}
                  >
                    <Tick marcado={e.subcategorias.includes('__outros__')} tamanho={16} />
                    Outra (não está na lista)
                  </button>
                  {e.categoria === 'eventos' && onFestaAvulsa && (
                    <button
                      type="button"
                      onClick={onFestaAvulsa}
                      className="inline-flex items-center rounded-full border-2 border-dashed border-[#7E57C2] px-3 py-1.5 text-xs font-semibold text-[#D8B4FE]"
                    >
                      Só uma festa com data? Cadastrar festa avulsa →
                    </button>
                  )}
                </div>
                {e.subcategorias.includes('__outros__') && (
                  <input
                    type="text"
                    maxLength={60}
                    value={e.livre}
                    onChange={(ev) => atualizar(e.categoria, (x) => ({ ...x, livre: ev.target.value }))}
                    placeholder="Qual é o seu tipo de negócio?"
                    className={`${inputClass} mt-2`}
                    disabled={disabled}
                  />
                )}
                {erro && e.subcategorias.length === 0 && (
                  <p className="text-xs font-semibold text-red-400 mt-2">Marque pelo menos 1 tipo.</p>
                )}
              </>
            ) : (
              <>
                <p className="text-[11px] text-[#8888A0] mb-2">Esta categoria ainda não tem lista pronta: escreva como você define o seu negócio (opcional).</p>
                <input
                  type="text"
                  maxLength={60}
                  value={e.livre}
                  onChange={(ev) => atualizar(e.categoria, (x) => ({ ...x, livre: ev.target.value }))}
                  placeholder="Qual é o seu tipo de negócio?"
                  className={inputClass}
                  disabled={disabled}
                />
              </>
            )}
          </div>
        );
      })}
      {erro && escolhas.length === 0 && <p className="text-xs font-semibold text-red-400">Marque pelo menos 1 categoria.</p>}
    </div>
  );
}
