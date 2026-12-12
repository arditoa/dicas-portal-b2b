// 12/12/2026 — um jeito só de abrir o WhatsApp no app todo.
// Usa o link universal https://api.whatsapp.com/send (abre o app se estiver instalado, senão o WhatsApp Web;
// diferente do wa.me, mantém os emojis do texto — ver src/lib/seguranca.ts).
// Nada de whatsapp:// nem canOpenURL: no iPhone o esquema precisa estar declarado
// e, quando não está, o botão falhava com "Não foi possível abrir o WhatsApp".
// Se mesmo assim falhar, mostra o número para a pessoa chamar por conta própria.
import { Alert, Linking } from 'react-native';

/** Deixa só os dígitos e põe o 55 quando vier só com DDD (10 ou 11 dígitos). */
export function numeroWhatsApp(tel?: string | null): string {
  let d = (tel || '').replace(/\D/g, '');
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  return d;
}

/** (11) 94294-2028 a partir de 5511942942028. */
export function formatarWhatsApp(numero: string): string {
  const d = numero.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return numero;
}

/** Link universal do WhatsApp. Sem número abre a escolha de conversa (só com o texto). */
export function linkWhatsApp(numero?: string | null, texto?: string): string {
  const n = numeroWhatsApp(numero);
  const partes = [n ? `phone=${n}` : '', texto ? `text=${encodeURIComponent(texto)}` : ''].filter(Boolean);
  return `https://api.whatsapp.com/send${partes.length ? `?${partes.join('&')}` : ''}`;
}

/**
 * Abre a conversa. `avisoFalha` (opcional) é o texto do aviso quando não abre;
 * por padrão mostra o número para a pessoa chamar direto.
 */
export async function abrirWhatsApp(numero?: string | null, texto?: string, avisoFalha?: { titulo: string; mensagem: string }): Promise<boolean> {
  try {
    await Linking.openURL(linkWhatsApp(numero, texto));
    return true;
  } catch {
    const n = numeroWhatsApp(numero);
    Alert.alert(
      avisoFalha?.titulo ?? 'WhatsApp',
      avisoFalha?.mensagem ?? (n ? `Chame no WhatsApp: ${formatarWhatsApp(n)}` : 'Não foi possível abrir o WhatsApp agora.'),
    );
    return false;
  }
}
