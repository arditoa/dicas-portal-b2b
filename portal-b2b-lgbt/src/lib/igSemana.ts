// 12/12/2026 — "Agenda da semana" no Instagram: o bar posta uma vez (ex.: toda quarta) a programação até domingo.
// Lê a legenda em blocos por dia ("🎤 QUINTA • 26/11", "SEXTA — Pagodeira", "Quarta, 02/12: Playlist do Vezpa.") e devolve
// um dia por bloco, com data, título, horário e entrada. Só roda no servidor; a casa SEMPRE confere antes de publicar.

export type DiaDaSemana = {
  data: string;            // AAAA-MM-DD
  dia: number;             // 0 = domingo … 6 = sábado
  titulo: string;
  hora: string | null;     // HH:MM (início; "até as 20h" é fim de promoção e não conta)
  entrada: 'gratis' | 'pago' | null;
  entradaTxt: string | null; // "Grátis", "R$ 12", "Grátis até 17h30, depois R$ 15"
  texto: string;           // o bloco do dia, sem emoji, para a descrição
  passado: boolean;        // o dia já passou (vem desmarcado)
};
export type AgendaDaSemana = { dias: DiaDaSemana[]; segunda: string };

const DIAS = [
  ['domingo', 0], ['segunda', 1], ['terca', 2], ['terça', 2], ['quarta', 3], ['quinta', 4], ['sexta', 5], ['sabado', 6], ['sábado', 6],
  ['dom', 0], ['seg', 1], ['ter', 2], ['qua', 3], ['qui', 4], ['sex', 5], ['sab', 6], ['sáb', 6],
] as const;
const NOME_DIA = '(domingo|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado|dom|seg|ter|qua|qui|sex|s[aá]b)(?:-feira)?\\.?';
const EMOJI = /[\p{Extended_Pictographic}‍️⃣]/gu;
const PEQUENAS = new Set(['de', 'da', 'do', 'das', 'dos', 'na', 'no', 'nas', 'nos', 'e', 'com', 'a', 'o', 'em', 'para', 'por', 'pra']);

const numDia = (nome: string) => {
  const n = nome.toLowerCase().replace(/(-feira|\.)$/, '').normalize('NFD').replace(/[̀-ͯ]/g, '');
  return (DIAS.find(([d]) => d.normalize('NFD').replace(/[̀-ͯ]/g, '') === n)?.[1] ?? 0) as number;
};
const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const limpa = (s: string) => s.replace(EMOJI, '').replace(/\s+/g, ' ').trim();

/** CAIXA ALTA vira "Título Em Maiúsculas Só Nas Palavras Grandes"; texto normal fica como está. */
function arrumaCaixa(s: string): string {
  if (s !== s.toUpperCase() || s === s.toLowerCase()) return s;
  return s.toLowerCase().split(' ').map((w, i) => (i > 0 && PEQUENAS.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
}
function primeiraFrase(s: string, max = 60): string {
  const t = limpa(s).replace(/[.!?:]+$/, '');
  const corte = t.search(/[.!?](\s|$)/);
  let f = corte > 2 ? t.slice(0, corte) : t;
  if (f.length > max) f = f.slice(0, max).replace(/\s+\S*$/, '');
  return arrumaCaixa(f.trim());
}

export function agendaDaSemana(legenda: string | undefined, postadoEm: Date, hoje: string): AgendaDaSemana | null {
  const linhas = (legenda || '').split('\n');
  // data do post no fuso de São Paulo, como Date local (sem hora)
  const sp = postadoEm.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).split('-').map(Number);
  const base = new Date(sp[0], sp[1] - 1, sp[2]);

  // Linha de início de um dia: [emoji] DIA [, • - — :] [dd/mm] [, • - — :] resto  — exige data OU separador OU a linha ser só o dia.
  const reDia = new RegExp(`^\\W*${NOME_DIA}\\b\\s*([,•·\\-–—:]+)?\\s*(?:(\\d{1,2})\\/(\\d{1,2}))?\\s*([•·\\-–—:,]+)?\\s*(.*)$`, 'iu');
  const marcas: { i: number; dia: number; dd?: number; mm?: number; resto: string }[] = [];
  linhas.forEach((l, i) => {
    const t = l.replace(EMOJI, '').trim();
    const m = t.match(reDia);
    if (!m) return;
    const temSep = !!m[2] || !!m[5];
    const temData = !!m[3];
    const soODia = !m[6] || !m[6].trim();
    if (!(temSep || temData || soODia)) return; // "Sexta feira todo mundo vai…" no meio de um texto: não é bloco
    marcas.push({ i, dia: numDia(m[1]), dd: m[3] ? Number(m[3]) : undefined, mm: m[4] ? Number(m[4]) : undefined, resto: (m[6] || '').trim() });
  });
  if (new Set(marcas.map((m) => m.dia)).size < 3) return null;

  const FIM = /^\s*(📍|💌|#|reservas?\b|marca\b|manda\b|chama a gente)/iu;
  const dias: DiaDaSemana[] = [];
  const vistos = new Set<number>();
  marcas.forEach((m, k) => {
    if (vistos.has(m.dia)) return;
    vistos.add(m.dia);
    const ate = k + 1 < marcas.length ? marcas[k + 1].i : linhas.length;
    const corpo: string[] = [];
    for (let j = m.i + 1; j < ate && corpo.length < 8; j++) {
      if (FIM.test(linhas[j])) break;
      const t = limpa(linhas[j]);
      if (t) corpo.push(t);
    }
    // Título: o resto da linha do dia (se houver) ou a 1ª linha do bloco.
    const restoLimpo = limpa(m.resto);
    const titulo = primeiraFrase(restoLimpo || corpo[0] || '') || 'Programação do dia';
    const bloco = [restoLimpo, ...corpo].filter(Boolean).join('\n');

    // Data: a da legenda (dd/mm) ou a 1ª ocorrência do dia da semana a partir do dia do post.
    let data: Date;
    if (m.dd && m.mm) {
      let ano = base.getFullYear();
      data = new Date(ano, m.mm - 1, m.dd);
      if (data.getTime() < base.getTime() - 864e5 * 30) data = new Date(ano + 1, m.mm - 1, m.dd); // post de dez falando de jan
    } else {
      const falta = (m.dia - base.getDay() + 7) % 7;
      data = new Date(base.getFullYear(), base.getMonth(), base.getDate() + falta);
    }

    // Horário de INÍCIO: "a partir das 18h", "às 22h". ("até as 20h" é o fim de promoção.)
    const semFim = bloco.replace(/at[eé]\s+(?:[àa]s\s+)?\d{1,2}\s*(?:h|:)\s*\d{0,2}/gi, ' '); // "até as 20h" / "até 17h30" não são início
    const h = semFim.match(/(?:a partir d[ae]s?|[àa]s|das)\s*(\d{1,2})\s*(?:h|:)\s*(\d{2})?/i);
    const hora = h && Number(h[1]) <= 23 ? `${pad(Number(h[1]))}:${h[2] || '00'}` : null;

    // Entrada
    const gratis = /entrada\s*(?:é\s*)?gr[aá]tis|gr[aá]tis/i.test(bloco);
    const preco = bloco.match(/entrada:?\s*R\$\s*(\d+(?:[.,]\d{1,2})?)/i) || bloco.match(/depois:?\s*R\$\s*(\d+(?:[.,]\d{1,2})?)/i);
    let entrada: DiaDaSemana['entrada'] = null;
    let entradaTxt: string | null = null;
    if (preco) {
      const v = preco[1].replace(',00', '').replace('.00', '');
      entrada = 'pago';
      entradaTxt = gratis ? `Grátis no início, depois R$ ${v}` : `R$ ${v}`;
    } else if (gratis) { entrada = 'gratis'; entradaTxt = 'Grátis'; }

    const dataIso = iso(data);
    dias.push({ data: dataIso, dia: m.dia, titulo, hora, entrada, entradaTxt, texto: bloco.slice(0, 600), passado: dataIso < hoje });
  });
  dias.sort((a, b) => a.data.localeCompare(b.data));
  if (dias.length < 3) return null;

  const [a, mm, d] = dias[0].data.split('-').map(Number);
  const primeiro = new Date(a, mm - 1, d);
  const segunda = new Date(a, mm - 1, d - ((primeiro.getDay() + 6) % 7));
  return { dias, segunda: iso(segunda) };
}

/** Nome curto para a festa/agenda a partir da legenda: 1ª linha com texto, sem emoji, #hashtag e @menção, até o 1º ponto/!/?. */
export function tituloDaLegenda(legenda: string | undefined): string | null {
  const linha = (legenda || '').split('\n').map((l) => limpa(l.replace(/[#@][\w.]+/g, ''))).find((l) => l.length >= 3);
  if (!linha) return null;
  const t = primeiraFrase(linha, 60);
  return t.length >= 3 ? t : linha.slice(0, 60);
}
