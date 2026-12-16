// Barra de abas flutuante do Modo parceiro (cápsula estilo iOS).
//   BarraAbasVisual  → só o desenho (dá para mostrar a barra parada, fora das abas)
//   BarraAbasParceiro → liga o desenho ao <Tabs> do expo-router (prop tabBar em parceiro/(abas)/_layout.tsx)
import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from 'expo-router/tabs';
import React, { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { BARRA, TIPO, useTemaParceiro } from './tema';

type NomeIcone = React.ComponentProps<typeof Ionicons>['name'];

/** Ícone de cada aba (parado / ativa), pelo nome do arquivo da rota. */
export const ICONES_ABAS: Record<string, [NomeIcone, NomeIcone]> = {
  index: ['home-outline', 'home'],
  divulgar: ['calendar-outline', 'calendar'], // 14/12: aba Agenda
  fidelizar: ['people-outline', 'people'], // 14/12: aba Clientes
  aprovacoes: ['qr-code-outline', 'qr-code'], // 14/12: aba Porta
  espaco: ['storefront-outline', 'storefront'],
};

export type AbaVisual = { chave: string; titulo: string; badge?: string | number };

type VisualProps = {
  abas: AbaVisual[];
  ativa: string;
  aoTocar: (chave: string) => void;
  aoSegurar?: (chave: string) => void;
  /** Área segura de baixo. */
  baixo: number;
  /** false = desenhada no lugar (tela de teste), em vez de flutuar no pé da tela. */
  flutuante?: boolean;
};

export function BarraAbasVisual({ abas, ativa, aoTocar, aoSegurar, baixo, flutuante = true }: VisualProps) {
  const c = useTemaParceiro();
  return (
    <View
      accessibilityRole="tablist"
      style={[
        st.capsula,
        flutuante ? { position: 'absolute', left: BARRA.lateral, right: BARRA.lateral, bottom: BARRA.fundo + baixo } : null,
        {
          backgroundColor: c.barra,
          borderColor: c.barraBorda,
          boxShadow: `0px 8px 28px ${c.barraSombra}`,
        },
      ]}
    >
      {abas.map((a, i) => {
        const focada = a.chave === ativa;
        const [parado, cheio] = ICONES_ABAS[a.chave] ?? ['ellipse-outline', 'ellipse'];
        const cor = focada ? c.rosa : c.barraIcone;
        const temBadge = a.badge !== undefined && a.badge !== null && a.badge !== '';
        return (
          <Pressable
            key={a.chave}
            onPress={() => aoTocar(a.chave)}
            onLongPress={aoSegurar ? () => aoSegurar(a.chave) : undefined}
            accessibilityRole="tab"
            accessibilityState={{ selected: focada }}
            accessibilityLabel={`${a.titulo}${temBadge ? `, ${a.badge} esperando` : ''}, aba ${i + 1} de ${abas.length}`}
            style={({ pressed }) => [st.aba, focada && { backgroundColor: c.barraAtiva }, pressed && !focada && { opacity: 0.6 }]}
          >
            <View>
              <Ionicons name={focada ? cheio : parado} size={22} color={cor} />
              {temBadge && (
                <View style={[st.badge, { backgroundColor: c.rosa, borderColor: c.escuro ? '#1C1C1E' : '#FFFFFF' }]}>
                  <Text style={st.badgeTxt} numberOfLines={1}>{a.badge}</Text>
                </View>
              )}
            </View>
            <Text style={[TIPO.aba, { color: cor }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>{a.titulo}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Android empurra a tela para cima com o teclado: esconde a barra para não ficar por cima do campo. */
function useTecladoAberto() {
  const [aberto, setAberto] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const ev = Platform.OS === 'ios' ? ['keyboardWillShow', 'keyboardWillHide'] as const : ['keyboardDidShow', 'keyboardDidHide'] as const;
    const a = Keyboard.addListener(ev[0], () => setAberto(true));
    const b = Keyboard.addListener(ev[1], () => setAberto(false));
    return () => { a.remove(); b.remove(); };
  }, []);
  return aberto;
}

export function BarraAbasParceiro({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const teclado = useTecladoAberto();
  if (teclado) return null;

  const focada = state.routes[state.index];
  const visiveis = state.routes.filter((r) => {
    const o = descriptors[r.key]?.options as { hidden?: boolean } | undefined;
    return o && !o.hidden;
  });
  const abas: AbaVisual[] = visiveis.map((r) => {
    const o = descriptors[r.key].options;
    return {
      chave: r.name,
      titulo: typeof o.title === 'string' ? o.title : r.name,
      badge: o.tabBarBadge as string | number | undefined,
    };
  });
  const chaveDaRota = (nome: string) => visiveis.find((r) => r.name === nome)?.key;

  return (
    <BarraAbasVisual
      abas={abas}
      ativa={focada?.name ?? ''}
      baixo={insets.bottom}
      aoTocar={(nome) => {
        const key = chaveDaRota(nome);
        if (!key) return;
        const ev = emitter.emit({ type: 'tabPress', target: key, canPreventDefault: true });
        if (key !== focada?.key && !ev.defaultPrevented) navigateToTab(key);
      }}
      aoSegurar={(nome) => {
        const key = chaveDaRota(nome);
        if (key) emitter.emit({ type: 'tabLongPress', target: key });
      }}
    />
  );
}

const st = StyleSheet.create({
  capsula: {
    height: BARRA.altura, borderRadius: BARRA.canto, borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 5,
  },
  aba: {
    flex: 1, height: BARRA.altura - 10, borderRadius: (BARRA.altura - 10) / 2,
    alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 2,
  },
  badge: {
    position: 'absolute', top: -5, left: 13, minWidth: 18, height: 18, borderRadius: 9, borderWidth: 1.5,
    paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center',
  },
  badgeTxt: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
});
