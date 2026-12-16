// Rodada 145 — as 5 abas do Modo parceiro (rodapé). As demais telas (agenda, festas, cupons, banner, porta…)
// ficam no Stack de src/app/parceiro/_layout.tsx, por cima das abas: assim abrir uma tela nunca volta para o Início.
// Ordem: Início · Divulgar · Fidelizar · Aprovações (com o número do que espera resposta) · Meu espaço.
// Abas sem nada para o local/permissão somem (ex.: Fidelizar para marcas de Festas e para o porteiro sem check-ins).
// 01/12 — redesenho estilo Apple: barra flutuante em cápsula (components/parceiro/BarraAbas.tsx). Ela fica por
// cima do conteúdo; as telas reservam o espaço no fim da rolagem com useEspacoDaBarra().
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BarraAbasParceiro } from '../../../components/parceiro/BarraAbas';
import { BARRA, EspacoDaBarra } from '../../../components/parceiro/tema';
import { itensDaAba } from '../../../lib/parceiroMenu';
import { useModoParceiro } from '../../../lib/modoParceiro';
import { usePendencias } from '../../../lib/pendencias';

export default function AbasDoParceiro() {
  const { carregando, ehParceiro, localAtivo, pode } = useModoParceiro();
  const insets = useSafeAreaInsets();
  const pend = usePendencias(ehParceiro && !carregando ? localAtivo : null, pode);
  if (!localAtivo) return null;

  const tem = (aba: 'operacao' | 'divulgar' | 'fidelizar' | 'espaco') => itensDaAba(aba, localAtivo, pode).length > 0;

  return (
    <EspacoDaBarra.Provider value={BARRA.altura + BARRA.fundo + insets.bottom}>
      <Tabs
        tabBar={(props) => <BarraAbasParceiro {...props} />}
        screenOptions={{
          headerShown: false,
          // Conteúdo das telas ainda é o escuro antigo; muda tela a tela nas próximas rodadas.
          sceneStyle: { backgroundColor: '#0B0B0E' },
        }}
      >
        <Tabs.Screen
          name="index"
          // Etapa 6 — aparelho da porta (código + senha) não tem Início: fica em Aprovações (GuardaDoAcesso leva para lá).
          options={{ title: 'Início', href: localAtivo.papel === 'porta_pin' ? null : undefined }}
        />
        {/* 14/12/2026 — nomes que a equipe do bar fala: Agenda (era Divulgar), Porta (era Aprovações), Clientes (era Fidelizar).
            As rotas continuam as mesmas (divulgar, aprovacoes, fidelizar), então links e avisos antigos seguem funcionando. */}
        <Tabs.Screen name="divulgar" options={{ title: 'Agenda', href: tem('divulgar') ? undefined : null }} />
        <Tabs.Screen
          name="aprovacoes"
          options={{
            title: 'Porta',
            href: tem('operacao') ? undefined : null,
            tabBarBadge: pend.total > 0 ? (pend.total > 99 ? '99+' : pend.total) : undefined,
          }}
        />
        <Tabs.Screen name="fidelizar" options={{ title: 'Clientes', href: tem('fidelizar') ? undefined : null }} />
        <Tabs.Screen name="espaco" options={{ title: 'Meu espaço' }} />
      </Tabs>
    </EspacoDaBarra.Provider>
  );
}
