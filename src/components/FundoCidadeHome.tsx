// 12/12/2026 — Fundo da Home com a foto da cidade (tabela cidade_fundos, migration 185).
// Fica atrás do topo (cabeçalho + saudação + cidade), rola junto com a tela e some num degradê escuro,
// para os cartões abaixo continuarem limpos. Cidade sem foto: só um degradê roxo suave (a mesma marca da Conta).
import React, { useEffect, useState } from 'react';
import { Animated, Image, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { supabase } from '../lib/supabase';
import SaoPauloNoite from './SaoPauloNoite';

// Fotos oficiais embutidas no app (funcionam sem internet e sem cadastro no banco). Uma foto cadastrada em cidade_fundos tem prioridade.
const FOTOS_OFICIAIS: Record<string, any> = {
  'sao paulo': require('../../assets/images/fundos/sao-paulo.jpg'),
};

const cache: Record<string, string | null> = {};
// "São Paulo", "Sao Paulo, SP", "São Paulo - SP"... todos viram a mesma chave 'sao paulo'.
const chaveDe = (c?: string | null) => {
  const k = (c || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
  return /^sao paulo(\b|$)/.test(k) ? 'sao paulo' : k;
};

// `ilustracao`: na Home, São Paulo sem foto cadastrada ganha a ilustração "SP à noite" (SaoPauloNoite).
// 14/12/2026 — `suave` (Home nova, opção 2 da Andrea): a foto da cidade bem apagada (~22%) por baixo do degradê roxo da Conta,
// sumindo antes da busca. Mantém um toque da cidade sem atrapalhar a leitura da saudação e dos banners.
export default function FundoCidadeHome({ cidade, scrollY, ilustracao = false, suave = false }: { cidade?: string | null; scrollY: Animated.Value; ilustracao?: boolean; suave?: boolean }) {
  const insets = useSafeAreaInsets();
  const { width: larguraTela } = useWindowDimensions();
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
  const oficial = FOTOS_OFICIAIS[chave] ?? null;
  // 14/12 (Andrea): na Home nova o topo fica só roxo — as fotos reais foram para os cartões de benefício.
  const temFoto = (!!foto || !!oficial) && !suave;
  // foto embutida no app não precisa esperar o onLoad para aparecer
  const visivel = temFoto && (pronta || (!foto && !!oficial));
  const skyline = ilustracao && !temFoto && chave === 'sao paulo';
  const sobe = scrollY.interpolate({ inputRange: [0, altura], outputRange: [0, -altura], extrapolate: 'clamp' });

  return (
    <Animated.View pointerEvents="none" style={[s.raiz, { height: altura, transform: [{ translateY: sobe }] }]}>
      {skyline && !suave && <SaoPauloNoite />}
      {temFoto && (
        <Image
          source={foto ? { uri: foto } : oficial}
          style={[
            // foto oficial (1080x802): sobe e ampliada para a linha de prédios/luzes ficar atrás da saudação e da busca (e não só o céu)
            !foto && oficial
              ? { position: 'absolute', top: -altura * 0.3, left: -(altura * 1.35 * (1080 / 802) - larguraTela) * 0.18, width: altura * 1.35 * (1080 / 802), height: altura * 1.35 }
              : StyleSheet.absoluteFill,
            { opacity: visivel ? (suave ? 0.22 : 1) : 0 },
          ]}
          resizeMode="cover"
          onLoad={() => setPronta(true)}
          accessible={false}
        />
      )}
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          {/* sem foto (ou enquanto carrega): roxo suave no topo; com foto: véu escuro que cresce até sumir no fundo da tela */}
          <LinearGradient id="veuCidade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#1A0B2E" stopOpacity={visivel ? 0.34 : 0.0} />
            <Stop offset="0.5" stopColor="#140A24" stopOpacity={visivel ? 0.5 : 0.0} />
            <Stop offset="1" stopColor="#0C0A12" stopOpacity={1} />
          </LinearGradient>
          <LinearGradient id="someCidade" x1="0" y1="0" x2="0" y2="1">
            {/* suave: a foto some antes da busca (a 55% já está quase toda coberta pelo fundo da tela) */}
            <Stop offset="0" stopColor="#0C0A12" stopOpacity={0} />
            <Stop offset="0.45" stopColor="#0C0A12" stopOpacity={0.55} />
            <Stop offset="0.8" stopColor="#0C0A12" stopOpacity={1} />
          </LinearGradient>
          <LinearGradient id="roxoCidade" x1="0" y1="0" x2="0" y2="1">
            {/* mesmo degradê do topo da tela Conta */}
            <Stop offset="0" stopColor="#A855F7" stopOpacity={0.55} />
            <Stop offset="0.45" stopColor="#FF4FA3" stopOpacity={0.18} />
            <Stop offset="1" stopColor="#FF4FA3" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        {suave ? (
          <>
            {!!visivel && <Rect x="0" y="0" width="100%" height="100%" fill="url(#someCidade)" />}
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#roxoCidade)" />
          </>
        ) : (
          <>
            {!(visivel) && !skyline && <Rect x="0" y="0" width="100%" height="100%" fill="url(#roxoCidade)" />}
            {!!(visivel) && <Rect x="0" y="0" width="100%" height="100%" fill="url(#veuCidade)" />}
          </>
        )}
      </Svg>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  raiz: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
});
