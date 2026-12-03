// 03/12/2026 — imagem em tela cheia com ZOOM de dois dedos (cartaz da semana, flyers, páginas do cardápio).
// Pinça para aumentar (até 5x), arrasta para andar pela imagem, toque duplo não é necessário. Botão X para fechar.
import { Feather } from '@expo/vector-icons';
import { Image, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function ZoomImagem({ uri, aoFechar, dica = 'Use dois dedos para aumentar' }: { uri: string | null; aoFechar: () => void; dica?: string }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={!!uri} transparent animationType="fade" onRequestClose={aoFechar}>
      <View style={s.fundo}>
        <ScrollView
          style={StyleSheet.absoluteFill}
          contentContainerStyle={{ width, height, alignItems: 'center', justifyContent: 'center' }}
          maximumZoomScale={5}
          minimumZoomScale={1}
          bouncesZoom
          centerContent
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
        >
          {!!uri && <Image source={{ uri }} style={{ width, height: height - insets.top - insets.bottom - 80 }} resizeMode="contain" />}
        </ScrollView>
        <TouchableOpacity onPress={aoFechar} style={[s.fechar, { top: insets.top + 10 }]} accessibilityRole="button" accessibilityLabel="Fechar" hitSlop={10}>
          <Feather name="x" size={22} color="#FFF" />
        </TouchableOpacity>
        <Text pointerEvents="none" style={[s.dica, { bottom: insets.bottom + 18 }]}>{dica}</Text>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)' },
  fechar: { position: 'absolute', right: 16, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  dica: { position: 'absolute', alignSelf: 'center', color: 'rgba(255,255,255,0.55)', fontSize: 13 },
});
