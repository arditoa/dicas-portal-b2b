// 16/12/2026 — Portal ADM › "Nova festa": (1) separa as NOITES de um texto que lista várias datas ("16/01 – Bloco X", "22/01 – Bloco Y")
// e (2) lê a legenda que a casa mandou (WhatsApp) e devolve a festa para a equipe conferir. Nada é publicado daqui.
import { agendaDaSemana } from './igSemana';
import { sugestoesDaLegenda } from './instagram';

export type Noite = { data: string; titulo: string; descricao: string };
export type LegendaLida = { titulo: string; descricao: string; data: string | null; hora: string | null; link: string; noites: Noite[]; avisos: string[] };

const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\u200D\uFE0F\u20E3]/gu;
const limpa = (s: string) => s.replace(EMOJI, '').replace(/\s+/g, ' ').trim();
const pad = (n: number) => String(n).padStart(2, '0');
const hojeSP = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

/** Soma dias a uma data AAAA-MM-DD. */
export function somaDias(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Dia + mês viram AAAA-MM-DD: a primeira vez que a data acontece a partir de `desde`. null se a data não existe. */
function dataApartirDe(dia: number, mes: number, desde: string): string | null {
  const ano = Number(desde.slice(0, 4));
  for (const a of [ano, ano + 1]) {
    const d = new Date(Date.UTC(a, mes - 1, dia));
    if (d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) continue;
    const iso = `${a}-${pad(mes)}-${pad(dia)}`;
    if (iso >= desde) return iso;
  }
  return null;
}

/** Linhas que COMEÇAM com dd/mm seguido de um traço/dois-pontos e um nome. Só vale se houver 2 noites ou mais no período. */
export function noitesDoTexto(texto: string, desde: string, ate: string): Noite[] {
  const linhas = texto.replace(/[\u2028\u2029\r]/g, '\n').split('\n');
  const re = /^[^\p{L}\p{N}]*(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?\s*(?:\([^)]*\))?\s*[–—\-:•|]\s*(.+)$/u;
  const achadas: (Noite & { i: number })[] = [];
  linhas.forEach((l, i) => {
    const m = l.match(re);
    if (!m) return;
    const data = dataApartirDe(Number(m[1]), Number(m[2]), desde);
    const titulo = limpa(m[3]);
    if (!data || data > ate || !/\p{L}{3}/u.test(titulo)) return;
    if (achadas.some((x) => x.data === data)) return;
    achadas.push({ data, titulo, descricao: '', i });
  });
  if (achadas.length < 2) return [];
  return achadas.map((n, k) => {
    const fim = k + 1 < achadas.length ? achadas[k + 1].i : linhas.length;
    const bloco = [n.titulo];
    for (let j = n.i + 1; j < fim && linhas[j].trim(); j++) bloco.push(linhas[j].trim()); // para na 1ª linha em branco
    return { data: n.data, titulo: n.titulo, descricao: bloco.join('\n').slice(0, 1200) };
  }).sort((a, b) => a.data.localeCompare(b.data));
}

const GENERICO = /^(open ?bar|open ?food|lista|vip|link|bio|ingressos?|hoje|amanh[ãa]|dj'?s?|line ?-?up|aten[cç][ãa]o|garanta|entrada|promo|sorteio|s[aá]bado|domingo|segunda|ter[cç]a|quarta|quinta|sexta|feira|na|no|e|gr[aá]tis|novidade|pista|lote|[uú]ltimos?|novo|arrasta)$/i;

/** Nome da festa: um trecho em CAIXA ALTA com 2 palavras ou mais, ou entre aspas. null quando não há nada claro. */
export function nomeNaLegenda(texto: string): string | null {
  const linhas = texto.split('\n').map(limpa).filter(Boolean);
  const opcoes: { nome: string; nota: number }[] = [];
  linhas.forEach((l, i) => {
    const comData = /\d{1,2}\/\d{1,2}|\bdia \d{1,2}\b/i.test(l) ? 2 : 0;
    for (const m of l.matchAll(/["“”]([^"“”]{4,60})["“”]/g)) opcoes.push({ nome: m[1].trim(), nota: 2 + comData });
    for (const m of l.matchAll(/(?<![\p{L}\p{N}])\p{Lu}[\p{Lu}\p{N}&'’]+(?:\s*[–—-]\s*|\s+)(?:[\p{Lu}\p{N}&'’]+(?:(?:\s*[–—-]\s*|\s+)(?=[\p{Lu}\p{N}&'’]+(?![\p{Ll}])))?)+(?![\p{Ll}])/gu)) {
      const nome = m[0].trim();
      const palavras = nome.split(/[\s–—-]+/).filter(Boolean);
      const uteis = palavras.filter((p) => !GENERICO.test(p) && /\p{L}{2}/u.test(p));
      if (palavras.length < 2 || uteis.length < 2 || nome.length > 70) continue;
      opcoes.push({ nome, nota: 2 + comData + (i === 0 ? 0.5 : 0) });
    }
  });
  opcoes.sort((a, b) => b.nota - a.nota);
  return opcoes[0]?.nome || null;
}

const MESES = ['janeiro', 'fevereiro', 'mar[cç]o', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export function lerLegenda(bruto: string): LegendaLida {
  const texto = bruto.trim();
  const hoje = hojeSP();
  const avisos: string[] = [];
  const sg = sugestoesDaLegenda(texto); // sem "hoje/amanhã": a legenda colada pode ser antiga

  let data = sg.data;
  if (!data) {
    const m = texto.match(new RegExp(`\\b(\\d{1,2})\\s+de\\s+(${MESES.join('|')})\\b`, 'i'));
    if (m) data = dataApartirDe(Number(m[1]), MESES.findIndex((x) => new RegExp(`^${x}$`, 'i').test(m[2])) + 1, hoje);
  }
  // "até as 23h" é fim de promoção, não início.
  const semAte = texto.replace(/at[eé]\s+(?:[àa]s\s+)?\d{1,2}\s*(?:h|:)\s*\d{0,2}/gi, ' ')
    .replace(/(\d{1,2}(?:h|:)\d{0,2}h?)\s*(?:[àa]s|[àa]|-|–|—)\s*\d{1,2}(?:h|:)\d{0,2}/gi, '$1'); // "11h às 20h": vale o começo
  const h = semAte.match(/(?:a partir d[ae]s?|[àa]s|das|abertura:?|hor[aá]rio:?)\s*(\d{1,2})\s*(?:h|:)\s*(\d{2})?/i) || semAte.match(/\b(\d{1,2})(?:h|:)(\d{2})?\b/i);
  const hora = h && Number(h[1]) <= 23 ? `${pad(Number(h[1]))}:${h[2] && Number(h[2]) < 60 ? h[2] : '00'}` : null;

  const claro = nomeNaLegenda(texto);
  const link = texto.match(/https?:\/\/\S+/)?.[0]?.replace(/[).,;!]+$/, '') || '';
  const noites = noitesDoTexto(texto, hoje, somaDias(hoje, 180));

  if (!claro && !noites.length) avisos.push('Não achei o nome da festa com certeza: confira no flyer.');
  if (!data && !noites.length) avisos.push(/\b(hoje|amanh[ãa])\b/i.test(texto) ? 'A legenda diz "hoje" ou "amanhã": preencha a data certa.' : 'Não achei a data: preencha.');
  if (data && data < hoje && !noites.length) avisos.push('A data da legenda já passou: confira.');
  if (!hora) avisos.push('Não achei a hora: preencha.');
  if (agendaDaSemana(texto, new Date(), hoje)) avisos.push('Parece a programação da semana do bar, não uma festa. Se for, use a Agenda da semana.');
  if (/\b(cancelad[oa]|adiad[oa])\b/i.test(texto)) avisos.push('A legenda fala em cancelada ou adiada: confirme com a casa.');
  return { titulo: (claro || sg.titulo || '').slice(0, 90), descricao: texto.slice(0, 1200), data, hora, link, noites, avisos };
}
