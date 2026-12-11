import { Feather } from '@expo/vector-icons';
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Image, NativeScrollEvent, NativeSyntheticEvent, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useReduzirMovimento } from '../hooks/useReduzirMovimento';
import FundoCaixaDegrade from './FundoCaixaDegrade';
import BotaoCta, { ctaImperativo } from './BotaoCta';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { partesDaFrase } from '../lib/estiloBanner';
import { BANNER } from '../constants/banner';

// Carrossel de anúncios da Home (no lugar do antigo cartão único da Copa):
// cartão claro com etiqueta, título, botão e uma faixa colorida com ícone.
// Passa sozinho a cada INTERVALO_MS; com "Reduzir movimento" fica parado e
// se desliza com o dedo. Para trocar anúncios (ex.: durante a Copa), basta
// mudar a lista passada pela Home.
export type Anuncio = {
  id: string;
  tag: string;
  titulo: string;
  cta: string;
  icone: keyof typeof Feather.glyphMap;
  cor: string;
  onPress: () => void;
  logoUrl?: string; // logo do parceiro (substitui o ícone na faixa)
  rotulo?: string; // ex.: PARCEIRO INSTITUCIONAL / APOIO — deixa claro quem é quem
  degrade?: [string, string]; // cartão do Dicas (Museu, Recomendados): degradê + ícone grande, em vez do cartão claro de parceiro
  chave?: string; // chave do banner no painel (ex.: 'museu'), usada para evitar duplicar cartões
  custom?: ReactNode; // cartão próprio (ex.: o cartão da Copa na Trip, com as cidades-sede)
  // Rodada 136 — foto do parceiro (Fundador/Premium). Fica na metade direita do cartão; o texto fica na metade
  // esquerda, sobre o degradê, e nunca por cima da foto. Assim a foto nunca atrapalha a leitura dos dizeres.
  fotoUrl?: string | null;
  // Rodada 140 — 'metade' (padrão): foto à direita, dizeres à esquerda. 'fundo': foto no cartão inteiro com véu escuro.
  fotoModo?: 'metade' | 'esquerda' | 'fundo';
  corTexto?: string | null; // cor dos dizeres (padrão branco)
  destaqueTexto?: string | null; // palavra de impacto (pintada com corDestaque)
  corDestaque?: string | null; // cor da palavra de impacto e do botão
};

const INTERVALO_MS = 5000;

// Design nov/2026 — foto sempre no cartão inteiro, com um véu escuro mais forte à esquerda (onde ficam os dizeres)
// que clareia para a direita, para a foto aparecer e o texto continuar legível.
export function VeuFoto({ id }: { id: string }) {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none" pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#0A0614" stopOpacity="0.86" />
          <Stop offset="0.55" stopColor="#0A0614" stopOpacity="0.55" />
          <Stop offset="1" stopColor="#0A0614" stopOpacity="0.12" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}
// Cartões de notícia/anúncio (Câmara, Embratur, Brasil 2027): design nov/2026 — fundo claro, texto escuro.
const COR_TILE = '#F5F2FB';
const COR_TEXTO = '#1A1020';
const FAIXA = 72;
// Altura única dos cartões em degradê (Museu, Viaje pelo Brasil, fundadores…): todos do mesmo tamanho,
// não importa se a chamada tem 1 ou 2 linhas.
const ALTURA_DEGRADE = BANNER.altura;

// `compacto`: cartão baixo (páginas de categoria) — etiqueta + chamada e uma setinha, sem botão, para a lista de locais subir na tela.
export default function CarrosselAnuncios({ anuncios: recebidos, onExibir, compacto: _compactoPedido = false, altura }: { anuncios: Anuncio[]; onExibir?: (id: string) => void; compacto?: boolean; altura?: number }) {
  // 11/12/2026 — padrão único de banner: o cartão baixo (compacto) deixou de existir; todos têm a mesma altura e o mesmo canto.
  const compacto = false;
  // 03/12/2026 (Apple: "espaço vazio na Trip") — banner só de imagem cuja foto não carregou (ou sem foto e sem texto)
  // sai do carrossel; sem nenhum cartão, o bloco inteiro some (return null abaixo).
  const [falhas, setFalhas] = useState<Record<string, true>>({});
  const falhou = (id: string) => setFalhas((f) => (f[id] ? f : { ...f, [id]: true }));
  const anuncios = useMemo(() => recebidos.filter((a) => {
    if (a.custom || (a.titulo || '').trim()) return true;
    const img = a.fotoUrl || a.logoUrl;
    return !!img && !falhas[a.id];
  }), [recebidos, falhas]);
  const reduzir = useReduzirMovimento();
  const ref = useRef<any>(null); // RN 0.88: ScrollView deixou de ser classe
  const [largura, setLargura] = useState(0);
  const [atual, setAtual] = useState(0);
  const tocando = useRef(false);

  useEffect(() => {
    if (reduzir || largura <= 0 || anuncios.length < 2) return;
    const id = setInterval(() => {
      if (tocando.current) return;
      setAtual((a) => {
        const prox = (a + 1) % anuncios.length;
        ref.current?.scrollTo({ x: prox * largura, animated: true });
        return prox;
      });
    }, INTERVALO_MS);
    return () => clearInterval(id);
  }, [reduzir, largura, anuncios.length]);

  // Avisa quando um cartão aparece (medição de exibições; a tela decide se registra).
  useEffect(() => {
    const a = anuncios[atual];
    if (a && onExibir) onExibir(a.id);
  }, [atual, anuncios, onExibir]);

  if (anuncios.length === 0) return null;

  const aoParar = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    tocando.current = false;
    if (largura > 0) setAtual(Math.round(e.nativeEvent.contentOffset.x / largura));
  };

  const unico = anuncios.length === 1;
  const largCartao = unico ? ('100%' as const) : largura;
  const cartoes = anuncios.map((a) => a.custom ? (
          <View key={a.id} style={{ width: largCartao }}>{a.custom}</View>
        ) : a.degrade ? (
          <TouchableOpacity key={a.id} activeOpacity={0.9} onPress={a.onPress} style={{ width: largCartao }} accessibilityRole="button" accessibilityLabel={`${a.cta}: ${a.titulo}`}>
            {compacto ? (
              <View style={styles.cardCompacto}>
                <FundoCaixaDegrade id={`anc-${a.id}`} cores={a.degrade} />
                <View style={styles.corpoCompacto}>
                  {!!a.tag && (
                    <View style={styles.pilulaDegrade}>
                      <Feather name={a.icone} size={10} color="#FFFFFF" />
                      <Text style={styles.pilulaDegradeTxt} numberOfLines={1}>{a.tag}</Text>
                    </View>
                  )}
                  <Text style={[styles.tituloCompacto, a.corTexto ? { color: a.corTexto } : null]} numberOfLines={2}>{a.titulo}</Text>
                </View>
                {a.fotoUrl ? (
                  <View style={styles.fotoCompacto}>
                    <Image source={{ uri: a.fotoUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => falhou(a.id)} />
                  </View>
                ) : (
                <View style={styles.setaCompacto}>
                  <Feather name="arrow-right" size={16} color="#1A1020" />
                </View>
                )}
              </View>
            ) : (
            <View style={[styles.cardDegrade, altura ? { height: altura } : null]}>
              <FundoCaixaDegrade id={`anc-${a.id}`} cores={a.degrade} />
              {a.fotoUrl ? (
                <>
                  <Image source={{ uri: a.fotoUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => falhou(a.id)} />
                  <VeuFoto id={`veu-${a.id.replace(/[^a-zA-Z0-9]/g, '')}`} />
                </>
              ) : (
              <Feather name={a.icone} size={132} color="rgba(255,255,255,0.16)" style={styles.marcaDagua} />
              )}
              <View style={[styles.corpoDegrade, altura ? { paddingVertical: 10, gap: 4 } : null, a.fotoUrl ? styles.corpoComFoto : null]}>
                {!!a.tag && (
                  <View style={styles.pilulaDegrade}>
                    <Feather name={a.icone} size={11} color={(!a.fotoUrl && a.corTexto) || '#FFFFFF'} />
                    <Text style={[styles.pilulaDegradeTxt, !a.fotoUrl && a.corTexto ? { color: a.corTexto } : null]} numberOfLines={1}>{a.tag}</Text>
                  </View>
                )}
                <Text style={[styles.tituloDegrade, !a.fotoUrl && a.corTexto ? { color: a.corTexto } : null]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>
                  {(() => {
                    const p = partesDaFrase(a.titulo, a.destaqueTexto);
                    return (
                      <>
                        {p.antes}
                        {!!p.destaque && <Text style={{ color: a.corDestaque || '#FB923C', fontWeight: '900' }}>{p.destaque}</Text>}
                        {p.depois}
                      </>
                    );
                  })()}
                </Text>
                <BotaoCta texto={a.cta} />
              </View>
            </View>
            )}
          </TouchableOpacity>
        ) : (
          <View key={a.id} style={[styles.card, { width: largCartao }]}>
            <View style={[styles.corpo, unico ? { flex: 1 } : { width: largura - FAIXA }]}>
              <Text style={styles.tag} numberOfLines={1}>{a.tag}</Text>
              {!!a.rotulo && <Text style={styles.rotulo} numberOfLines={1}>{a.rotulo}</Text>}
              <Text style={styles.titulo} numberOfLines={2}>{a.titulo}</Text>
              <TouchableOpacity style={styles.btn} activeOpacity={0.85} onPress={a.onPress} accessibilityRole="button" accessibilityLabel={`${a.cta}: ${a.titulo}`}>
                <Text style={styles.btnTexto}>{ctaImperativo(a.cta).toLocaleUpperCase('pt-BR')}</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={[styles.faixa, { backgroundColor: a.cor }]} activeOpacity={0.85} onPress={a.onPress} accessibilityElementsHidden importantForAccessibility="no">
              {a.logoUrl ? (
                <View style={styles.logoBox}>
                  <Image source={{ uri: a.logoUrl }} style={styles.logoImg} resizeMode="contain" onError={() => falhou(a.id)} />
                </View>
              ) : (
                <Feather name={a.icone} size={34} color="#FFFFFF" />
              )}
            </TouchableOpacity>
          </View>
        ));

  return (
    <View style={[styles.wrap, compacto && styles.wrapCompacto]} onLayout={(e) => setLargura(Math.round(e.nativeEvent.layout.width))}>
      {/* 03/12/2026 (vão na Trip) — um cartão só: desenha direto, sem rolagem lateral e sem esperar medir a largura.
          Vários: rolagem lateral depois de medir. O bloco não reserva altura antes (antes: minHeight 112 vazio). */}
      {unico ? <View>{cartoes}</View> : largura > 0 && (
      <ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScrollBeginDrag={() => { tocando.current = true; }}
        onMomentumScrollEnd={aoParar}
        scrollEventThrottle={16}
      >
        {cartoes}
      </ScrollView>
      )}
      {anuncios.length > 1 && (
        <View style={styles.pontos}>
          {anuncios.map((a, i) => (
            <View key={a.id} style={[styles.ponto, i === atual && styles.pontoAtivo]} />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginHorizontal: 16, marginBottom: 18 },
  card: { flexDirection: 'row', borderRadius: 18, overflow: 'hidden', backgroundColor: COR_TILE, minHeight: 112 },
  cardDegrade: { borderRadius: 18, overflow: 'hidden', height: ALTURA_DEGRADE, backgroundColor: '#2A1B4A', justifyContent: 'center' },
  wrapCompacto: { marginBottom: 8, minHeight: 0 },
  cardCompacto: { height: 80, borderRadius: 14, overflow: 'hidden', backgroundColor: '#1C1B26', flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 12, gap: 10 },
  corpoCompacto: { flex: 1, gap: 5 },
  tituloCompacto: { fontSize: 13, fontWeight: '900', color: '#FFFFFF', lineHeight: 17, textTransform: 'uppercase' },
  setaCompacto: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  marcaDagua: { position: 'absolute', right: -14, bottom: -18 },
  corpoComFoto: { paddingRight: 40 },
  fotoCompacto: { width: 96, alignSelf: 'stretch', marginRight: -12, overflow: 'hidden', backgroundColor: '#1C1B26' },
  corpoDegrade: { padding: 14, gap: 6, paddingRight: 96 },
  pilulaDegrade: { alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,255,255,0.22)', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  pilulaDegradeTxt: { fontSize: 10, fontWeight: '800', color: '#FFFFFF', letterSpacing: 0.6 },
  tituloDegrade: { fontSize: 15, fontWeight: '900', color: '#FFFFFF', lineHeight: 19, textTransform: 'uppercase', letterSpacing: 0.2, textShadowColor: 'rgba(0,0,0,0.25)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  corpo: { padding: 14, gap: 4, justifyContent: 'center' },
  tag: { fontSize: 11, fontWeight: '800', color: '#7C3AED', letterSpacing: 0.6 },
  titulo: { fontSize: 14, fontWeight: '800', color: COR_TEXTO, lineHeight: 18, flexShrink: 1 },
  rotulo: { fontSize: 9, fontWeight: '800', color: '#8A7FA8', letterSpacing: 0.5 },
  logoBox: { width: 56, height: 56, borderRadius: 14, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', padding: 4 },
  logoImg: { width: '100%', height: '100%' },
  btn: { alignSelf: 'flex-start', marginTop: 6, backgroundColor: '#1A1020', borderRadius: 18, paddingHorizontal: 14, minHeight: 32, justifyContent: 'center' },
  btnTexto: { fontSize: 12, fontWeight: '800', color: '#FFFFFF', letterSpacing: 0.4 },
  faixa: { width: FAIXA, alignItems: 'center', justifyContent: 'center' },
  pontos: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 8 },
  ponto: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.25)' },
  pontoAtivo: { width: 16, backgroundColor: '#FF4D94' },
});
