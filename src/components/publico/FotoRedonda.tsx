// 02/12/2026 — imagem dentro da bolinha (lista das categorias, página da casa, Trip, Mapa).
// Logo: inteiro, sem cortar, sobre um círculo branco com margem — logos largos ou transparentes
// (ex.: VEZPA preto em fundo transparente) ficavam cortados e sumiam no fundo escuro.
// Foto (sem logo): preenche a bolinha, como antes.
import { Image, StyleSheet, View } from 'react-native';

// 03/12/2026: "raio" arredonda a própria imagem (no iOS o fundo branco do logo às vezes escapa do recorte do pai e a bolinha parece quadrada na lateral).
export default function FotoRedonda({ logo, foto, raio }: { logo?: string | null; foto?: string | null; raio?: number }) {
  const r = raio != null ? { borderRadius: raio, overflow: 'hidden' as const } : null;
  if (logo) {
    return (
      <View style={[StyleSheet.absoluteFill, s.fundoLogo, r]}>
        <Image source={{ uri: logo }} style={s.logo} resizeMode="contain" accessibilityIgnoresInvertColors />
      </View>
    );
  }
  if (foto) return <Image source={{ uri: foto }} style={[StyleSheet.absoluteFill, r]} resizeMode="cover" accessibilityIgnoresInvertColors />;
  return null;
}

const s = StyleSheet.create({
  fundoLogo: { backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  logo: { width: '76%', height: '76%' },
});
