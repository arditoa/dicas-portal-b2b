// 18/12/2026 — mini mapa da bolinha "Endereço" (só um pino, sem mexer). Tocar abre a rota (quem chama decide).
import { Pressable, StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

export default function MiniMapa({ lat, lng, aoTocar }: { lat: number; lng: number; aoTocar: () => void }) {
  return (
    <Pressable onPress={aoTocar} style={s.caixa} accessibilityRole="button" accessibilityLabel="Mapa. Toque para abrir a rota">
      <MapView
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
        liteMode
        scrollEnabled={false}
        zoomEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        initialRegion={{ latitude: lat, longitude: lng, latitudeDelta: 0.006, longitudeDelta: 0.006 }}
      >
        <Marker coordinate={{ latitude: lat, longitude: lng }} />
      </MapView>
    </Pressable>
  );
}

const s = StyleSheet.create({
  caixa: { height: 160, borderRadius: 16, overflow: 'hidden', backgroundColor: '#1C1730', marginTop: 12 },
});
