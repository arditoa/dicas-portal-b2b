// 23/11 — alvos do guia rápido (coach marks): cada parte da tela que o guia aponta se registra aqui com a posição
// na janela (measureInWindow). O TourInicial lê essas posições para recortar o "buraco" e apontar a dica.
import { useCallback, useRef } from 'react';

export type Retangulo = { x: number; y: number; w: number; h: number };
const alvos: Record<string, Retangulo> = {};
export const posicaoDoAlvo = (chave: string): Retangulo | null => alvos[chave] || null;

export function useAlvoTour(chave: string) {
  const ref = useRef<any>(null);
  const onLayout = useCallback(() => {
    // espera o layout assentar antes de medir
    setTimeout(() => ref.current?.measureInWindow?.((x: number, y: number, w: number, h: number) => {
      if (w > 0 && h > 0) alvos[chave] = { x, y, w, h };
    }), 50);
  }, [chave]);
  return { ref, onLayout, collapsable: false as const };
}
