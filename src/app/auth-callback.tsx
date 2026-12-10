// 10/12/2026 — volta do login com Apple/Google/Facebook (dicaslgbt://auth-callback).
// Quem troca o código pela sessão é lib/loginSocial.ts; esta rota só evita a tela "não encontrada"
// se o sistema abrir o app pelo link, e leva a pessoa para a Conta.
import { Redirect } from 'expo-router';

export default function AuthCallback() {
  return <Redirect href={'/(tabs)/profile' as any} />;
}
