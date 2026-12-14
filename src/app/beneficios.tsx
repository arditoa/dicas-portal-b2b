// dez/2026 (B5) — "Benefícios em 1 toque" (desenho "1 · Benefícios em 1 toque").
// Abre UMA vez logo depois do cadastro e também por Conta › Meus dados compartilhados.
// "Ligar todos" (antes "Quero os benefícios") liga, numa ação explícita, os 4 consentimentos de lib/beneficios.ts e grava data/hora
// e a versão do texto. NADA vem marcado antes do toque (LGPD). Orientação e gênero não entram aqui.
import { ativarTodosAvisos } from '../lib/push';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COR, RAIO } from '../components/publico/tema';
import { GostosRapidos } from '../components/CadastroExtras';
import { useAuth } from '../lib/authContext';
import { useI18n } from '../lib/i18n';
import { BENEFICIOS_VAZIO, contarLigados, EstadoBeneficios, ITENS_BENEFICIOS, ligarTodosBeneficios, lerBeneficios, marcarBeneficiosVistos } from '../lib/beneficios';

// 02/12/2026 — ícone e cor por benefício (lista no estilo "Novidades" do iPhone, no lugar dos ✓ repetidos).
const ICONE: Record<string, { icone: keyof typeof Feather.glyphMap; cor: string }> = {
  marcas: { icone: 'gift', cor: '#E1306C' },
  cupons: { icone: 'tag', cor: '#F59E0B' },
  aniversario: { icone: 'award', cor: '#8B5CF6' },
  recomendacoes: { icone: 'star', cor: '#14B8A6' },
};

const RESUMO: Record<string, string> = {
  marcas: 'Das marcas parceiras, nas casas que você frequenta.',
  cupons: 'Descontos e Lista VIP nos lugares do seu gosto.',
  aniversario: 'A casa vê só o dia e o mês.',
  recomendacoes: 'Festas e lugares parecidos com o que você curte.',
};

export default function Beneficios() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { t } = useI18n();
  const [estado, setEstado] = useState<EstadoBeneficios>(BENEFICIOS_VAZIO);
  const [enviando, setEnviando] = useState(false);

  useFocusEffect(useCallback(() => {
    if (!user?.id) return;
    void marcarBeneficiosVistos(user.id);
    void lerBeneficios(user.id).then(setEstado).catch(() => {});
  }, [user?.id]));

  const todos = contarLigados(estado) === ITENS_BENEFICIOS.length;
  const voltarHome = () => router.replace('/(tabs)' as any);

  const aceitar = async () => {
    if (!user?.id) {
      return Alert.alert('Entre na sua conta', 'Para receber os benefícios, entre ou crie sua conta.', [
        { text: 'Agora não', style: 'cancel' },
        { text: 'Entrar', onPress: () => router.replace('/(tabs)/profile' as any) },
      ]);
    }
    setEnviando(true);
    const ok = await ligarTodosBeneficios(user.id);
    // 03/12/2026 (Andrea) — no mesmo toque, liga também os avisos no celular (pede a permissão uma vez).
    // Se a pessoa negar a permissão, os benefícios continuam ligados; ela liga os avisos depois em Notificações.
    if (ok) { try { await ativarTodosAvisos(user.id, true); } catch {} }
    setEnviando(false);
    if (!ok) return Alert.alert('Não deu agora', 'Tente de novo em instantes, ou escolha um por um na Conta.');
    setEstado({ marcas: true, cupons: true, aniversario: true, recomendacoes: true });
  };

  return (
    <View style={{ flex: 1, backgroundColor: COR.fundo }}>
      {/* 02/12/2026 — layout no padrão das telas de boas-vindas do iPhone: logo pequeno, título centralizado,
          lista agrupada com ícone colorido por benefício, privacidade em uma linha discreta e botão fixo embaixo. */}
      <ScrollView contentContainerStyle={[s.conteudo, { paddingTop: insets.top + 28 }]} showsVerticalScrollIndicator={false}>
        <Pressable onPress={voltarHome} style={[s.fechar, { top: insets.top + 2 }]} hitSlop={8} accessibilityRole="button" accessibilityLabel="Fechar">
          <Feather name="x" size={20} color={COR.texto} />
        </Pressable>
        <Image source={require('../assets/images/logo-full.png')} style={s.logo} resizeMode="contain" accessibilityLabel="Dicas LGBT+" />
        <Text style={s.titulo} accessibilityRole="header">Ganhe mais saindo{'\n'}com o Dicas</Text>
        <Text style={s.sub}>Com um toque, você passa a receber:</Text>

        <View style={s.grupo}>
          {ITENS_BENEFICIOS.map((it, i) => {
            const ic = ICONE[it.tipo] || { icone: 'check', cor: COR.verde };
            return (
              // 03/12/2026: o separador ia na linha inteira (com recuo), o que empurrava o ícone das linhas 2 a 4 para a direita.
              // Agora o recuo fica só no texto, como nas listas do iPhone, e todos os ícones alinham.
              <View key={it.tipo} style={s.item}>
                <View style={[s.icone, { backgroundColor: ic.cor }]}><Feather name={ic.icone} size={18} color="#FFFFFF" /></View>
                <View style={[s.itemMiolo, i < ITENS_BENEFICIOS.length - 1 && s.itemBorda]}>
                  <Text style={s.itemTitulo}>{it.titulo}</Text>
                  <Text style={s.itemTexto}>{RESUMO[it.tipo]}</Text>
                </View>
              </View>
            );
          })}
        </View>

        {/* 14/12/2026 — depois de ligar: os gostos em 1 tela, para as dicas e os avisos virem do jeito da pessoa */}
        {todos && !!user?.id && (
          <View style={s.gostos}><GostosRapidos userId={user.id} /></View>
        )}

        <View style={s.confianca}>
          <Feather name="lock" size={13} color={COR.detalhe} style={{ marginTop: 2 }} />
          <Text style={s.confiancaTxt}>
            Casas e marcas veem só números somados, nunca seu nome ou contato. Orientação e gênero ficam só com você. Você desliga quando quiser, na Conta.
          </Text>
        </View>
      </ScrollView>

      <View style={[s.rodape, { paddingBottom: insets.bottom + 12 }]}>
        {todos ? (
          // 12/12/2026 — estado "ligado" é confirmação, não ação: discreto, no tamanho dos botões do app (44, raio 12, 14/600).
          <View style={s.ligados} accessibilityRole="text" accessibilityLabel={t('benef.ligados')}>
            <Feather name="check-circle" size={16} color={COR.verde} />
            <Text style={s.ligadosTxt}>{t('benef.ligados')}</Text>
          </View>
        ) : (
          // 03/12/2026 (Andrea) — mesmo modelo do botão "Fazer check-in" (BotaoFixoRodape): fundo escuro com toque de rosa,
          // contorno rosa, ícone numa bolinha rosa, título e uma linha do que acontece.
          <Pressable style={({ pressed }) => [s.botao, pressed && { opacity: 0.85 }]} onPress={() => void aceitar()} disabled={enviando} accessibilityRole="button" accessibilityState={{ busy: enviando }} accessibilityLabel={`${t('benef.ligarTodos')}. ${t('benef.ligarSub')}`}>
            {enviando ? <ActivityIndicator color="#FFFFFF" /> : (
              <>
                <View style={s.botaoBola}><Feather name="gift" size={17} color="#FFFFFF" /></View>
                <View style={{ flexShrink: 1 }}>
                  <Text style={s.botaoTxt} numberOfLines={1}>{t('benef.ligarTodos')}</Text>
                  <Text style={s.botaoSub} numberOfLines={1}>{t('benef.ligarSub')}</Text>
                </View>
              </>
            )}
          </Pressable>
        )}
        <View style={s.links}>
          <Pressable onPress={() => router.push('/meus-dados' as any)} style={s.link} accessibilityRole="button">
            <Text style={s.linkTxtRosa}>{t('benef.escolher')}</Text>
          </Pressable>
          <Text style={s.linkPonto}>·</Text>
          <Pressable onPress={voltarHome} style={s.link} accessibilityRole="button">
            <Text style={s.linkTxt}>{todos ? t('benef.irInicio') : t('benef.agoraNao')}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  conteudo: { flexGrow: 1, paddingHorizontal: 16, paddingBottom: 24 },
  fechar: { position: 'absolute', right: 0, width: 36, height: 36, borderRadius: 18, backgroundColor: COR.cartao, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  logo: { height: 40, width: Math.round((40 * 1400) / 611), alignSelf: 'center' },
  titulo: { color: COR.texto, fontSize: 26, lineHeight: 32, fontWeight: '800', textAlign: 'center', marginTop: 24 },
  sub: { color: COR.detalhe, fontSize: 15, lineHeight: 21, textAlign: 'center', marginTop: 8, marginBottom: 24 },
  grupo: { backgroundColor: COR.cartao, borderRadius: 18, overflow: 'hidden' },
  item: { flexDirection: 'row', gap: 14, alignItems: 'center', paddingLeft: 16 },
  itemMiolo: { flex: 1, paddingVertical: 14, paddingRight: 16 },
  itemBorda: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.08)' },
  icone: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  itemTitulo: { color: COR.texto, fontSize: 16, fontWeight: '700' },
  itemTexto: { color: COR.detalhe, fontSize: 14, lineHeight: 19, marginTop: 2 },
  confianca: { flexDirection: 'row', gap: 8, marginTop: 18, paddingHorizontal: 6 },
  gostos: { backgroundColor: COR.cartao, borderRadius: 18, padding: 16, marginTop: 16 },
  confiancaTxt: { flex: 1, color: COR.detalhe, fontSize: 12.5, lineHeight: 18 },
  rodape: { paddingHorizontal: 20, paddingTop: 12, backgroundColor: COR.fundo, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.08)' },
  botao: { height: 48, borderRadius: 12, backgroundColor: '#E1306C2E', borderWidth: 1, borderColor: '#E1306C99', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12 },
  botaoBola: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#E1306C', alignItems: 'center', justifyContent: 'center' },
  botaoTxt: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  botaoSub: { color: '#E8D9EE', fontSize: 12, fontWeight: '500', marginTop: 1 },
  ligados: { height: 44, borderRadius: 12, backgroundColor: 'rgba(52,211,153,0.08)', borderWidth: 1, borderColor: 'rgba(52,211,153,0.35)', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  ligadosTxt: { color: '#A7F3D0', fontSize: 14, fontWeight: '600' },
  links: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, marginTop: 4 },
  link: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  linkPonto: { color: COR.detalhe, fontSize: 15 },
  linkTxt: { color: COR.detalhe, fontSize: 15, fontWeight: '600' },
  linkTxtRosa: { color: COR.rosa, fontSize: 15, fontWeight: '600', textDecorationLine: 'underline' }, // terciário do padrão
});
