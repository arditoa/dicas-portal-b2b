// 18/12/2026 — Vídeo de apresentação tocando dentro do app, em tela cheia (só na versão das lojas com o player).
import { Feather } from '@expo/vector-icons';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { moduloVideo } from '../../lib/videoNativo';

export default function PlayerVideo({ url, aoFechar }: { url: string | null; aoFechar: () => void }) {
  const V = moduloVideo();
  if (!V || !url) return null;
  return (
    <Modal visible animationType="fade" onRequestClose={aoFechar} supportedOrientations={['portrait', 'landscape']}>
      <Tela V={V} url={url} aoFechar={aoFechar} />
    </Modal>
  );
}

function Tela({ V, url, aoFechar }: { V: any; url: string; aoFechar: () => void }) {
  const insets = useSafeAreaInsets();
  const player = V.useVideoPlayer(url, (p: any) => { p.loop = false; p.play(); });
  return (
    <View style={s.fundo}>
      <V.VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls allowsFullscreen={false} allowsPictureInPicture={false} />
      <Pressable onPress={aoFechar} style={[s.fechar, { top: insets.top + 8 }]} accessibilityRole="button" accessibilityLabel="Fechar o vídeo" hitSlop={8}>
        <Feather name="x" size={22} color="#FFFFFF" />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: '#000000' },
  fechar: { position: 'absolute', right: 16, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
});
