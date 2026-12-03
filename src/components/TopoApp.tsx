// 01/12/2026 — topo das TELAS INTERNAS (padrão do iPhone): à esquerda só o voltar (chevron 26, área de toque 44,
// mesma ação de antes: volta ou, sem histórico, vai ao Início); à direita, opcional, a pílula da cidade
// (`comCidade`: só nas telas que dependem da cidade — categoria, tipo de evento, roteiros, destinos).
// Sem logo e sem idioma aqui: o logo fica só no cabeçalho das abas (components/CabecalhoAba.tsx).
// Versão anterior (logo + cidade + idioma): _to_delete/antes-dez-2026/src__components__TopoApp.antes-cabecalho.tsx
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCidadeAtual } from '../hooks/useCidadeAtual';
import { useI18n } from '../lib/i18n';
import MarcaApp from './MarcaApp';

const C = { card: '#161520', border: '#232230', text: '#FFFFFF' };

export default function TopoApp({ voltar = true, comInsets = true, comCidade = false }: { voltar?: boolean; comInsets?: boolean; comCidade?: boolean }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const local = useCidadeAtual();
  return (
    <View style={[s.topo, { paddingTop: (comInsets ? insets.top : 0) + 4 }]}>
      {/* 01/12/2026 (tarde) — volta o logo ao lado do voltar: mais harmonioso e dispensa o título grande. */}
      <View style={s.esquerda}>
        {voltar && (
          <TouchableOpacity
            style={s.voltar}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)' as any))}
            accessibilityRole="button"
            accessibilityLabel="Voltar"
          >
            <Feather name="chevron-left" size={26} color={C.text} />
          </TouchableOpacity>
        )}
        <MarcaApp semFrase />
      </View>
      {comCidade && (
        <TouchableOpacity
          style={s.chip}
          activeOpacity={0.8}
          onPress={() => (local.autorizado ? router.push('/(tabs)/explore') : local.ativar())}
          accessibilityRole="button"
          accessibilityLabel={local.cidade ? `${t('home.voceEstaEm')} ${local.cidade}` : t('home.ativarLocalizacao')}
        >
          <Image source={require('../assets/images/pin-localizacao.png')} style={s.pin} resizeMode="contain" />
          <Text style={s.chipTxt} numberOfLines={1}>{local.cidade || t('home.localizacao')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  topo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 8, marginBottom: 10 },
  // 44 de área de toque; o ícone fica alinhado com a margem 16 do título logo abaixo.
  esquerda: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  voltar: { width: 40, height: 44, alignItems: 'flex-start', justifyContent: 'center', paddingLeft: 2 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, maxWidth: 150, paddingHorizontal: 10, marginRight: 8, borderRadius: 18, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  pin: { width: 18, height: 14 },
  chipTxt: { fontSize: 12, fontWeight: '700', color: C.text, flexShrink: 1 },
});
