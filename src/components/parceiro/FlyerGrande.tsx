// 17/12/2026 — Foto em evidência no Modo parceiro (Instagram, Shotgun e Sympla): a arte inteira, na largura toda, sem cortar o texto.
// Carrossel desliza para o lado, com contador e miniaturas embaixo (o bar posta a semana na capa e um flyer por dia nas outras).
// Tocar na foto abre em tela cheia.
import { Feather } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import { Image, Modal, NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';

export type FotoGrande = { id: string; imagem: string; rotulo?: string | null };

export default function FlyerGrande({ fotos, corTexto, aoMudar, raio = 16 }: {
  fotos: FotoGrande[]; corTexto: string; aoMudar?: (f: FotoGrande) => void; raio?: number;
}) {
  const [larg, setLarg] = useState(0);
  const [i, setI] = useState(0);
  const [cheia, setCheia] = useState(false);
  const fita = useRef<{ scrollTo: (o: { x: number; animated: boolean }) => void } | null>(null);
  const tela = useWindowDimensions();
  const atual = Math.min(i, Math.max(0, fotos.length - 1));
  const varias = fotos.length > 1;

  const ir = (n: number) => {
    if (n === atual || !fotos[n]) return;
    setI(n);
    aoMudar?.(fotos[n]);
  };
  const aoRolar = (e: NativeSyntheticEvent<NativeScrollEvent>) => { if (larg) ir(Math.round(e.nativeEvent.contentOffset.x / larg)); };

  if (!fotos.length) return null;
  return (
    <View style={{ gap: 10 }}>
      <View style={[s.quadro, { borderRadius: raio }]} onLayout={(e) => setLarg(e.nativeEvent.layout.width)}>
        {larg > 0 && (
          <ScrollView ref={(r: any) => { fita.current = r; }} horizontal pagingEnabled scrollEnabled={varias} showsHorizontalScrollIndicator={false} onScroll={aoRolar} scrollEventThrottle={32}>
            {fotos.map((f, k) => (
              <Pressable key={f.id} style={{ width: larg, height: '100%' }} onPress={() => setCheia(true)} accessibilityRole="imagebutton" accessibilityLabel={`${f.rotulo ? `${f.rotulo}. ` : ''}Foto ${k + 1} de ${fotos.length}. Abrir em tela cheia`}>
                <Image source={{ uri: f.imagem }} style={StyleSheet.absoluteFill} resizeMode="cover" blurRadius={24} />
                <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.35)' }]} />
                <Image source={{ uri: f.imagem }} style={StyleSheet.absoluteFill} resizeMode="contain" />
              </Pressable>
            ))}
          </ScrollView>
        )}
        {varias && <View style={s.conta} pointerEvents="none"><Text style={s.contaTxt}>{atual + 1}/{fotos.length}</Text></View>}
      </View>

      {varias && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {fotos.map((f, k) => (
            <TouchableOpacity key={f.id} onPress={() => fita.current?.scrollTo({ x: k * larg, animated: true })} style={{ alignItems: 'center', gap: 4 }} accessibilityRole="button" accessibilityLabel={`Ver ${f.rotulo || `foto ${k + 1}`}`} accessibilityState={{ selected: k === atual }}>
              <Image source={{ uri: f.imagem }} style={[s.mini, k === atual && s.miniOn]} resizeMode="cover" />
              {f.rotulo ? <Text style={[s.rotulo, { color: corTexto }, k === atual && { fontWeight: '800' }]}>{f.rotulo}</Text> : null}
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {cheia && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setCheia(false)}>
          <View style={s.cheia}>
            <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} contentOffset={{ x: atual * tela.width, y: 0 }}>
              {fotos.map((f) => <Image key={f.id} source={{ uri: f.imagem }} style={{ width: tela.width, height: tela.height }} resizeMode="contain" />)}
            </ScrollView>
            <TouchableOpacity style={s.fechar} onPress={() => setCheia(false)} accessibilityRole="button" accessibilityLabel="Fechar a foto"><Feather name="x" size={24} color="#FFF" /></TouchableOpacity>
          </View>
        </Modal>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  quadro: { width: '100%', aspectRatio: 4 / 5, overflow: 'hidden', backgroundColor: '#1D1C29' },
  conta: { position: 'absolute', top: 10, right: 10, backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  contaTxt: { color: '#FFF', fontSize: 13, fontWeight: '800' },
  mini: { width: 64, height: 80, borderRadius: 10, backgroundColor: '#1D1C29', borderWidth: 2, borderColor: 'transparent' },
  miniOn: { borderColor: '#C13584' },
  rotulo: { fontSize: 12, fontWeight: '600' },
  cheia: { flex: 1, backgroundColor: '#000' },
  fechar: { position: 'absolute', top: 56, right: 16, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(60,60,60,0.8)', alignItems: 'center', justifyContent: 'center' },
});
