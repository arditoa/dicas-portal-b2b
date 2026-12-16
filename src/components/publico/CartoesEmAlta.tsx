// 14/12/2026 — Home nova (proposta "Em alta com motivo"): cartões largos com foto, nome, categoria · bairro,
// nota REAL (só com 5 avaliações ou mais) e o benefício de ir pelo Dicas (cupom ativo ou Lista VIP).
// Sem selo de "destaque/premium": quem pagou entra pelo rodízio justo, como nas fileiras.
import { Feather } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { TITULO_SECAO } from '../../constants/theme';
import { supabase } from '../../lib/supabase';
import type { Cartaz } from './FileiraCartazes';
import { FAIXA, larguraCartaz } from './FileiraEventos';
import { COR } from './tema';

const MIN_AVALIACOES = 5;
const DEGRADES: [string, string][] = [['#3B0764', '#BE185D'], ['#1E3A8A', '#7C3AED'], ['#7C2D12', '#DB2777'], ['#065F46', '#2563EB']];

type Extra = { nota?: string; beneficio?: { texto: string; icone: keyof typeof Feather.glyphMap } };

async function lerExtras(ids: string[]): Promise<Record<string, Extra>> {
  if (!ids.length) return {};
  const agora = new Date().toISOString();
  const [loc, cup, ev] = await Promise.all([
    supabase.from('locais').select('id, rating_media, rating_total').in('id', ids),
    supabase.from('cupons').select('local_id, titulo, vitrine_oferta, valido_ate').in('local_id', ids).eq('ativo', true),
    supabase.from('eventos').select('local_id, data_inicio').in('local_id', ids).eq('quer_lista_vip', true).eq('status', 'aprovado').gte('data_inicio', agora),
  ]);
  const out: Record<string, Extra> = {};
  for (const l of ((loc.data || []) as { id: string; rating_media: number | null; rating_total: number | null }[])) {
    if ((l.rating_total || 0) >= MIN_AVALIACOES && l.rating_media) {
      out[l.id] = { ...(out[l.id] || {}), nota: `${Number(l.rating_media).toFixed(1).replace('.', ',')} (${l.rating_total})` };
    }
  }
  for (const c of ((cup.data || []) as { local_id: string; titulo: string; vitrine_oferta: string | null; valido_ate: string | null }[])) {
    if (c.valido_ate && c.valido_ate < agora) continue;
    if (out[c.local_id]?.beneficio) continue;
    const texto = (c.vitrine_oferta || c.titulo || '').trim();
    if (texto) out[c.local_id] = { ...(out[c.local_id] || {}), beneficio: { texto: texto.length > 26 ? `${texto.slice(0, 25)}…` : texto, icone: 'gift' } };
  }
  for (const e of ((ev.data || []) as { local_id: string }[])) {
    if (out[e.local_id]?.beneficio) continue;
    out[e.local_id] = { ...(out[e.local_id] || {}), beneficio: { texto: 'Lista VIP no app', icone: 'list' } };
  }
  return out;
}

function Degrade({ cores, id }: { cores: [string, string]; id: string }) {
  return (
    <Svg width="100%" height="100%" preserveAspectRatio="none" style={s.img}>
      <Defs><LinearGradient id={id} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={cores[0]} /><Stop offset="1" stopColor={cores[1]} /></LinearGradient></Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

// 16/12 (Andrea): logo não pode ser cortado. Logo da casa, ou imagem muito larga/alta para o quadrado (faixa com o nome,
// flyer de story), aparece inteira sobre a própria imagem desfocada. Foto normal continua preenchendo o quadrado.
function Foto({ uri, ehLogo }: { uri: string; ehLogo?: boolean }) {
  const [prop, setProp] = useState<number | null>(null);
  useEffect(() => {
    let vivo = true;
    setProp(null);
    Image.getSize(uri, (w, h) => { if (vivo && h) setProp(w / h); }, () => {});
    return () => { vivo = false; };
  }, [uri]);
  const inteira = ehLogo || (prop !== null && (prop > 1.6 || prop < 0.7));
  if (!inteira) return <Image source={{ uri }} style={s.img} resizeMode="cover" />;
  return (
    <>
      <Image source={{ uri }} style={[s.img, { opacity: 0.55, transform: [{ scale: 1.5 }] }]} resizeMode="cover" blurRadius={18} />
      <Image source={{ uri }} style={s.img} resizeMode="contain" />
    </>
  );
}

export default function CartoesEmAlta({ titulo, subtitulo, itens, onVerTudo }: { titulo: string; subtitulo?: string; itens: Cartaz[]; onVerTudo?: () => void }) {
  // 16/12 (Andrea): MESMO cartaz dos eventos (112 × 168): foto em cima, categoria na faixa do rodapé e texto solto embaixo.
  const { width } = useWindowDimensions();
  const larg = larguraCartaz(width);
  const altFoto = Math.round(larg * 1.25);
  const [extras, setExtras] = useState<Record<string, Extra>>({});
  const vistos = useRef<Set<string>>(new Set());
  const ids = itens.map((c) => c.localId).filter(Boolean) as string[];
  const chaveIds = ids.join(',');
  useEffect(() => {
    let vivo = true;
    lerExtras(ids).then((x) => { if (vivo) setExtras(x); }).catch(() => {});
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveIds]);
  useEffect(() => {
    for (const c of itens.slice(0, 3)) if (!vistos.current.has(c.chave)) { vistos.current.add(c.chave); c.aoExibir?.(); }
  }, [itens]);
  if (itens.length < 3) return null;

  const aoRolar = (x: number) => {
    const ate = Math.floor((x + width - 16) / (larg + 10)) - 1;
    for (const c of itens.slice(0, ate + 1)) if (!vistos.current.has(c.chave)) { vistos.current.add(c.chave); c.aoExibir?.(); }
  };

  return (
    <View style={s.bloco}>
      <View style={s.cab}>
        {/* 14/12: mesmo cabeçalho das outras fileiras da Home (FileiraCartazes): título 16/700 e "Ver tudo" 15/500 */}
        <Text style={s.titulo} numberOfLines={1}>{subtitulo ? `${subtitulo}` : ''}{titulo}</Text>
        {onVerTudo && (
          <Pressable onPress={onVerTudo} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Ver tudo: ${titulo}`}>
            <Text style={s.verTudo}>Ver tudo</Text>
          </Pressable>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}
        scrollEventThrottle={64} onScroll={(e) => aoRolar(e.nativeEvent.contentOffset.x)}>
        {itens.map((c, i) => {
          const x = c.localId ? extras[c.localId] : undefined;
          return (
            <Pressable key={c.chave} onPress={c.onPress} style={({ pressed }) => [{ width: larg }, pressed && { opacity: 0.85 }]} accessibilityRole="button"
              accessibilityLabel={[c.rotulo || c.titulo, x?.nota ? `nota ${x.nota}` : '', x?.beneficio?.texto || ''].filter(Boolean).join(', ')}>
              <View style={[s.cartaz, { width: larg }]}>
              <View style={[s.foto, { width: larg, height: altFoto }]}>
                {c.foto ? <Foto uri={c.foto} ehLogo={c.ehLogo} />
                  : <Degrade cores={c.degrade || DEGRADES[i % DEGRADES.length]} id={`ea-${i}`} />}
                {!!x?.nota && (
                  <View style={s.nota}><Feather name="star" size={10} color="#FFC94D" /><Text style={s.notaTxt}>{x.nota}</Text></View>
                )}
              </View>
              <View style={s.faixa}><Text style={s.categoria} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1}>{c.etiqueta || ' '}</Text></View>
              </View>
              <View style={s.info}>
                <Text style={s.nome} numberOfLines={1}>{c.titulo}</Text>
                {!!c.sub && <Text style={s.sub} numberOfLines={1}>{c.sub}</Text>}
                {!!x?.beneficio && (
                  <View style={s.beneficio}>
                    <Feather name={x.beneficio.icone} size={12} color="#FF6FA3" />
                    <Text style={s.beneficioTxt} numberOfLines={1}>{x.beneficio.texto}</Text>
                  </View>
                )}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  bloco: { marginTop: 22, marginBottom: 4 },
  cab: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 16, marginBottom: 12, gap: 10 },
  titulo: { ...TITULO_SECAO, color: COR.texto, flex: 1 },
  verTudo: { color: '#FF4FA3', fontSize: 14, fontWeight: '500', paddingVertical: 4 },
  cartaz: { borderRadius: 12, overflow: 'hidden', backgroundColor: '#1F1830' },
  foto: { overflow: 'hidden', backgroundColor: '#232230' },
  faixa: { height: FAIXA, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  categoria: { color: '#FF8AC4', fontSize: 11, fontWeight: '800' },
  img: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' },
  nota: { position: 'absolute', top: 6, right: 6, flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: 'rgba(0,0,0,0.62)', borderRadius: 9, paddingHorizontal: 6, paddingVertical: 2 },
  notaTxt: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '700' },
  info: { paddingTop: 7 },
  nome: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  sub: { color: '#A0A0B2', fontSize: 11.5, marginTop: 2 },
  beneficio: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  beneficioTxt: { color: '#FF6FA3', fontSize: 11.5, fontWeight: '700', flexShrink: 1 },
});
