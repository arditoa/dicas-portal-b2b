// 09/12/2026 — Cartão "Brasil 2027 · futebol feminino" na Home e na Trip, agora ilustrado e animado como o do Carnaval:
//  • mesma arte do topo do módulo (bola, torcida, bandeirinhas) e os jogos do Brasil passando no letreiro amarelo.
//  • Por enquanto aparece SÓ para a equipe (useContaAdmin): é a prévia do módulo da proposta Embratur. Selo "PRÉVIA · SÓ EQUIPE".
//  • Toque abre o módulo (/adm/brasil2027). No lançamento (abril/2027) troca a rota e tira a trava da equipe.
//  • Nome sem marcas da FIFA ("Copa do Mundo"): sempre "Brasil 2027 · futebol feminino".
import { useRouter } from 'expo-router';

import { useContaAdmin } from '../lib/admin';
import { useAuth } from '../lib/authContext';
import { diasAte, letreiroJogos, T, tx, txv } from '../lib/brasil2027';
import type { Idioma } from '../lib/i18n';
import { useI18n } from '../lib/i18n';
import BannerIlustrado2027 from './BannerIlustrado2027';

const ABERTURA = '2027-06-24';
const SELO: Record<Idioma, string> = { pt: 'PRÉVIA · SÓ EQUIPE', en: 'PREVIEW · TEAM ONLY', es: 'VISTA PREVIA · SOLO EQUIPO' };

export default function CartaoBrasil2027() {
  const router = useRouter();
  const { user } = useAuth();
  const ehEquipe = useContaAdmin(user?.id);
  const { idioma: idiomaApp } = useI18n();
  if (!ehEquipe) return null;

  const idioma: Idioma = (['pt', 'en', 'es'] as const).includes(idiomaApp as Idioma) ? (idiomaApp as Idioma) : 'pt';
  const dias = diasAte(ABERTURA);
  return (
    <BannerIlustrado2027
      tema="torcida"
      tag={tx(T.bnTorcidaTag, idioma)}
      titulo={tx(T.bnTorcidaTit, idioma)}
      sub={dias > 0 ? txv(T.bnTorcidaSub, idioma, { n: dias }) : undefined}
      selo={SELO[idioma]}
      letreiro={letreiroJogos(idioma)}
      onPress={() => router.push('/adm/brasil2027' as any)}
    />
  );
}
