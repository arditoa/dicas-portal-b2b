// 16/12/2026 — "Eventos Recomendados" da Home e carrossel "Em destaque" da aba Eventos usam a MESMA regra de quem paga (23/11).
// Ordem da Home: 1) destaques pagos, na ordem da regra; 2) escolhidos pela equipe no Portal ADM ("Primeira da lista na aba
// Eventos", valor evento_destaque); 3) próximos por data, até completar a fileira.
import { estaFixadoEm } from './destaque';
import { ESTILO_ALIAS, GRUPOS_EVENTO, LEGADO_EVENTO, rotuloTag, slugTag, TIPOS_EVENTO_CADASTRO } from './taxonomia';

// No máximo 4 eventos do plano de bares e outras categorias por vez: quem paga em Festas fica protegido.
export const MAX_OUTRAS_CATEGORIAS = 4;

export type EventoBase = {
  id: string;
  data_inicio: string;
  data_fim: string | null;
  local_id: string | null;
  foto_capa_url?: string | null;
  plano_destaque: 'basico' | 'destaque' | 'vip';
  destaque_secao_fixada: string | null;
  destaque_secoes: string[] | null;
  destaque_ate: string | null;
  destaque_inicio?: string | null;
  locais: { categoria?: string | null; plano_comercial?: string | null; plano_comercial_status?: string | null } | null;
};

const inicio = (ev: EventoBase) => new Date(ev.data_inicio).getTime();
const porData = (a: EventoBase, b: EventoBase) => inicio(a) - inicio(b);

/** Destaques pagos no ar: plano de Festas → Intermediário → avulsas → plano de outras categorias (máx. 4). Total: 24. */
export function festasEmDestaque<T extends EventoBase>(events: T[], idsFundador: Set<string>): T[] {
  const agora = Date.now();
  const fimDe = (ev: T) => new Date(ev.data_fim || ev.data_inicio).getTime() + 6 * 3600 * 1000;
  const marcaComPlano = (ev: T) =>
    (!!ev.local_id && idsFundador.has(ev.local_id)) ||
    ((ev.locais?.plano_comercial === 'fundador' || ev.locais?.plano_comercial === 'premium') && (ev.locais?.plano_comercial_status ?? 'ativo') === 'ativo');
  // 157 (18/11) — cada destaque tem uma janela: de destaque_inicio até o dia do evento (7, 15 ou 21 dias).
  // Sem destaque_inicio (antigos): o do plano fica até o dia; Intermediário e avulso, véspera e dia.
  const vespera = (ev: T) => { const ini = new Date(ev.data_inicio); return new Date(ini.getFullYear(), ini.getMonth(), ini.getDate() - 1).getTime(); };
  const abre = (ev: T, padrao: number) => (ev.destaque_inicio ? new Date(`${ev.destaque_inicio.slice(0, 10)}T00:00:00`).getTime() : padrao);
  const noAr = (ev: T, padrao: number) => agora >= abre(ev, padrao) && agora <= fimDe(ev);
  const rank = (ev: T) => (ev.locais?.plano_comercial === 'fundador' || (!!ev.local_id && idsFundador.has(ev.local_id)) ? 0 : 1);
  const doPlano = events
    .filter((ev) => (ev.destaque_secoes || []).includes('plano_festa') && marcaComPlano(ev) && noAr(ev, 0))
    .sort((x, y) => rank(x) - rank(y) || porData(x, y));
  const doIntermediario = events
    .filter((ev) => (ev.destaque_secoes || []).includes('plano_festa') && !marcaComPlano(ev) && ev.locais?.plano_comercial === 'intermediario' && noAr(ev, vespera(ev)))
    .sort(porData);
  const idsPlano = new Set([...doPlano, ...doIntermediario].map((ev) => ev.id));
  const avulsas = events
    .filter((ev) => !idsPlano.has(ev.id) && (ev.destaque_secoes || []).includes('patrocinado') && noAr(ev, vespera(ev)))
    .sort(porData)
    .slice(0, 24);
  const ehDeFestas = (ev: T) => !ev.locais?.categoria || ev.locais.categoria === 'eventos';
  const planoFestas = doPlano.filter(ehDeFestas);
  const planoOutras = doPlano.filter((ev) => !ehDeFestas(ev)).slice(0, MAX_OUTRAS_CATEGORIAS);
  return [...planoFestas, ...doIntermediario, ...avulsas, ...planoOutras].slice(0, 24);
}

/** Lista da fileira da Home. `esconder`: eventos que já estão em "Hoje em <cidade>" (só vale para os automáticos). */
export function montarRecomendados<T extends EventoBase>(events: T[], idsFundador: Set<string>, esconder: Set<string>, tamanho = 12): T[] {
  const agora = Date.now();
  // Sem hora de fim no cadastro, a festa conta como acabada 6h depois do começo.
  const vale = events.filter((ev) => (ev.data_fim ? new Date(ev.data_fim).getTime() : inicio(ev) + 6 * 3600 * 1000) > agora);
  const pagos = festasEmDestaque(vale, idsFundador);
  const usados = new Set(pagos.map((ev) => ev.id));
  const daEquipe = vale.filter((ev) => !usados.has(ev.id) && estaFixadoEm(ev, 'evento_destaque')).sort(porData);
  daEquipe.forEach((ev) => usados.add(ev.id));
  const proximos = vale
    .filter((ev) => !usados.has(ev.id) && !esconder.has(ev.id))
    .sort((a, b) => Number(!a.foto_capa_url) - Number(!b.foto_capa_url) || porData(a, b)); // sem cartaz vai para o fim
  // Pago nunca é cortado: se passarem de 12, a fileira cresce (até 24).
  return [...pagos, ...daEquipe, ...proximos].slice(0, Math.max(tamanho, pagos.length));
}

const DIAS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
const diaMes = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;

/** "HOJE · 22h", "AMANHÃ · 20h30", "SEX 18/12 · 22h"; em andamento há dias: "ATÉ 20/12". */
export function quandoCurto(ev: { data_inicio: string; data_fim: string | null }): string {
  const d = new Date(ev.data_inicio);
  const hoje = new Date();
  const zero = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dias = Math.round((zero(d) - zero(hoje)) / 86400000);
  const hora = `${d.getHours()}h${d.getMinutes() ? String(d.getMinutes()).padStart(2, '0') : ''}`;
  if (dias < 0) {
    const fim = ev.data_fim ? new Date(ev.data_fim) : null;
    return fim && zero(fim) > zero(hoje) ? `ATÉ ${diaMes(fim)}` : 'AGORA';
  }
  if (dias === 0) return `HOJE · ${hora}`;
  if (dias === 1) return `AMANHÃ · ${hora}`;
  return `${DIAS[d.getDay()]} ${diaMes(d)} · ${hora}`;
}

// ── O que ajuda a decidir se vai (só o que a casa informou; nada é deduzido) ──
type ComTags = { tags?: string[] | null; estilos_musicais?: string[] | null; publico_tags?: string[] | null };
const tem = (ev: ComTags, slug: string) =>
  [slug, ...(ESTILO_ALIAS[slug] || [])].some((x) => !!ev.tags?.includes(x)) ||
  (LEGADO_EVENTO[slug] || []).some((x) => !!ev.estilos_musicais?.includes(x) || !!ev.publico_tags?.includes(x));

/** "Público gay", "Público lésbico", "Gays e lésbicas", "Todos os públicos" — ou null se a casa não informou. */
export function publicoCurto(ev: ComTags): string | null {
  const gay = tem(ev, 'predominancia_gay');
  const lesbica = tem(ev, 'predominancia_lesbica');
  if (tem(ev, 'gays_e_lesbicas') || (gay && lesbica)) return 'Gays e lésbicas';
  if (gay) return 'Público gay';
  if (lesbica) return 'Público lésbico';
  if (tem(ev, 'para_todes')) return 'Todos os públicos';
  return null;
}

/** Teatro, show, drag show… ou, em festa, o estilo musical. */
export function estiloCurto(ev: ComTags): string | null {
  const tipo = TIPOS_EVENTO_CADASTRO.find((x) => x.slug !== 'festa' && !!ev.tags?.includes(x.slug));
  const musica = (GRUPOS_EVENTO.find((g) => g.id === 'musica')?.tags || []).map(slugTag).find((x) => tem(ev, x));
  if (tipo && !tipo.musica) return rotuloTag(tipo.slug);
  return musica ? rotuloTag(musica) : tipo ? rotuloTag(tipo.slug) : null;
}

/** "Grátis", "R$ 40", "Desde R$ 50" (lote mais barato no app), com "Open bar" e "Lista VIP" quando houver. */
export function entradaCurta(ev: ComTags & { entrada_centavos?: number | null }, loteMin: number | undefined, listaVip: boolean): string | null {
  const reais = (c: number) => `R$ ${(c / 100).toFixed(c % 100 ? 2 : 0).replace('.', ',')}`;
  const preco = loteMin !== undefined ? `Desde ${reais(loteMin)}` : ev.entrada_centavos === 0 ? 'Grátis' : ev.entrada_centavos ? reais(ev.entrada_centavos) : null;
  return [preco, listaVip ? 'Lista VIP' : null, tem(ev, 'open_bar') ? 'Open bar' : null].filter(Boolean).slice(0, 2).join(' · ') || null;
}
