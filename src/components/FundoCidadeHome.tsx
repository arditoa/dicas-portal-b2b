// 12/12/2026 — Fundo da Home com a foto da cidade (tabela cidade_fundos, migration 185).
// Fica atrás do topo (cabeçalho + saudação + cidade), rola junto com a tela e some num degradê escuro,
// para os cartões abaixo continuarem limpos. Cidade sem foto: só um degradê roxo suave (a mesma marca da Conta).
import React, { useEffect, useState } from 'react';
import { Animated, Image, StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { supabase } from '../lib/supabase';

const cache: Record<string, string | null> = {};
const chaveDe = (c?: string | null) => (c || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

export default function FundoCidadeHome({ cidade, scrollY }: { cidade?: string | null; scrollY: Animated.Value }) {
  const insets = useSafeAreaInsets();
  const chave = chaveDe(cidade);
  const [foto, setFoto] = useState<string | null>(chave in cache ? cache[chave] : null);
  const [pronta, setPronta] = useState(false);

  useEffect(() => {
    let vivo = true;
    setPronta(false);
    if (!chave) { setFoto(null); return; }
    if (chave in cache) { setFoto(cache[chave]); return; }
    (supabase.from('cidade_fundos') as any)
      .select('foto_url').eq('cidade_chave', chave).eq('ativo', true).maybeSingle()
      .then((r: any) => {
        const url = !r.error && r.data?.foto_url ? String(r.data.foto_url) : null;
        cache[chave] = url;
        if (vivo) setFoto(url);
      }, () => {});
    return () => { vivo = false; };
  }, [chave]);

  const altura = insets.top + 300;
  const sobe = scrollY.interpolate({ inputRange: [0, altura], outputRange: [0, -altura], extrapolate: 'clamp' });

  return (
    <Animated.View pointerEvents="none" style={[s.raiz, { height: altura, transform: [{ translateY: sobe }] }]}>
      {!!foto && (
        <Image
          source={{ uri: foto }}
          style={[StyleSheet.absoluteFill, { opacity: pronta ? 1 : 0 }]}
          resizeMode="cover"
          onLoad={() => setPronta(true)}
          accessible={false}
        />
      )}
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          {/* sem foto (ou enquanto carrega): roxo suave no topo; com foto: véu escuro que cresce até sumir no fundo da tela */}
          <LinearGradient id="veuCidade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#1A0B2E" stopOpacity={foto && pronta ? 0.35 : 0.0} />
            <Stop offset="0.5" stopColor="#140A24" stopOpacity={foto && pronta ? 0.62 : 0.0} />
            <Stop offset="1" stopColor="#0C0A12" stopOpacity={1} />
          </LinearGradient>
          <LinearGradient id="roxoCidade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#5B21B6" stopOpacity={0.55} />
            <Stop offset="1" stopColor="#5B21B6" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        {!(foto && pronta) && <Rect x="0" y="0" width="100%" height="100%" fill="url(#roxoCidade)" />}
        {!!(foto && pronta) && <Rect x="0" y="0" width="100%" height="100%" fill="url(#veuCidade)" />}
      </Svg>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  raiz: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
});
