// 11/12/2026 — Faixa "Ganhe mais saindo com o Dicas" (Andrea gostou dos cartões de benefício do Airbnb).
// Cada cartão diz UMA coisa concreta, tem UM botão e só aparece se o benefício existe no app.
// Quais faixas aparecem (até 5) é decidido no Modo equipe: Vitrine > Home > Faixas de benefícios (tabela home_faixas_beneficios, migração 184).
// Sem a tabela, usa a lista padrão abaixo. Não é anúncio: nada de "patrocinado" aqui (cartão de marca, se um dia entrar, leva a etiqueta "Parceiro").
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { TITULO_SECAO } from '../../constants/theme';
import { useAuth } from '../../lib/authContext';
import { contarLigados, lerBeneficios } from '../../lib/beneficios';
import { supabase } from '../../lib/supabase';
import { registrarVitrine } from '../../lib/vitrine';
import Botao from '../ui/Botao';
import { BANNER } from '../../constants/banner';
import FundoCaixaDegrade from '../FundoCaixaDegrade';
import { COR } from './tema';

export const LIMITE_FAIXAS = 5;

// 14/12/2026 — Home nova: degradês vivos da paleta do Dicas por benefício (Trip = ciano/azul, a cor da aba Trip).
const DEGRADE_VIVO: Record<string, [string, string]> = {
  cupons: ['#8B2CF5', '#E1306C'],
  trip: ['#0891B2', '#2563EB'],
  conta: ['#E1306C', '#F59E0B'],
  festas: ['#6D28D9', '#DB2777'],
  ingressos: ['#2563EB', '#7C3AED'],
};
const DEGRADES_EXTRA: [string, string][] = [['#8B2CF5', '#E1306C'], ['#0891B2', '#2563EB'], ['#E1306C', '#F59E0B']];

// 14/12/2026 — fotos REAIS por benefício (Home nova): cupons = foto de uma casa com cupom ativo; festas/ingressos = flyer de uma
// festa aprovada que vem aí; trip = foto de um destino da Trip; conta = foto de um Membro Fundador. Sem foto, fica só o degradê.
const cacheFotos: { fotos: Record<string, string> | null } = { fotos: null };
async function lerFotosBeneficios(): Promise<Record<string, string>> {
  if (cacheFotos.fotos) return cacheFotos.fotos;
  const agora = new Date().toISOString();
  const sorteia = (xs: (string | null | undefined)[]) => { const v = xs.filter(Boolean) as string[]; return v.length ? v[Math.floor(Math.random() * v.length)] : undefined; };
  const [cup, ev, des, fund] = await Promise.all([
    supabase.from('cupons').select('local_id').eq('ativo', true).limit(40),
    supabase.from('eventos').select('foto_capa_url').eq('status', 'aprovado').gte('data_inicio', agora).not('foto_capa_url', 'is', null).limit(20),
    (supabase.from('destinos') as any).select('slug, foto_url').eq('ativo', true).not('foto_url', 'is', null).limit(12),
    supabase.from('locais').select('foto_capa_url').eq('plano_comercial', 'fundador').not('foto_capa_url', 'is', null).limit(20),
  ]);
  const idsCupom = [...new Set(((cup.data || []) as { local_id: string }[]).map((c) => c.local_id))];
  const locCupom = idsCupom.length ? await supabase.from('locais').select('foto_capa_url').in('id', idsCupom).not('foto_capa_url', 'is', null) : { data: [] };
  const fotoFesta = sorteia(((ev.data || []) as { foto_capa_url: string }[]).map((e) => e.foto_capa_url));
  const destinos = (des.data || []) as { slug: string; foto_url: string }[];
  const fotos: Record<string, string> = {};
  const pCupom = sorteia(((locCupom.data || []) as { foto_capa_url: string }[]).map((l) => l.foto_capa_url));
  const pTrip = destinos.find((d) => d.slug !== 'sao-paulo')?.foto_url || destinos[0]?.foto_url;
  const pConta = sorteia(((fund.data || []) as { foto_capa_url: string }[]).map((l) => l.foto_capa_url));
  if (pCupom) fotos.cupons = pCupom;
  if (fotoFesta) { fotos.festas = fotoFesta; fotos.ingressos = fotoFesta; }
  if (pTrip) fotos.trip = pTrip;
  if (pConta) fotos.conta = pConta;
  cacheFotos.fotos = fotos;
  return fotos;
}

// Véu da marca por cima da foto: leve em cima (a foto aparece) e cor escura embaixo, onde fica o texto branco.
function VeuMarca({ id, cores, w, h }: { id: string; cores: [string, string]; w: number; h: number }) {
  return (
    <Svg style={StyleSheet.absoluteFill} width={w} height={h} pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={cores[0]} stopOpacity={0.3} />
          <Stop offset="0.45" stopColor={escurecer(cores[0], 0.35)} stopOpacity={0.6} />
          <Stop offset="1" stopColor={escurecer(cores[0], 0.6)} stopOpacity={0.95} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width={w} height={h} fill={`url(#${id})`} />
    </Svg>
  );
}

// Escurece um hex em direção ao preto (t = 0 mantém, 1 = preto). Os cartões usam a cor da faixa em degradê escuro,
// como o banner de Experiências, e o texto branco segue legível em qualquer cor.
function escurecer(hex: string, t: number) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * (1 - t)));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
export type FaixaBeneficio = { chave: string; titulo: string; botao: string; icone: string; cor: string; rota: string; ordem: number; ativo: boolean };

export const FAIXAS_PADRAO: FaixaBeneficio[] = [
  { chave: 'conta', titulo: 'Ative seus benefícios: brindes, cupons e mimo de aniversário', botao: 'Ativar', icone: 'gift', cor: '#E1306C', rota: '/beneficios', ordem: 1, ativo: true },
  { chave: 'cupons', titulo: 'Cupons e Lista VIP que valem hoje', botao: 'Ver cupons', icone: 'tag', cor: '#F97316', rota: '/coupons', ordem: 2, ativo: true },
  { chave: 'festas', titulo: 'Festas da cidade com Lista VIP e ingresso no app', botao: 'Ver festas', icone: 'zap', cor: '#8B2CF5', rota: '/(tabs)/events', ordem: 3, ativo: true },
  { chave: 'ingressos', titulo: 'Ingresso no app: QR na porta, sem fila', botao: 'Ver ingressos', icone: 'smartphone', cor: '#2563EB', rota: '/ingressos', ordem: 4, ativo: true },
  { chave: 'trip', titulo: 'Viaje com segurança: roteiros e hospedagens LGBT+', botao: 'Explorar', icone: 'compass', cor: '#10B981', rota: '/(tabs)/tourism', ordem: 5, ativo: true },
];

// `quadrado` (Home nova): desde 16/12/2026 é o cartão LARGO 16:9 (referência da Andrea: "Assista Ao Vivo" do Globoplay), 1 inteiro e
// um pedaço do próximo, para quebrar o ritmo entre as fileiras de cartazes pequenos.
export default function FileiraBeneficios({ quadrado }: { quadrado?: boolean } = {}) {
  const router = useRouter();
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const [ligados, setLigados] = useState<number | null>(null);
  const [faixas, setFaixas] = useState<FaixaBeneficio[]>(FAIXAS_PADRAO);
  const [fotos, setFotos] = useState<Record<string, string>>(cacheFotos.fotos || {});
  useEffect(() => {
    if (!quadrado) return;
    let vivo = true;
    lerFotosBeneficios().then((f) => { if (vivo) setFotos(f); }).catch(() => {});
    return () => { vivo = false; };
  }, [quadrado]);

  useEffect(() => {
    let vivo = true;
    void (supabase.from('home_faixas_beneficios') as any).select('chave, titulo, botao, icone, cor, rota, ordem, ativo').order('ordem').then(
      (r: { data: FaixaBeneficio[] | null; error: unknown }) => { if (vivo && !r.error && r.data && r.data.length) setFaixas(r.data); },
      () => {},
    );
    return () => { vivo = false; };
  }, []);

  useEffect(() => {
    if (!user?.id) { setLigados(null); return; }
    let vivo = true;
    void lerBeneficios(user.id).then((e) => { if (vivo) setLigados(contarLigados(e)); }).catch(() => {});
    return () => { vivo = false; };
  }, [user?.id]);

  const cartoes = faixas
    .filter((f) => f.ativo)
    .sort((a, b) => a.ordem - b.ordem)
    .slice(0, LIMITE_FAIXAS)
    .map((f) => {
      if (f.chave !== 'conta') return f;
      if (!user) return { ...f, titulo: 'Crie sua conta e receba brindes, cupons e mimos', botao: 'Entrar', rota: '/(tabs)/profile' };
      if (ligados !== null && ligados < 4) return f;
      return null; // já ligou os 4 (ou ainda carregando): não mostra
    })
    .filter(Boolean) as FaixaBeneficio[];

  // Medição (vitrine_eventos, sem local): 'beneficio:<chave>'. Vistas = os 2 primeiros cartões ao abrir a Home; toques = cartão ou botão. Aparece no Modo equipe.
  const chavesVistas = cartoes.slice(0, 2).map((c) => c.chave).join(',');
  useEffect(() => {
    chavesVistas.split(',').filter(Boolean).forEach((k) => registrarVitrine(null, `beneficio:${k}`, 'exibicao'));
  }, [chavesVistas]);
  const abrir = (c: FaixaBeneficio) => { registrarVitrine(null, `beneficio:${c.chave}`, 'clique'); router.push(c.rota as any); };
  if (!cartoes.length) return null;
  // Largo: 73% da tela (393 → 287 × 161) com o próximo aparecendo; um cartão sozinho ocupa a largura toda. Em tela larga não passa de 360.
  const w = quadrado ? Math.min(360, cartoes.length === 1 ? width - 32 : Math.round(width * 0.73)) : Math.min(Math.round(width * 0.78), 340);
  const h = Math.round((w * 9) / 16);
  return (
    <View style={s.bloco}>
      <Text style={s.titulo} accessibilityRole="header" numberOfLines={1}>Ganhe mais saindo com o Dicas</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={w + 10} snapToAlignment="start" decelerationRate="fast" contentContainerStyle={s.fileira}>
        {cartoes.map((c, i) => (
          // 11/12/2026 — o cartão INTEIRO é clicável (antes só o botãozinho respondia); o botão continua como pista visual da ação.
          <Pressable
            key={c.chave}
            onPress={() => abrir(c)}
            accessibilityRole="button"
            accessibilityLabel={`${c.botao}: ${c.titulo}`}
            style={({ pressed }) => [s.cartao, quadrado && [s.quadrado, { height: h }], { width: w, backgroundColor: quadrado ? (DEGRADE_VIVO[c.chave] || DEGRADES_EXTRA[i % DEGRADES_EXTRA.length])[0] : escurecer(c.cor, 0.3) }, pressed && { opacity: 0.88 }]}
          >
            <FundoCaixaDegrade id={`fb-${c.chave}`} cores={quadrado ? (DEGRADE_VIVO[c.chave] || DEGRADES_EXTRA[i % DEGRADES_EXTRA.length]) : [escurecer(c.cor, 0.5), escurecer(c.cor, 0.12)]} />
            {quadrado ? (
              <>
                {fotos[c.chave] ? (
                  <>
                    <Image source={{ uri: fotos[c.chave] }} style={[StyleSheet.absoluteFill, { width: w, height: h }]} resizeMode="cover" accessible={false} />
                    <VeuMarca id={`veu-${c.chave}`} cores={DEGRADE_VIVO[c.chave] || DEGRADES_EXTRA[i % DEGRADES_EXTRA.length]} w={w} h={h} />
                  </>
                ) : (
                  /* sem foto: marca d'água com o ícone grande e apagado no canto de baixo */
                  <View style={s.marcaDagua} pointerEvents="none"><Feather name={c.icone as any} size={84} color="rgba(255,255,255,0.13)" /></View>
                )}
                <View style={s.bolhaPeq}><Feather name={c.icone as any} size={17} color="#FFFFFF" /></View>
                <Text style={s.tituloQuadrado} numberOfLines={2}>{c.titulo}</Text>
                <View style={s.botaoPeq} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                  <Text style={s.botaoPeqTxt} numberOfLines={1}>{c.botao}</Text>
                  <Feather name="arrow-right" size={13} color="#FFFFFF" />
                </View>
              </>
            ) : (<>
            <View style={s.texto}>
              <Text style={s.tituloCartao} numberOfLines={3}>{c.titulo}</Text>
              <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                <Botao titulo={c.botao} variante="secundario" tamanho="pequeno" larguraTotal={false} estilo={{ backgroundColor: 'rgba(255,255,255,0.14)', borderColor: 'rgba(255,255,255,0.45)' }} onPress={() => abrir(c)} />
              </View>
            </View>
            <View style={s.bolha}>
              <Feather name={c.icone as any} size={24} color="#FFFFFF" />
            </View>
            </>)}
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

// Mesmo ritmo das outras fileiras da Home (FileiraCartazes): título a 16 da borda, cartões começando a 16 e sobrando um pedaço do próximo.
const s = StyleSheet.create({
  bloco: { marginTop: 22, marginBottom: 10 },
  titulo: { ...TITULO_SECAO, color: COR.texto, marginHorizontal: 16, marginBottom: 12 },
  fileira: { gap: 10, paddingHorizontal: 16 },
  cartao: { height: BANNER.altura, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingLeft: 16, paddingRight: 14, borderRadius: BANNER.raio, overflow: 'hidden' }, // medida padrão dos banners (constants/banner.ts)
  bolha: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  texto: { flex: 1, gap: 12, alignItems: 'flex-start' },
  tituloCartao: { color: COR.texto, fontSize: 16, fontWeight: '600', lineHeight: 22 },
  quadrado: { flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'flex-end', gap: 9, padding: 14, paddingLeft: 14 },
  bolhaPeq: { position: 'absolute', top: 12, left: 12, width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.35)' },
  marcaDagua: { position: 'absolute', right: -10, top: -8 },
  tituloQuadrado: { color: COR.texto, fontSize: 16, fontWeight: '700', lineHeight: 20 },
  botaoPeq: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.55)', borderRadius: 14, paddingHorizontal: 10, minHeight: 30, backgroundColor: 'rgba(255,255,255,0.16)' },
  botaoPeqTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
});
