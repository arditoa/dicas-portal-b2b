// 02/12/2026 — Recorte próprio do app (pedido da Andrea): o recorte do iPhone só faz QUADRADO e cortava a arte
// do Instagram. Aqui a moldura tem a proporção pedida (ex.: 4:5, o post do Instagram), a pessoa arrasta a moldura
// e aumenta/diminui pelo canto. "Usar inteira" sobe a imagem sem cortar.
// Corte feito com expo-image-manipulator (vem no Expo Go; no build da loja entra pelo package.json).
import { Feather } from '@expo/vector-icons';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, Modal, PanResponder, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Props = {
  uri: string;
  largura: number; // pixels da imagem original
  altura: number;
  aspecto: [number, number] | 'livre'; // ex.: [4, 5]; 'livre' = largura e altura soltas (cardápio)
  aoCortar: (uri: string) => void;
  aoUsarInteira: () => void;
  aoCancelar: () => void;
};

type Moldura = { x: number; y: number; w: number; h: number };
const MIN = 80;

export default function CortarImagem({ uri, largura, altura, aspecto, aoCortar, aoUsarInteira, aoCancelar }: Props) {
  const { width: telaW, height: telaH } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const livre = aspecto === 'livre';
  const razao = livre ? 1 : aspecto[1] / aspecto[0]; // altura/largura da moldura (fixa)
  const areaW = telaW - 32;
  const areaH = telaH - insets.top - insets.bottom - 190;
  // imagem inteira dentro da área (contain)
  const escala = Math.min(areaW / largura, areaH / altura);
  const imgW = largura * escala;
  const imgH = altura * escala;
  // moldura inicial: a maior possível no centro
  const inicial = useMemo<Moldura>(() => {
    if (livre) return { x: 0, y: 0, w: imgW, h: imgH }; // livre: começa com a imagem inteira
    const w = Math.min(imgW, imgH / razao);
    return { x: (imgW - w) / 2, y: (imgH - w * razao) / 2, w, h: w * razao };
  }, [imgW, imgH, razao, livre]);
  const [m, setM] = useState<Moldura>(inicial);
  const mRef = useRef(m); mRef.current = m;
  const base = useRef(m);
  const [cortando, setCortando] = useState(false);

  const limitar = (n: Moldura): Moldura => {
    if (livre) {
      const x = Math.max(0, Math.min(n.x, imgW - MIN));
      const y = Math.max(0, Math.min(n.y, imgH - MIN));
      const w = Math.max(MIN, Math.min(n.w, imgW - x));
      const h = Math.max(MIN, Math.min(n.h, imgH - y));
      return { x, y, w, h };
    }
    const wMax = Math.min(imgW, imgH / razao);
    const w = Math.max(MIN, Math.min(n.w, wMax));
    const x = Math.max(0, Math.min(n.x, imgW - w));
    const y = Math.max(0, Math.min(n.y, imgH - w * razao));
    return { x, y, w, h: w * razao };
  };

  const mover = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { base.current = mRef.current; },
    onPanResponderMove: (_, g) => {
      const b = base.current;
      // mover sem mudar o tamanho (limita a posição para a moldura não sair da imagem)
      setM({ ...b, x: Math.max(0, Math.min(b.x + g.dx, imgW - b.w)), y: Math.max(0, Math.min(b.y + g.dy, imgH - b.h)) });
    },
  })).current;

  const canto = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { base.current = mRef.current; },
    // puxar o canto de baixo à direita aumenta/diminui mantendo a proporção
    onPanResponderMove: (_, g) => setM(limitar(livre
      ? { ...base.current, w: base.current.w + g.dx, h: base.current.h + g.dy }
      : { ...base.current, w: base.current.w + Math.max(g.dx, g.dy / razao) })),
  })).current;

  const cantoSup = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { base.current = mRef.current; },
    onPanResponderMove: (_, g) => {
      const b = base.current;
      const x = Math.max(0, Math.min(b.x + g.dx, b.x + b.w - MIN));
      const y = Math.max(0, Math.min(b.y + g.dy, b.y + b.h - MIN));
      setM({ x, y, w: b.w + (b.x - x), h: b.h + (b.y - y) });
    },
  })).current;

  const cortar = async () => {
    setCortando(true);
    try {
      const px = 1 / escala;
      const rect = {
        originX: Math.max(0, Math.round(m.x * px)),
        originY: Math.max(0, Math.round(m.y * px)),
        width: Math.min(largura, Math.round(m.w * px)),
        height: Math.min(altura, Math.round(m.h * px)),
      };
      const ctx = ImageManipulator.manipulate(uri).crop(rect);
      const img = await ctx.renderAsync();
      const r = await img.saveAsync({ compress: 0.85, format: SaveFormat.JPEG });
      aoCortar(r.uri);
    } catch {
      // se o corte falhar, segue com a imagem inteira (nunca trava o envio)
      aoUsarInteira();
    } finally {
      setCortando(false);
    }
  };

  return (
    <Modal visible animationType="slide" onRequestClose={aoCancelar}>
      <View style={[s.fundo, { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 12 }]}>
        <View style={s.topo}>
          <TouchableOpacity onPress={aoCancelar} accessibilityRole="button" hitSlop={10}><Text style={s.link}>Cancelar</Text></TouchableOpacity>
          <Text style={s.titulo}>Ajustar o recorte</Text>
          <View style={{ width: 70 }} />
        </View>
        <Text style={s.dica}>{livre
          ? 'Puxe as bolinhas dos cantos para recortar só o cardápio. Arraste a moldura para mover.'
          : `Arraste a moldura e puxe o canto para aumentar. Formato ${aspecto[0]}:${aspecto[1]}, igual ao post do Instagram.`}</Text>

        <View style={s.area}>
          <View style={{ width: imgW, height: imgH }}>
            <Image source={{ uri }} style={{ width: imgW, height: imgH }} resizeMode="stretch" />
            {/* escurece fora da moldura */}
            <View pointerEvents="none" style={[s.sombra, { left: 0, top: 0, width: imgW, height: m.y }]} />
            <View pointerEvents="none" style={[s.sombra, { left: 0, top: m.y + m.h, width: imgW, height: imgH - (m.y + m.h) }]} />
            <View pointerEvents="none" style={[s.sombra, { left: 0, top: m.y, width: m.x, height: m.h }]} />
            <View pointerEvents="none" style={[s.sombra, { left: m.x + m.w, top: m.y, width: imgW - (m.x + m.w), height: m.h }]} />
            <View {...mover.panHandlers} style={[s.moldura, { left: m.x, top: m.y, width: m.w, height: m.h }]}>
              <View style={[s.linhaV, { left: '33.3%' }]} /><View style={[s.linhaV, { left: '66.6%' }]} />
              <View style={[s.linhaH, { top: '33.3%' }]} /><View style={[s.linhaH, { top: '66.6%' }]} />
              {livre && (
                <View {...cantoSup.panHandlers} style={[s.canto, { right: undefined, bottom: undefined, left: -14, top: -14 }]} hitSlop={{ top: 16, left: 16, right: 16, bottom: 16 }}>
                  <Feather name="maximize-2" size={14} color="#FFF" />
                </View>
              )}
              <View {...canto.panHandlers} style={s.canto} hitSlop={{ top: 16, left: 16, right: 16, bottom: 16 }}>
                <Feather name="maximize-2" size={14} color="#FFF" />
              </View>
            </View>
          </View>
        </View>

        <View style={s.botoes}>
          <TouchableOpacity style={s.secundario} onPress={aoUsarInteira} disabled={cortando} accessibilityRole="button">
            <Text style={s.secundarioTxt}>Usar inteira</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.primario} onPress={() => void cortar()} disabled={cortando} accessibilityRole="button">
            {cortando ? <ActivityIndicator color="#FFF" /> : <Text style={s.primarioTxt}>Cortar</Text>}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: '#000', paddingHorizontal: 16 },
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  titulo: { color: '#FFF', fontSize: 17, fontWeight: '700' },
  link: { color: '#FFF', fontSize: 16, width: 70 },
  dica: { color: 'rgba(255,255,255,0.6)', fontSize: 13, textAlign: 'center', marginTop: 6, marginBottom: 12 },
  area: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  sombra: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.6)' },
  moldura: { position: 'absolute', borderWidth: 2, borderColor: '#FFF' },
  linhaV: { position: 'absolute', top: 0, bottom: 0, width: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.5)' },
  linhaH: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.5)' },
  canto: { position: 'absolute', right: -14, bottom: -14, width: 30, height: 30, borderRadius: 15, backgroundColor: '#E1306C', alignItems: 'center', justifyContent: 'center' },
  botoes: { flexDirection: 'row', gap: 12, marginTop: 14 },
  secundario: { flex: 1, minHeight: 50, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', alignItems: 'center', justifyContent: 'center' },
  secundarioTxt: { color: '#FFF', fontSize: 16, fontWeight: '600' },
  primario: { flex: 1, minHeight: 50, borderRadius: 14, backgroundColor: '#E1306C', alignItems: 'center', justifyContent: 'center' },
  primarioTxt: { color: '#FFF', fontSize: 16, fontWeight: '700' },
});
