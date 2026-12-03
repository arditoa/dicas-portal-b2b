// Selo de Membro Fundador (design nov/2026): o selo redondo oficial (arte da marca) colado no canto da foto
// do fundador. Substitui o contorno neon/arco-íris em volta dos cartões.
// Uso: envolva a foto com <ComSeloFundador ativo={ehFundador}> — o selo fica no canto de baixo à direita,
// um pouco para fora da foto, como um adesivo. <SeloFundador /> sozinho desenha só o selo.
import { ReactNode } from 'react';
import { Image, StyleProp, View, ViewStyle } from 'react-native';

const SELO = require('../assets/images/selo-membro-fundador.png');
// 02/12/2026 — versão mini (mesmo degradê da arte oficial, só a estrela, borda branca): legível de 20 a 40 px.
// A arte completa (com o texto) só aparece a partir de 48 px, onde dá para ler.
const SELO_MINI = require('../assets/images/selo-fundador-mini.png');

// 03/12/2026 — mini: força a versão só com a estrela (bolinha "Destaques" da Home, como era antes).
export default function SeloFundador({ tamanho = 26, style, mini }: { tamanho?: number; style?: StyleProp<ViewStyle>; mini?: boolean }) {
  return (
    <View
      style={[{ width: tamanho, height: tamanho, borderRadius: tamanho / 2, shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 3 }, style]}
      accessible
      accessibilityLabel="Membro Fundador"
    >
      <Image source={mini || tamanho < 48 ? SELO_MINI : SELO} style={{ width: tamanho, height: tamanho }} resizeMode="contain" />
    </View>
  );
}

// Foto + selo no canto. "canto" escolhe o lado; "sobra" é quanto o selo passa da borda da foto.
export function ComSeloFundador({
  ativo,
  children,
  tamanho = 26,
  canto = 'baixoDireita',
  sobra = 4,
}: {
  ativo: boolean;
  children: ReactNode;
  tamanho?: number;
  canto?: 'baixoDireita' | 'cimaDireita' | 'cimaEsquerda';
  sobra?: number;
}) {
  if (!ativo) return <>{children}</>;
  const pos: ViewStyle =
    canto === 'cimaEsquerda' ? { top: -sobra, left: -sobra } : canto === 'cimaDireita' ? { top: -sobra, right: -sobra } : { bottom: -sobra, right: -sobra };
  return (
    <View style={{ position: 'relative' }}>
      {children}
      <SeloFundador tamanho={tamanho} style={{ position: 'absolute', zIndex: 2, ...pos }} />
    </View>
  );
}
