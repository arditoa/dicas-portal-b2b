// dez/2026 (B5) — "Benefícios em 1 toque": os 4 consentimentos que a tela /beneficios liga numa ação explícita.
//   marcas       → push_preferencias.marcas (ofertas de marcas parceiras: brindes e Prove grátis, migração 117)
//   cupons       → push_preferencias.cupons (avisos de cupons das casas)
//   aniversario  → profiles.aniversario_para_casas (casas veem só dia e mês, migração 100)
//   recomendacoes→ profiles.recomendacoes_personalizadas ("Dicas do seu jeito", migração 167)
// NADA vem ligado antes do toque (LGPD). Cada mudança grava data/hora, o valor e a versão do texto
// em consentimentos_registro (167). Orientação sexual e identidade de gênero NÃO entram aqui.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ativarPushNesteAparelho, lerPreferencias, salvarPreferencias } from './push';
import { supabase } from './supabase';

// Mude a versão sempre que o texto da tela /beneficios ou dos interruptores mudar.
// v2 (03/12/2026): botão virou "Ligar todos · Inclui as notificações" (antes "Quero os benefícios").
export const VERSAO_TEXTO_BENEFICIOS = 'beneficios-v2-2026-12-03';

export type TipoBeneficio = 'marcas' | 'cupons' | 'aniversario' | 'recomendacoes';
export type EstadoBeneficios = Record<TipoBeneficio, boolean>;
export const BENEFICIOS_VAZIO: EstadoBeneficios = { marcas: false, cupons: false, aniversario: false, recomendacoes: false };

export const ITENS_BENEFICIOS: { tipo: TipoBeneficio; titulo: string; texto: string }[] = [
  { tipo: 'marcas', titulo: 'Brindes e Prove grátis', texto: 'Das marcas parceiras, nas casas que você frequenta. Quem envia é o Dicas: seus dados não vão para as marcas.' },
  { tipo: 'cupons', titulo: 'Cupons das casas', texto: 'Descontos e Lista VIP nos lugares do seu gosto.' },
  { tipo: 'aniversario', titulo: 'Mimo no seu aniversário', texto: 'As casas onde você fez check-in veem só o dia e o mês.' },
  { tipo: 'recomendacoes', titulo: 'Dicas do seu jeito', texto: 'Festas e lugares parecidos com o que você curte, usando seus gostos dentro do app.' },
];

const TIPO_REGISTRO: Record<TipoBeneficio, string> = { marcas: 'marcas', cupons: 'cupons', aniversario: 'aniversario_casas', recomendacoes: 'recomendacoes' };

export async function lerBeneficios(userId: string): Promise<EstadoBeneficios> {
  const prefs = await lerPreferencias(userId);
  let { data, error } = await supabase.from('profiles').select('aniversario_para_casas, recomendacoes_personalizadas').eq('id', userId).maybeSingle();
  // Sem a migração 167: lê só o aniversário.
  if (error) ({ data } = await supabase.from('profiles').select('aniversario_para_casas').eq('id', userId).maybeSingle());
  const p = (data as { aniversario_para_casas?: boolean; recomendacoes_personalizadas?: boolean } | null) || {};
  return { marcas: !!prefs.marcas, cupons: !!prefs.cupons, aniversario: !!p.aniversario_para_casas, recomendacoes: !!p.recomendacoes_personalizadas };
}

export const contarLigados = (e: EstadoBeneficios) => (Object.values(e) as boolean[]).filter(Boolean).length;

async function registrar(linhas: { tipo: string; valor: boolean }[], origem: 'beneficios' | 'conta') {
  // Sem a migração 167 a tabela não existe: o consentimento vale igual (as colunas de origem guardam a data), só não há registro.
  await supabase.from('consentimentos_registro').insert(linhas.map((l) => ({ ...l, versao_texto: VERSAO_TEXTO_BENEFICIOS, origem }))).then(() => {}, () => {});
}

async function gravar(userId: string, novo: Partial<EstadoBeneficios>): Promise<boolean> {
  let ok = true;
  if (novo.marcas !== undefined || novo.cupons !== undefined) {
    const prefs = await lerPreferencias(userId);
    ok = (await salvarPreferencias(userId, {
      ...prefs,
      ...(novo.marcas !== undefined ? { marcas: novo.marcas } : {}),
      ...(novo.cupons !== undefined ? { cupons: novo.cupons } : {}),
    })) && ok;
  }
  const perfil: Record<string, boolean> = {};
  if (novo.aniversario !== undefined) perfil.aniversario_para_casas = novo.aniversario;
  if (novo.recomendacoes !== undefined) perfil.recomendacoes_personalizadas = novo.recomendacoes;
  if (Object.keys(perfil).length) {
    let { error } = await supabase.from('profiles').update(perfil).eq('id', userId);
    if (error && 'recomendacoes_personalizadas' in perfil && /recomendacoes/.test(error.message || '')) {
      delete perfil.recomendacoes_personalizadas; // sem a 167
      ({ error } = Object.keys(perfil).length ? await supabase.from('profiles').update(perfil).eq('id', userId) : { error: null });
    }
    if (error) ok = false;
  }
  return ok;
}

/** "Quero os benefícios": liga os 4 numa ação explícita e registra o aceite (com a versão do texto). */
export async function ligarTodosBeneficios(userId: string): Promise<boolean> {
  // Pede a permissão de notificação agora (a pessoa acabou de tocar no botão). Se negar, os avisos ficam
  // guardados como escolha e os benefícios continuam aparecendo dentro do app.
  await ativarPushNesteAparelho().catch(() => 'indisponivel');
  const ok = await gravar(userId, { marcas: true, cupons: true, aniversario: true, recomendacoes: true });
  await registrar([{ tipo: 'beneficios_um_toque', valor: true }, ...(Object.keys(TIPO_REGISTRO) as TipoBeneficio[]).map((t) => ({ tipo: TIPO_REGISTRO[t], valor: true }))], 'beneficios');
  return ok;
}

/** Interruptor um por um (Conta › Meus dados compartilhados). */
export async function definirBeneficio(userId: string, tipo: TipoBeneficio, valor: boolean): Promise<boolean> {
  if (valor && (tipo === 'marcas' || tipo === 'cupons')) await ativarPushNesteAparelho().catch(() => 'indisponivel');
  const ok = await gravar(userId, { [tipo]: valor });
  if (ok) await registrar([{ tipo: TIPO_REGISTRO[tipo], valor }], 'conta');
  return ok;
}

// A tela /beneficios abre UMA vez depois do cadastro (por conta, neste aparelho).
const chaveVisto = (userId: string) => `dicas_beneficios_visto_${userId}`;
export async function beneficiosJaVistos(userId: string): Promise<boolean> {
  try { return (await AsyncStorage.getItem(chaveVisto(userId))) === '1'; } catch { return true; }
}
export async function marcarBeneficiosVistos(userId: string) {
  try { await AsyncStorage.setItem(chaveVisto(userId), '1'); } catch {}
}
