// Home (09/12/2026): a caixa "Experiências" virou um banner largo com pílulas por cima (Date, Dançar, Drag…).
// Cada pílula abre a lista já filtrada; tocar no banner abre a página Experiências (com as 6 vagas de banner).
// É também um espaço vendável ("Experiências com [marca]"): com patrocínio cadastrado em experiencia-1..6, usa a foto
// e o nome da marca. Sem nenhuma marcação de "patrocinado" (decisão da Andrea).
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { carregarConfigExperiencias, EXPERIENCIAS_PADRAO, ExperienciaDef } from '../../lib/experiencias';
import { Patrocinio, registrarVitrine } from '../../lib/vitrine';
import { BANNER } from '../../constants/banner';
import { useI18n } from '../../lib/i18n';

// 12/12/2026 — cada pílula tem a sua cor (Aniversário, Dates, Dançar…), fixa por experiência (posição na lista padrão,
// não na ordem exibida), para a cor "pertencer" à experiência mesmo quando a ordem muda. Sem roxo, que é o fundo do banner.
const PALETA_PILULAS = ['#FF5FA8', '#FF9F43', '#FFD84D', '#4ADE80', '#2DD4BF', '#60A5FA', '#FF6B6B', '#A3E635'];
function corDaPilula(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export default function BannerExperiencias({ ordem, marca }: { ordem: string[]; marca?: Patrocinio | null }) {
  const router = useRouter();
  const { t, idioma } = useI18n();
  // 12/12/2026 — em PT vale o nome do Modo equipe; em EN/ES, a tradução da experiência (se houver)
  const rotulo = (x: ExperienciaDef) => { if (idioma === 'pt') return x.label; const k = `exp.${x.slug}`; const v = t(k); return v === k ? x.label : v; };
  const [lista, setLista] = useState<ExperienciaDef[]>(EXPERIENCIAS_PADRAO);
  useEffect(() => { let vivo = true; void carregarConfigExperiencias().then((c) => { if (vivo && c.lista.length) setLista(c.lista); }); return () => { vivo = false; }; }, []);
  useEffect(() => { if (marca?.local_id) registrarVitrine(marca.local_id, 'patrocinio:home-experiencias', 'exibicao'); }, [marca?.local_id]);
  const pilulas = [...ordem.map((sl) => lista.find((x) => x.slug === sl)).filter(Boolean), ...lista.filter((x) => !ordem.includes(x.slug))] as ExperienciaDef[];
  // 09/12/2026 — degradê roxo em 3 tons (escuro → violeta → lilás), mais suave que o azul-roxo chapado de antes.
  const cores: [string, string, string] = marca ? [marca.cor1 || '#2A0E5C', marca.cor1 || '#6D28D9', marca.cor2 || '#C084FC'] : ['#1E0A45', '#6D28D9', '#B57BFF'];

  return (
    <TouchableOpacity style={s.banner} activeOpacity={0.92} onPress={() => { if (marca?.local_id) registrarVitrine(marca.local_id, 'patrocinio:home-experiencias', 'clique'); router.push('/secao/experiencia' as any); }}
      accessibilityRole="button" accessibilityLabel={`${t('home.tile.experiencia')}: ${t('home.expSub')}`}>
      <View style={s.fundo} pointerEvents="none"><Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs><LinearGradient id="bx-exp" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={cores[0]} /><Stop offset="0.55" stopColor={cores[1]} /><Stop offset="1" stopColor={cores[2]} /></LinearGradient></Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#bx-exp)" />
      </Svg></View>
      {!!marca?.imagem_url && (
        <>
          <Image source={{ uri: marca.imagem_url }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10,6,20,0.55)' }]} />
        </>
      )}
      <View style={s.topo}>
        <View style={{ flex: 1 }}>
          <Text style={s.titulo}>{t('home.tile.experiencia')}</Text>
          <Text style={s.sub} numberOfLines={1}>{marca ? t('home.expSubMarca', { marca: marca.titulo }) : t('home.expSub')}</Text>
        </View>
        <Feather name="chevron-right" size={20} color="#FFFFFF" />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, height: 38 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 14, alignItems: 'center' }}>
        {pilulas.slice(0, 8).map((x) => {
          const cor = PALETA_PILULAS[Math.max(0, lista.findIndex((y) => y.slug === x.slug)) % PALETA_PILULAS.length];
          return (
          <TouchableOpacity key={x.slug} style={[s.pilula, { backgroundColor: corDaPilula(cor, 0.26), borderColor: corDaPilula(cor, 0.9) }]} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={rotulo(x)}
            onPress={() => router.push(`/category/todos?experiencia=${encodeURIComponent(x.slug)}&title=${encodeURIComponent(x.label)}` as any)}>
            {x.icone.startsWith('mci:') ? <MaterialCommunityIcons name={x.icone.slice(4) as any} size={15} color={cor} /> : <Feather name={x.icone as any} size={14} color={cor} />}
            <Text style={s.pilulaTxt}>{rotulo(x)}</Text>
          </TouchableOpacity>
          );
        })}
      </ScrollView>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  banner: { marginHorizontal: 16, marginTop: 22, borderRadius: 18, overflow: 'hidden', paddingTop: 20, paddingBottom: 16, height: BANNER.altura, backgroundColor: '#4C1D95' },
  fundo: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  topo: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, marginBottom: 22 }, // 11/12: pílulas um pouco mais abaixo do subtítulo
  titulo: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  sub: { color: 'rgba(255,255,255,0.85)', fontSize: 13, marginTop: 2 },
  pilula: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' },
  pilulaTxt: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
});
