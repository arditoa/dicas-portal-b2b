// 10/12/2026 — Entrar com Apple, Google ou Facebook (Supabase OAuth no navegador do sistema).
// Não usa módulo nativo novo: sobe pelo ar (eas update). A volta é dicaslgbt://auth-callback
// (no Expo Go, exp://…/--/auth-callback). As duas precisam estar em Supabase › Authentication › URL Configuration.
// Do Google/Facebook/Apple vêm só nome, e-mail e foto (migração 181 copia para o perfil).
// Data de nascimento e o resto a pessoa completa em /completar-perfil.
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from './supabase';

export type ProvedorSocial = 'apple' | 'google' | 'facebook';

WebBrowser.maybeCompleteAuthSession();

function lerParametros(url: string): Record<string, string> {
  const out: Record<string, string> = {};
  const partes = [url.split('?')[1]?.split('#')[0], url.split('#')[1]].filter(Boolean) as string[];
  for (const p of partes) {
    for (const par of p.split('&')) {
      const [k, v] = par.split('=');
      if (k) out[decodeURIComponent(k)] = decodeURIComponent((v || '').replace(/\+/g, ' '));
    }
  }
  return out;
}

/** Abre o login do provedor. Devolve true se entrou, false se a pessoa cancelou. Lança erro com texto amigável. */
export async function entrarCom(provedor: ProvedorSocial): Promise<boolean> {
  const volta = Linking.createURL('auth-callback');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: provedor,
    options: {
      redirectTo: volta,
      skipBrowserRedirect: true,
      scopes: provedor === 'facebook' ? 'email public_profile' : provedor === 'apple' ? 'name email' : undefined,
      queryParams: provedor === 'google' ? { prompt: 'select_account' } : undefined,
    },
  });
  if (error || !data?.url) throw new Error(textoErro(provedor, error?.message));

  const r = await WebBrowser.openAuthSessionAsync(data.url, volta);
  if (r.type !== 'success' || !r.url) return false;

  const p = lerParametros(r.url);
  if (p.error || p.error_description) throw new Error(textoErro(provedor, p.error_description || p.error));
  if (p.code) {
    const x = await supabase.auth.exchangeCodeForSession(p.code);
    if (x.error) throw new Error(textoErro(provedor, x.error.message));
    return true;
  }
  if (p.access_token && p.refresh_token) {
    const x = await supabase.auth.setSession({ access_token: p.access_token, refresh_token: p.refresh_token });
    if (x.error) throw new Error(textoErro(provedor, x.error.message));
    return true;
  }
  throw new Error(textoErro(provedor));
}

const NOME: Record<ProvedorSocial, string> = { apple: 'Apple', google: 'Google', facebook: 'Facebook' };
function textoErro(provedor: ProvedorSocial, msg?: string): string {
  const m = (msg || '').toLowerCase();
  if (m.includes('not enabled') || m.includes('unsupported provider')) return `O login com ${NOME[provedor]} ainda não foi ligado. Use o e-mail por enquanto.`;
  if (m.includes('email') && m.includes('exist')) return 'Este e-mail já tem conta. Entre com o e-mail e a senha.';
  return `Não deu para entrar com ${NOME[provedor]}. Tente de novo ou use o e-mail.`;
}
