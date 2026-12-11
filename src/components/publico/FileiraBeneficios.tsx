// 11/12/2026 — Faixa "Ganhe mais saindo com o Dicas" (Andrea gostou dos cartões de benefício do Airbnb).
// Cada cartão diz UMA coisa concreta, tem UM botão e só aparece se o benefício existe no app.
// Quais faixas aparecem (até 5) é decidido no Modo equipe: Vitrine > Home > Faixas de benefícios (tabela home_faixas_beneficios, migração 184).
// Sem a tabela, usa a lista padrão abaixo. Não é anúncio: nada de "patrocinado" aqui (cartão de marca, se um dia entrar, leva a etiqueta "Parceiro").
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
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

export default function FileiraBeneficios() {
  const router = useRouter();
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const [ligados, setLigados] = useState<number | null>(null);
  const [faixas, setFaixas] = useState<FaixaBeneficio[]>(FAIXAS_PADRAO);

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
  const w = Math.min(Math.round(width * 0.78), 340);
  return (
    <View style={s.bloco}>
      <Text style={s.titulo} accessibilityRole="header" numberOfLines={1}>Ganhe mais saindo com o Dicas</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={w + 10} snapToAlignment="start" decelerationRate="fast" contentContainerStyle={s.fileira}>
        {cartoes.map((c) => (
          // 11/12/2026 — o cartão INTEIRO é clicável (antes só o botãozinho respondia); o botão continua como pista visual da ação.
          <Pressable
            key={c.chave}
            onPress={() => abrir(c)}
            accessibilityRole="button"
            accessibilityLabel={`${c.botao}: ${c.titulo}`}
            style={({ pressed }) => [s.cartao, { width: w, backgroundColor: escurecer(c.cor, 0.3) }, pressed && { opacity: 0.88 }]}
          >
            <FundoCaixaDegrade id={`fb-${c.chave}`} cores={[escurecer(c.cor, 0.5), escurecer(c.cor, 0.12)]} />
            <View style={s.texto}>
              <Text style={s.tituloCartao} numberOfLines={3}>{c.titulo}</Text>
              <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                <Botao titulo={c.botao} variante="secundario" tamanho="pequeno" larguraTotal={false} estilo={{ backgroundColor: 'rgba(255,255,255,0.14)', borderColor: 'rgba(255,255,255,0.45)' }} onPress={() => abrir(c)} />
              </View>
            </View>
            <View style={s.bolha}>
              <Feather name={c.icone as any} size={24} color="#FFFFFF" />
            </View>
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
});
