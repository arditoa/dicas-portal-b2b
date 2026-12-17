// 14/12/2026 — Portal ADM › "+ Nova festa": lê a página PÚBLICA de um evento (Sympla, Shotgun, Ingresse, Eventbrite, site da
// casa…) e devolve os dados para a equipe conferir. Usa o "cartão do evento" que esses sites publicam para o Google
// (JSON-LD schema.org/Event) e, se não houver, as etiquetas de compartilhamento (og:). Só roda no SERVIDOR.
// Instagram não deixa ler post de fora: para ele, a equipe usa "Festas importadas" (casa conectada) ou sobe o flyer.

// 16/12/2026 — lê também a PÁGINA DA CASA no Shotgun (lista as próximas festas) e separa as noites de um evento de vários dias.
// Só lê quando alguém da equipe clica (não há leitura automática) e só para casas que autorizaram.
import { noitesDoTexto, somaDias } from './lerLegenda';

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

async function baixarPagina(u: URL): Promise<{ ok: true; html: string; final: string } | { ok: false; erro: string }> {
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
  return { ok: true, html, final };
}

/** Página de produtor/casa no Shotgun: shotgun.live/<idioma>/venues/<casa>. */
export function ehPaginaDaCasa(u: URL): boolean {
  return origemDoLink(u) === 'shotgun' && /\/venues\/[^/]+/.test(u.pathname);
}

const MAX_FESTAS = 12;

/** Links das próximas festas, na ordem da página. O que vem depois de "Eventos passados" fica de fora. */
export function linksDasProximas(html: string, base: string): string[] {
  const corte = html.search(/>\s*(?:Eventos passados|Past events|Eventos pasados|Événements passés)\s*</i);
  const parte = corte > 0 ? html.slice(0, corte) : html;
  const links = [...parte.matchAll(/href="([^"]*\/events\/[^"/?#]+)/g)]
    .map((m) => { try { return new URL(m[1], base); } catch { return null; } })
    .filter((x): x is URL => !!x && origemDoLink(x) === 'shotgun' && !x.pathname.includes('/events/-'))
    .map((x) => x.toString());
  return [...new Set(links)];
}

export type Leitura = { ok: true; festas: FestaLida[]; lista: boolean; avisos: string[] } | { ok: false; erro: string };

/** Evento de várias noites vira uma festa por noite; festa normal volta sozinha. */
export function separarNoites(f: FestaLida, textoCru: string): FestaLida[] {
  if (!f.data || !f.dataFim || f.dataFim <= somaDias(f.data, 1)) return [f];
  const noites = noitesDoTexto(textoCru, f.data, f.dataFim);
  const fimDa = (data: string) => ({ dataFim: f.horaFim ? (f.hora && f.horaFim > f.hora ? data : somaDias(data, 1)) : null, horaFim: f.horaFim });
  if (!noites.length) {
    return [{ ...f, ...fimDa(f.data), avisos: [...f.avisos, `O site mostra um evento só, de ${br(f.data)} a ${br(f.dataFim)}. Confira as noites e crie uma festa para cada.`] }];
  }
  const nome = f.titulo.replace(/\s+20\d{2}$/, '');
  return noites.map((n) => ({ ...f, titulo: `${nome} · ${n.titulo}`.slice(0, 90), descricao: n.descricao, data: n.data, ...fimDa(n.data), avisos: [...f.avisos] }));
}
const br = (iso: string) => iso.split('-').reverse().slice(0, 2).join('/');

export async function lerLinkFesta(bruto: string): Promise<Leitura> {
  const u = linkPublico(bruto);
  if (!u) return { ok: false, erro: 'Cole um link completo de site público (começando com https://).' };
  if (origemDoLink(u) === 'instagram') {
    return { ok: false, erro: 'O Instagram não deixa ler post de fora. Use "Colar legenda", com o texto e o flyer que a casa mandou, ou "Festas importadas" (casa conectada).' };
  }
  const pag = await baixarPagina(u);
  if (!pag.ok) return pag;
  if (!ehPaginaDaCasa(u)) {
    const r = lerEvento(pag.html, pag.final, origemDoLink(u));
    if (!r.ok) return r;
    const festas = separarNoites(r.festa, r.textoCru);
    return { ok: true, festas, lista: festas.length > 1, avisos: [] };
  }

  const todos = linksDasProximas(pag.html, pag.final);
  if (!todos.length) return { ok: false, erro: 'Essa casa não tem festa futura no Shotgun agora.' };
  const links = todos.slice(0, MAX_FESTAS);
  const avisos: string[] = [];
  if (todos.length > links.length) avisos.push(`A página tem ${todos.length} festas. Li as ${links.length} primeiras.`);
  const agora = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const festas: FestaLida[] = [];
  let falhas = 0;
  for (let i = 0; i < links.length; i += 4) { // de 4 em 4, para não pesar no site
    const lidas = await Promise.all(links.slice(i, i + 4).map(async (l) => {
      const p = await baixarPagina(new URL(l));
      if (!p.ok) return null;
      const r = lerEvento(p.html, p.final, 'shotgun');
      return r.ok ? separarNoites(r.festa, r.textoCru) : null;
    }));
    for (const l of lidas) { if (l) festas.push(...l); else falhas += 1; }
  }
  if (falhas) avisos.push(`${falhas === 1 ? 'Uma festa não abriu' : `${falhas} festas não abriram`}: cole o link dela${falhas === 1 ? '' : 's'} separado.`);
  const futuras = festas.filter((f) => !f.data || f.data >= agora).sort((a, b) => (a.data || '9').localeCompare(b.data || '9'));
  if (!futuras.length) return { ok: false, erro: falhas ? 'Não deu para abrir as festas dessa página. Cole o link de cada festa.' : 'Essa casa não tem festa futura no Shotgun agora.' };
  return { ok: true, festas: futuras, lista: true, avisos };
}

/** Lê os dados do evento no HTML de uma página. */
export function lerEvento(html: string, final: string, origem: string): { ok: true; festa: FestaLida; textoCru: string } | { ok: false; erro: string } {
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
    // O Shotgun manda a capa reduzida (altura 630); a mesma imagem em 1600 px fica nítida no app.
    imagem: (imagemDe(ev?.image) || ogImg || null)?.replace(/(assets\.shotgun\.live\/.*c_limit,)w_1200,h_630/, '$1w_1600') || null,
    // Às vezes o "nome do lugar" é o próprio endereço: deixa vazio para a equipe preencher.
    ondeNome: limpa(texto(loc.name)) === limpa(texto(end.streetAddress)) ? '' : limpa(texto(loc.name)).slice(0, 120),
    ondeEndereco: endereco.slice(0, 200),
    link: final,
    precoCentavos: precos.length ? Math.round(Math.min(...precos) * 100) : null,
    avisos,
  };
  if (!ev) avisos.push('Este site não publica os dados do evento de forma padrão: confira data, hora e local.');
  if (!festa.data) avisos.push('Não achei a data: preencha.');
  if (!festa.imagem) avisos.push('Não achei o flyer: suba a imagem.');
  if (!festa.titulo) return { ok: false, erro: 'Não achei um evento nesse link.' };
  return { ok: true, festa, textoCru: texto(ev?.description) };
}
