import { Feather } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../../lib/i18n';

// Nova versão (Home estilo Uber): Início · Mapa · Eventos · Trip · Conta.
// A caixa de entrada não tem aba própria — fica dentro de Conta (e tem
// atalho no topo da Home).
// 11/12/2026 — botão da aba com a cápsula da aba ativa de cantos redondos (o fundo padrão do React Navigation saía quadrado).
function BotaoAba(props: any) {
  const focado = !!props.accessibilityState?.selected;
  return (
    <Pressable
      onPress={props.onPress}
      onLongPress={props.onLongPress}
      accessibilityRole="button"
      accessibilityState={props.accessibilityState}
      accessibilityLabel={props.accessibilityLabel}
      testID={props.testID}
      style={{ flex: 1, marginVertical: 10, marginHorizontal: 2, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: focado ? 'rgba(255,255,255,0.10)' : 'transparent' }}
    >
      {props.children}
    </Pressable>
  );
}

export default function TabLayout() {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const nativo = Platform.OS !== 'web';
  // 11/12/2026 — barra FLUTUANTE (referência Globoplay): uma pílula com sombra, margem nas laterais e a aba ativa numa cápsula clara.
  // A faixa em volta continua escura e sólida (#0B0B0E), então nada do conteúdo passa por baixo e nenhuma tela precisa de ajuste.
  const barraNativa = nativo ? {
    height: 72 + insets.bottom, paddingTop: 0, paddingBottom: insets.bottom, paddingHorizontal: 18, borderTopWidth: 0, backgroundColor: '#0B0B0E',
  } : null;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarInactiveTintColor: '#A0A0B2',
        tabBarStyle: {
          backgroundColor: '#0B0B0E',
          borderTopColor: '#232230',
          ...barraNativa,
          // No navegador do iPhone a barra do Safari cobre o pé da página: mais altura e respiro embaixo para os nomes das abas não cortarem
          ...(Platform.OS === 'web' ? { height: 76, paddingTop: 6, paddingBottom: 18 } : null),
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        tabBarActiveTintColor: '#FF4FA3',
        ...(nativo ? {
          tabBarButton: (p: any) => <BotaoAba {...p} />,
          tabBarBackground: () => (
            <View
              pointerEvents="none"
              style={{
                position: 'absolute', left: 14, right: 14, top: 6, bottom: insets.bottom + 6, borderRadius: 30, backgroundColor: '#1B1926',
                borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', borderTopColor: 'rgba(255,255,255,0.20)',
                shadowColor: '#000', shadowOpacity: 0.55, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 14,
              }}
            />
          ),
        } : null),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('tab.inicio'),
          tabBarIcon: ({ color }) => <Feather name="home" size={21} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="events"
        options={{
          title: t('tab.eventos'),
          tabBarIcon: ({ color }) => <Feather name="calendar" size={21} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: t('tab.mapa'),
          tabBarIcon: ({ color }) => <Feather name="map" size={21} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="tourism"
        options={{
          title: t('tab.trip'),
          tabBarIcon: ({ color }) => <Feather name="briefcase" size={21} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('tab.conta'),
          tabBarIcon: ({ color }) => <Feather name="user" size={21} color={color as string} />,
        }}
      />

      {/* Rota auxiliar fora da barra inferior */}
      <Tabs.Screen name="categories" options={{ href: null }} />
    </Tabs>
  );
}
