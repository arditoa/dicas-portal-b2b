// 18/12/2026 — Bolinha aberta do perfil do local: folha que sobe de baixo (até ~85% da tela), com alça, título com o
// mesmo ícone colorido da bolinha e X. O conteúdo vem pronto da página (os mesmos componentes de hoje).
// Arrastar para os lados passa para a bolinha vizinha; arrastar a alça/título para baixo fecha.
// Acessível: X, anterior e próxima são botões reais com rótulo; leitores de tela também têm as ações "anterior/próxima".
// Com "Reduzir movimento" ligado, abre e troca sem animação.
import { Feather } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CORES_PERFIL as C } from './cores';
import IconeBolinha, { BolinhaDef } from './IconeBolinha';

type Props = {
  itens: BolinhaDef[];
  /** índice aberto; null = fechada */
  indice: number | null;
  aoMudar: (i: number) => void;
  aoFechar: () => void;
  conteudo: (chave: string) => React.ReactNode;
};

export default function FolhaAtalho({ itens, indice, aoMudar, aoFechar, conteudo }: Props) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [semMovimento, setSemMovimento] = useState(false);
  useEffect(() => {
    let vivo = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => vivo && setSemMovimento(v), () => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => setSemMovimento(v));
    return () => { vivo = false; sub.remove(); };
  }, []);

  const aberto = indice != null && indice >= 0 && indice < itens.length;
  const item = aberto ? itens[indice!] : null;
  const temAnterior = aberto && indice! > 0;
  const temProxima = aberto && indice! < itens.length - 1;

  // refs para o PanResponder (criado uma vez) enxergar o estado atual
  const estado = useRef({ indice, total: itens.length, aoMudar, aoFechar });
  estado.current = { indice, total: itens.length, aoMudar, aoFechar };

  // Lados: captura só gesto bem horizontal, para não brigar com a rolagem do conteúdo.
  const lados = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_e, g) => Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 1.8,
    onPanResponderRelease: (_e, g) => {
      const { indice: i, total, aoMudar: mudar } = estado.current;
      if (i == null) return;
      if (g.dx < -50 && i < total - 1) mudar(i + 1);
      else if (g.dx > 50 && i > 0) mudar(i - 1);
    },
  }), []);
  // Para baixo: só na alça e no título.
  const baixo = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_e, g) => g.dy > 10 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderRelease: (_e, g) => { if (g.dy > 60) estado.current.aoFechar(); },
  }), []);

  return (
    <Modal visible={aberto} transparent animationType={semMovimento ? 'none' : 'slide'} onRequestClose={aoFechar}>
      <Pressable style={s.veu} onPress={aoFechar} accessibilityRole="button" accessibilityLabel="Fechar" />
      {!!item && (
        <View
          style={[s.folha, { maxHeight: height * 0.85, paddingBottom: insets.bottom + 12 }]}
          accessibilityViewIsModal
          accessibilityActions={[{ name: 'increment', label: 'Próxima' }, { name: 'decrement', label: 'Anterior' }]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'increment' && temProxima) aoMudar(indice! + 1);
            if (e.nativeEvent.actionName === 'decrement' && temAnterior) aoMudar(indice! - 1);
          }}
          {...lados.panHandlers}
        >
          <View {...baixo.panHandlers}>
            <View style={s.alca} />
            <View style={s.topo}>
              <IconeBolinha def={item} tamanho={36} />
              <Text style={s.titulo} numberOfLines={1} accessibilityRole="header">{item.titulo}</Text>
              {itens.length > 1 && (
                <>
                  <Pressable onPress={() => temAnterior && aoMudar(indice! - 1)} disabled={!temAnterior} style={[s.btn, !temAnterior && { opacity: 0.3 }]} accessibilityRole="button" accessibilityLabel={temAnterior ? `Anterior: ${itens[indice! - 1].titulo}` : 'Anterior'} accessibilityState={{ disabled: !temAnterior }}>
                    <Feather name="chevron-left" size={20} color={C.texto} />
                  </Pressable>
                  <Pressable onPress={() => temProxima && aoMudar(indice! + 1)} disabled={!temProxima} style={[s.btn, !temProxima && { opacity: 0.3 }]} accessibilityRole="button" accessibilityLabel={temProxima ? `Próxima: ${itens[indice! + 1].titulo}` : 'Próxima'} accessibilityState={{ disabled: !temProxima }}>
                    <Feather name="chevron-right" size={20} color={C.texto} />
                  </Pressable>
                </>
              )}
              <Pressable onPress={aoFechar} style={s.btn} accessibilityRole="button" accessibilityLabel="Fechar">
                <Feather name="x" size={20} color={C.texto} />
              </Pressable>
            </View>
          </View>
          <ScrollView key={item.chave} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12 }} showsVerticalScrollIndicator={false}>
            {conteudo(item.chave)}
          </ScrollView>
        </View>
      )}
    </Modal>
  );
}

const s = StyleSheet.create({
  veu: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)' },
  folha: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: C.fundo, borderTopLeftRadius: 22, borderTopRightRadius: 22, borderTopWidth: 1, borderColor: C.borda },
  alca: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.25)', marginTop: 8, marginBottom: 6 },
  topo: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 12 },
  titulo: { flex: 1, color: C.texto, fontSize: 18, fontWeight: '800' },
  btn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: C.cartao },
});
