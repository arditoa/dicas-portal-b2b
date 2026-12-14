// 14/12/2026 — Portal ADM › "+ Nova festa": lê a página PÚBLICA de um evento (Sympla, Shotgun, Ingresse, Eventbrite, site da
// casa…) e devolve os dados para a equipe conferir. Usa o "cartão do evento" que esses sites publicam para o Google
// (JSON-LD schema.org/Event) e, se não houver, as etiquetas de compartilhamento (og:). Só roda no SERVIDOR.
// Instagram não deixa ler post de fora: para ele, a equipe usa "Festas importadas" (casa conectada) ou sobe o flyer.

export type FestaLida = {
  origem: string;            // 'sympla' | 'shotgun' | 'instagram' | 'site'
  titulo: string;
  descricao: string;
  data: string | null;       // AAAA-MM-DD (horário de São Paulo)
  hora: string | null;       // HH:MM
  dataFim: string | null;
  horaFim: string | null;
  imagem: string | null;     // URL do flyer
  ondeNome: string;
  ondeEndereco: string;
  link: string;              // link do ingresso / página do evento
  precoCentavos: number | null;
  avisos: string[];
};

type Cru = Record<string, unknown>;
const texto = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const limpa = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

export function origemDoLink(u: URL): string {
  const h = u.hostname.replace(/^www\./, '');
  if (h.endsWith('sympla.com.br')) return 'sympla';
  if (h.endsWith('shotgun.live')) return 'shotgun';
  if (h.endsWith('instagram.com')) return 'instagram';
  return 'site';
}

/** Recusa endereços internos (proteção: o servidor só busca sites públicos). */
export function linkPublico(bruto: string): URL | null {
  let u: URL;
  try { u = new URL(bruto.trim()); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const h = u.hostname.toLowerCase();
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || !h.includes('.')) return null;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h) || h.includes(':')) return null; // IP direto
  return u;
}

function dataHoraSP(v: unknown): { data: string | null; hora: string | null } {
  const s = texto(v);
  if (!s) return { data: null, hora: null };
  const soData = /^\d{4}-\d{2}-\d{2}$/.test(s);
  const semZona = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?(\.\d+)?$/.test(s);
  const d = new Date(soData ? `${s}T12:00:00-03:00` : semZona ? `${s.replace(' ', 'T')}-03:00` : s);
  if (isNaN(d.getTime())) return { data: null, hora: null };
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(d).reduce<Record<string, string>>((a, x) => { a[x.type] = x.value; return a; }, {});
  return { data: `${p.year}-${p.month}-${p.day}`, hora: soData ? null : `${p.hour}:${p.minute}` };
}

function ehEvento(o: Cru): boolean {
  const t = o['@type'];
  const tipos = Array.isArray(t) ? t.map(texto) : [texto(t)];
  return tipos.some((x) => /Event$/i.test(x));
}

function acharEvento(no: unknown): Cru | null {
  if (!no || typeof no !== 'object') return null;
  if (Array.isArray(no)) { for (const x of no) { const r = acharEvento(x); if (r) return r; } return null; }
  const o = no as Cru;
  if (ehEvento(o)) return o;
  if (o['@graph']) return acharEvento(o['@graph']);
  return null;
}

function imagemDe(v: unknown): string | null {
  if (!v) return null;
  if (typeof v === 'string') return v;
  if (Array.isArray(v)) return imagemDe(v[0]);
  if (typeof v === 'object') return texto((v as Cru).url) || texto((v as Cru).contentUrl) || null;
  return null;
}

function meta(html: string, nome: string): string {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${nome.replace(':', '\\:')}["'][^>]*>`, 'i');
  const tag = html.match(re)?.[0];
  if (!tag) return '';
  return limpa(tag.match(/content=["']([^"']*)["']/i)?.[1] || '');
}

export async function lerLinkFesta(bruto: string): Promise<{ ok: true; festa: FestaLida } | { ok: false; erro: string }> {
  const u = linkPublico(bruto);
  if (!u) return { ok: false, erro: 'Cole um link completo de site público (começando com https://).' };
  const origem = origemDoLink(u);
  if (origem === 'instagram') {
    return { ok: false, erro: 'O Instagram não deixa ler post de fora. Use "Festas importadas" (casa conectada) ou preencha à mão e suba o flyer.' };
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  let html = '';
  let final = u.toString();
  try {
    const r = await fetch(u.toString(), {
      signal: ctrl.signal, redirect: 'follow',
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; DicasLGBTBot/1.0; +https://dicaslgbt.com.br)', 'Accept-Language': 'pt-BR,pt;q=0.9' },
    });
    final = r.url || final;
    if (!r.ok) return { ok: false, erro: `O site respondeu ${r.status}. Confira se o link abre no navegador.` };
    const buf = await r.arrayBuffer();
    html = new TextDecoder('utf-8').decode(buf.slice(0, 3 * 1024 * 1024));
  } catch {
    return { ok: false, erro: 'Não deu para abrir o link (demorou demais ou o site bloqueou).' };
  } finally { clearTimeout(timer); }

  const avisos: string[] = [];
  let ev: Cru | null = null;
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { ev = acharEvento(JSON.parse(m[1].trim())); } catch { /* bloco inválido: tenta o próximo */ }
    if (ev) break;
  }

  const ogTitulo = meta(html, 'og:title') || limpa(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '');
  const ogImg = meta(html, 'og:image') || meta(html, 'twitter:image');
  const ogDesc = meta(html, 'og:description') || meta(html, 'description');

  const loc = (ev?.location || {}) as Cru;
  const end = (loc.address || {}) as Cru;
  const endereco = typeof loc.address === 'string' ? limpa(loc.address)
    : [texto(end.streetAddress), texto(end.addressLocality), texto(end.addressRegion)].filter(Boolean).join(', ');
  const ofertas = Array.isArray(ev?.offers) ? (ev?.offers as Cru[]) : ev?.offers ? [ev.offers as Cru] : [];
  const precos = ofertas.map((o) => Number(texto(o.price ?? o.lowPrice).replace(',', '.'))).filter((n) => !isNaN(n) && n >= 0);
  const ini = dataHoraSP(ev?.startDate || meta(html, 'event:start_time'));
  const fim = dataHoraSP(ev?.endDate || meta(html, 'event:end_time'));

  const festa: FestaLida = {
    origem,
    titulo: limpa(texto(ev?.name) || ogTitulo).replace(/\s*[|–-]\s*(Sympla|Shotgun).*$/i, '').slice(0, 90),
    descricao: limpa(texto(ev?.description) || ogDesc).slice(0, 1200),
    data: ini.data, hora: ini.hora, dataFim: fim.data, horaFim: fim.hora,
    imagem: imagemDe(ev?.image) || ogImg || null,
    ondeNome: limpa(texto(loc.name)).slice(0, 120),
    ondeEndereco: endereco.slice(0, 200),
    link: final,
    precoCentavos: precos.length ? Math.round(Math.min(...precos) * 100) : null,
    avisos,
  };
  if (!ev) avisos.push('Este site não publica os dados do evento de forma padrão: confira data, hora e local.');
  if (!festa.data) avisos.push('Não achei a data: preencha.');
  if (!festa.imagem) avisos.push('Não achei o flyer: suba a imagem.');
  if (!festa.titulo) return { ok: false, erro: 'Não achei um evento nesse link.' };
  return { ok: true, festa };
}
