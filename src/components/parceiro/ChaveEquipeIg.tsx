// 12/12/2026 — Chave "Deixar o Dicas subir meus eventos se eu esquecer" (ig_contas.equipe_pode_subir, migração 188).
// Ligada por padrão. Com ela ligada, a equipe Dicas pode subir no app, pela casa, os posts do Instagram que parecem
// festa e que a casa não subiu. A casa recebe um aviso no Início e pode editar ou apagar. Desliga quando quiser.
import { useEffect, useState } from 'react';
import { Alert, Switch } from 'react-native';
import { mudarChaveEquipeIg, StatusIg } from '../../lib/parceiro/instagram';

export const TEXTO_CHAVE_EQUIPE = 'Deixar o Dicas subir meus eventos se eu esquecer';
export const EXPLICA_CHAVE_EQUIPE = 'Se um post do seu Instagram tiver cara de festa e você não subir, a equipe Dicas sobe por você. Você recebe um aviso aqui e pode editar ou apagar.';

export function useChaveEquipeIg(localId: string | undefined | null, st: StatusIg | null | undefined, ler?: () => Promise<void> | void) {
  const [valor, setValor] = useState(st?.equipe_pode_subir !== false);
  useEffect(() => { setValor(st?.equipe_pode_subir !== false); }, [st?.equipe_pode_subir]);
  const mudar = async (v: boolean) => {
    if (!localId) return;
    setValor(v);
    try { await mudarChaveEquipeIg(localId, v); await ler?.(); }
    catch (e: any) { setValor(!v); Alert.alert('Instagram', e?.message?.includes('ig_equipe_chave') ? 'Esta opção ainda não está ligada.' : e?.message || 'Não deu agora.'); }
  };
  return { valor, mudar };
}

export function InterruptorEquipeIg({ valor, mudar, corLigado = '#34C759' }: { valor: boolean; mudar: (v: boolean) => void; corLigado?: string }) {
  return (
    <Switch
      value={valor}
      onValueChange={mudar}
      trackColor={{ false: '#E9E9EA', true: corLigado }}
      thumbColor="#FFFFFF"
      ios_backgroundColor="#E9E9EA"
      accessibilityLabel={TEXTO_CHAVE_EQUIPE}
    />
  );
}
