// 02/12/2026 — marca de seleção única do portal (círculo vazio / círculo rosa com ✓).
// Usada na Relação com a comunidade LGBT+, nas categorias e nas subcategorias do cadastro.
import { Check } from 'lucide-react';

export default function Tick({ marcado, tamanho = 22, quadrado = false }: { marcado: boolean; tamanho?: number; quadrado?: boolean }) {
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center border-2 transition ${quadrado ? 'rounded-md' : 'rounded-full'} ${
        marcado ? 'bg-[#E1306C] border-[#E1306C]' : 'bg-transparent border-[#4A4A5C]'
      }`}
      style={{ width: tamanho, height: tamanho }}
    >
      {marcado && <Check className="text-white" style={{ width: tamanho * 0.62, height: tamanho * 0.62 }} strokeWidth={3.2} />}
    </span>
  );
}
