// Versão web (link de demonstração): o react-native-maps não existe no navegador e derrubava
// a tela inteira. Aqui o mapa vira uma vitrine parada, sem toque; no app instalado ele é interativo.
import { Feather } from '@expo/vector-icons';
import { Text, View } from 'react-native';

export default function MapaWeb({ style }: { style?: any; children?: any; [k: string]: any }) {
  return (
    <View
      style={[style, { backgroundColor: '#14131C', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 }]}
      pointerEvents="none"
    >
      <Feather name="map" size={40} color="#E1306C" />
      <Text style={{ color: '#FFF', fontSize: 16, fontWeight: '700', textAlign: 'center' }}>Mapa dos lugares perto de você</Text>
      <Text style={{ color: '#A0A0B2', fontSize: 13, textAlign: 'center' }}>No app instalado, o mapa é interativo: toque nos pinos para ver cada lugar.</Text>
    </View>
  );
}
export function Marker(_: any) { return null; }
export function Callout(_: any) { return null; }
