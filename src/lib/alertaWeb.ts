// Alert que também funciona na versão web (link de demonstração).
// No celular é o Alert normal do React Native. No navegador, o Alert do RN não faz nada:
// aqui vira alert/confirm/prompt do próprio navegador, com os mesmos botões.
import { Alert as AlertRN, Platform } from 'react-native';

type Botao = { text?: string; onPress?: () => void; style?: 'default' | 'cancel' | 'destructive' };

function alertWeb(titulo: string, mensagem?: string, botoes?: Botao[]) {
  const corpo = [titulo, mensagem].filter(Boolean).join('\n\n');
  const acoes = (botoes ?? []).filter((b) => b.style !== 'cancel');
  if (acoes.length === 0) { window.alert(corpo); botoes?.[0]?.onPress?.(); return; }
  if (acoes.length === 1) { if (window.confirm(`${corpo}\n\n${acoes[0].text ?? 'OK'}?`)) acoes[0].onPress?.(); return; }
  const lista = acoes.map((b, i) => `${i + 1}. ${b.text}`).join('\n');
  const r = window.prompt(`${corpo}\n\n${lista}\n\nDigite o número:`);
  const i = r ? parseInt(r, 10) - 1 : -1;
  if (i >= 0 && i < acoes.length) acoes[i].onPress?.();
}

export const Alert = {
  alert: (titulo: string, mensagem?: string, botoes?: Botao[]) =>
    Platform.OS === 'web' ? alertWeb(titulo, mensagem, botoes) : AlertRN.alert(titulo, mensagem, botoes as any),
};

// Liga o Alert do navegador para o app inteiro (login, esqueci a senha, cadastro, modo parceiro…):
// no web, o Alert.alert do React Native não mostra nada. Chamado uma vez em src/app/_layout.tsx.
export function ligarAlertaNoNavegador() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try { (AlertRN as any).alert = alertWeb; } catch { /* ok */ }
}
