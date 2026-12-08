// Login da casa (dez/2026): a casa entra no app pelo WhatsApp do responsável + senha provisória.
// A senha só existe no momento em que o portal gera (aprovar ou "Gerar login de novo"), por isso
// o Modo equipe manda na hora, direto no WhatsApp da casa.
import { Linking, Share } from 'react-native';

export type Login = { nome: string; telefone: string; senha: string; tipo: 'casa' | 'festa' };

export function mensagemLogin(l: Login): string {
  const quem = l.tipo === 'casa' ? `A ${l.nome} foi aprovada` : `Sua festa "${l.nome}" foi aprovada`;
  return `Oi! ${quem} no Dicas LGBT+ 🌈\n\nComo entrar no Modo Parceiro:\n1. Baixe o app Dicas LGBT+ (App Store ou Google Play) ou abra dicaslgbt.com.br\n2. Vá em Conta › Entrar\n3. No campo do e-mail, digite este WhatsApp: ${l.telefone}\n4. Senha provisória: ${l.senha}\n\nNo primeiro acesso, o app pede para você criar uma senha nova. Qualquer dúvida, é só responder aqui.`;
}

const so = (t: string) => t.replace(/\D/g, '');
export function whatsDe(telefone: string): string | null {
  const d = so(telefone);
  if (d.length === 10 || d.length === 11) return `55${d}`;
  return d.length >= 12 ? d : null;
}

// Abre o WhatsApp da casa com a mensagem; sem número válido, usa o compartilhar.
export async function mandarLogin(l: Login): Promise<void> {
  const msg = mensagemLogin(l);
  const w = whatsDe(l.telefone);
  if (w) {
    try { await Linking.openURL(`https://wa.me/${w}?text=${encodeURIComponent(msg)}`); return; } catch { /* cai no compartilhar */ }
  }
  await Share.share({ message: msg });
}
