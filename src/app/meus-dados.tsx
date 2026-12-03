// dez/2026 (B5) — Conta › Meus dados compartilhados › "Escolher um por um": os 4 benefícios, cada um com seu
// interruptor (desligados até a pessoa ligar; cada mudança fica registrada com a versão do texto).
// Logo abaixo, os relatórios de público (identidade de gênero e orientação: consentimentos próprios, 114/115)
// e "Apagar meu histórico de presença" — que antes ficavam soltos na Conta.
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import PrivacidadeComunidade from '../components/PrivacidadeComunidade';
import { estiloSecao, TelaPublica } from '../components/publico/TelaPublica';
import { COR } from '../components/publico/tema';
import { useAuth } from '../lib/authContext';
import { BENEFICIOS_VAZIO, definirBeneficio, EstadoBeneficios, ITENS_BENEFICIOS, lerBeneficios, TipoBeneficio } from '../lib/beneficios';

const ICONE: Record<TipoBeneficio, keyof typeof Feather.glyphMap> = { marcas: 'gift', cupons: 'tag', aniversario: 'calendar', recomendacoes: 'star' };
const COR_ICONE: Record<TipoBeneficio, string> = { marcas: '#FF4FA3', cupons: '#F59E0B', aniversario: '#A855F7', recomendacoes: '#3B82F6' };

export default function MeusDados() {
  const router = useRouter();
  const { user } = useAuth();
  const [estado, setEstado] = useState<EstadoBeneficios>(BENEFICIOS_VAZIO);
  const [salvando, setSalvando] = useState<TipoBeneficio | null>(null);

  useFocusEffect(useCallback(() => {
    if (user?.id) void lerBeneficios(user.id).then(setEstado).catch(() => {});
  }, [user?.id]));

  const mudar = async (tipo: TipoBeneficio, valor: boolean) => {
    if (!user?.id) return;
    setSalvando(tipo);
    setEstado((e) => ({ ...e, [tipo]: valor }));
    const ok = await definirBeneficio(user.id, tipo, valor);
    setSalvando(null);
    if (!ok) {
      setEstado((e) => ({ ...e, [tipo]: !valor }));
      Alert.alert('Não deu agora', 'Tente de novo em instantes.');
    }
  };

  if (!user?.id) {
    return (
      <TelaPublica titulo="Meus dados compartilhados" subtitulo="Entre na sua conta para escolher o que compartilhar.">
        <Pressable style={s.entrar} onPress={() => router.replace('/(tabs)/profile' as any)} accessibilityRole="button">
          <Text style={s.entrarTxt}>Entrar</Text>
        </Pressable>
      </TelaPublica>
    );
  }

  return (
    <TelaPublica titulo="Meus dados compartilhados" subtitulo="Ligue só o que quiser. Casas e marcas veem só números somados, nunca seu nome ou contato.">
      <Text style={estiloSecao.titulo}>BENEFÍCIOS</Text>
      <View style={estiloSecao.bloco}>
        {ITENS_BENEFICIOS.map((it, i) => (
          <View key={it.tipo} style={[s.linha, i < ITENS_BENEFICIOS.length - 1 && s.separador]}>
            <View style={[s.icone, { backgroundColor: COR_ICONE[it.tipo] }]}><Feather name={ICONE[it.tipo]} size={16} color="#FFF" /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.nome}>{it.titulo}</Text>
              <Text style={s.texto}>{it.texto}</Text>
            </View>
            <Switch
              value={estado[it.tipo]}
              onValueChange={(v) => void mudar(it.tipo, v)}
              disabled={salvando === it.tipo}
              trackColor={{ true: COR.verde, false: '#3A3150' }}
              thumbColor="#FFF"
              ios_backgroundColor="#3A3150"
              accessibilityLabel={it.titulo}
            />
          </View>
        ))}
      </View>
      <Text style={s.rodape}>Você pode mudar quando quiser. Desligar para de usar o dado a partir de agora.</Text>

      <Text style={estiloSecao.titulo}>RELATÓRIOS DE PÚBLICO E PRESENÇA</Text>
      <View style={estiloSecao.bloco}>
        <PrivacidadeComunidade userId={user.id} />
      </View>
      <Text style={s.rodape}>Orientação sexual e identidade de gênero têm autorização própria e separada. Nada vem ligado.</Text>
    </TelaPublica>
  );
}

const s = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 64 },
  separador: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COR.separador },
  icone: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  nome: { color: COR.texto, fontSize: 16, fontWeight: '600' },
  texto: { color: COR.detalhe, fontSize: 13, lineHeight: 18, marginTop: 2 },
  rodape: { color: COR.detalhe, fontSize: 12, lineHeight: 17, marginTop: 7, marginHorizontal: 6 },
  entrar: { marginTop: 20, height: 50, borderRadius: 16, backgroundColor: COR.rosa, alignItems: 'center', justifyContent: 'center' },
  entrarTxt: { color: COR.textoSobreRosa, fontSize: 16, fontWeight: '800' },
});
