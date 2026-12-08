'use client';
// 02/12/2026 — Andrea: deixar claro, com um tick, a "Relação com a comunidade LGBT+".
// Componente único: cadastro do local, cadastro de festa, Minha Página e /admin.
// Escolha única (marcar outra troca). `permiteDesmarcar` = tocar de novo desmarca (Minha Página e /admin).
import { CLASSIFICACOES_LGBT } from '../../lib/classificacaoLgbt';
import Tick from './Tick';

export default function SeletorRelacaoComunidade({
  valor,
  onChange,
  disabled,
  permiteDesmarcar = false,
  obrigatorio = true,
  erro = false,
  compacto = false,
  sobre = 'o local',
}: {
  valor: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  permiteDesmarcar?: boolean;
  obrigatorio?: boolean;
  erro?: boolean;
  compacto?: boolean;
  /** 'o local' ou 'o evento' */
  sobre?: string;
}) {
  return (
    <div role="radiogroup" aria-label="Relação com a comunidade LGBT+">
      <p className="text-[11px] font-bold text-[#A0A0B2] uppercase mb-1">
        Relação com a comunidade LGBT+{obrigatorio ? ' *' : ''}
      </p>
      <p className="text-xs text-[#CFCFE0] mb-3">Marque a opção que melhor descreve {sobre}.</p>
      <div className="flex flex-col gap-2">
        {CLASSIFICACOES_LGBT.map((c) => {
          const ativo = valor === c.value;
          return (
            <button
              key={c.value}
              type="button"
              role="radio"
              aria-checked={ativo}
              disabled={disabled}
              onClick={() => onChange(ativo ? (permiteDesmarcar ? '' : c.value) : c.value)}
              className={`flex items-start gap-3 text-left rounded-xl transition ${compacto ? 'px-3 py-2.5' : 'px-4 py-3'} ${
                ativo
                  ? 'bg-[#E1306C]/10 border-2 border-[#E1306C]'
                  : 'bg-[#161520] border-2 border-[#232230] hover:border-[#E1306C]/40'
              } disabled:opacity-60`}
            >
              <span className="mt-0.5"><Tick marcado={ativo} /></span>
              <span className="min-w-0">
                <span className={`block text-sm font-bold ${ativo ? 'text-white' : 'text-[#E5E5F0]'}`}>
                  {c.emoji} {c.label}
                </span>
                {!compacto && <span className="block text-xs text-[#A0A0B2] mt-1 leading-relaxed">{c.descricao}</span>}
              </span>
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-[#626274] mt-2">
        Metodologia da Câmara de Comércio LGBT+. Escolha uma opção{permiteDesmarcar ? ' (toque de novo para desmarcar)' : ''}.
      </p>
      {erro && <p className="text-xs font-semibold text-red-400 mt-2">Marque a relação com a comunidade LGBT+.</p>}
    </div>
  );
}
