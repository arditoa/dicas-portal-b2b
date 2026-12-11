import { BANNER } from '../constants/banner';
// 09/12/2026 — ilustrações dos banners Brasil 2027 (Andrea: "ameiii, faça tipo isso nos demais banners").
// Cada banner = fundo em degradê + brilho + confete (+ bandeirinhas nos festivos) + um desenho principal à direita.
// Gera o SVG como texto (usado com SvgXml do react-native-svg). Sem marcas de terceiros. viewBox 343 × 128.

export type TemaBanner = 'torcida' | 'antes' | 'experiencias' | 'tenda' | 'seguro' | 'parceiros';

const L = 343;
const ALT = BANNER.altura;

const FUNDOS: Record<TemaBanner, [string, string, string]> = {
  torcida: ['#DB2777', '#9333EA', '#4C1D95'],
  antes: ['#0891B2', '#2563EB', '#312E81'],
  experiencias: ['#F97316', '#EC4899', '#9D174D'],
  tenda: ['#D97706', '#DB2777', '#7E22CE'],
  seguro: ['#059669', '#0D9488', '#1E3A8A'],
  parceiros: ['#7C3AED', '#C026D3', '#BE185D'],
};

const f = (n: number) => n.toFixed(1);

function pent(cx: number, cy: number, r: number, rot = -90) {
  return Array.from({ length: 5 }, (_, i) => {
    const a = ((rot + i * 72) * Math.PI) / 180;
    return `${f(cx + r * Math.cos(a))},${f(cy + r * Math.sin(a))}`;
  }).join(' ');
}

function estrela(cx: number, cy: number, r: number, ri: number) {
  return Array.from({ length: 10 }, (_, i) => {
    const a = ((-90 + i * 36) * Math.PI) / 180;
    const rr = i % 2 ? ri : r;
    return `${f(cx + rr * Math.cos(a))},${f(cy + rr * Math.sin(a))}`;
  }).join(' ');
}

const coracao = (x: number, y: number, s: number, cor: string) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0 0 c -3 -5 -10 -2 -8 3 l 8 7 l 8 -7 c 2 -5 -5 -8 -8 -3 z" fill="${cor}"/>`;

function bola(cx: number, cy: number, r: number, id: string) {
  let s = `<defs><clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath></defs>`;
  s += `<circle cx="${cx + 3}" cy="${cy + 4}" r="${r}" fill="#000" opacity="0.18"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff"/>`;
  s += `<g clip-path="url(#${id})"><polygon points="${pent(cx, cy, r * 0.36)}" fill="#1A1036"/>`;
  for (let i = 0; i < 5; i++) {
    const a = -90 + 36 + i * 72;
    const ar = (a * Math.PI) / 180;
    const b = ((-90 + i * 72) * Math.PI) / 180;
    s += `<polygon points="${pent(cx + r * 0.92 * Math.cos(ar), cy + r * 0.92 * Math.sin(ar), r * 0.3, a + 180)}" fill="#1A1036"/>`;
    s += `<path d="M${f(cx + r * 0.36 * Math.cos(b))} ${f(cy + r * 0.36 * Math.sin(b))} L${f(cx + r * 0.7 * Math.cos(b))} ${f(cy + r * 0.7 * Math.sin(b))}" stroke="#1A1036" stroke-width="2"/>`;
  }
  s += `</g><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#1A1036" stroke-width="2.5"/>`;
  return s;
}

function bandeirinhas(cores: string[]) {
  const y0 = 10;
  const meio = 16;
  let s = `<path d="M0 ${y0} Q ${L / 2} ${y0 + meio * 2} ${L} ${y0}" stroke="#fff" stroke-width="1.2" opacity="0.7" fill="none"/>`;
  const passo = L / cores.length;
  cores.forEach((c, i) => {
    const x = i * passo + passo / 2;
    const t = x / L;
    const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (y0 + meio * 2) + t * t * y0;
    s += `<polygon points="${f(x - 8)},${f(y)} ${f(x + 8)},${f(y)} ${f(x)},${f(y + 14)}" fill="${c}" opacity="0.95"/>`;
  });
  return s;
}

const CONFETE: [number, number, string, number][] = [
  [160, 34, '#FACC15', 20], [186, 58, '#FFFFFF', -30], [212, 26, '#4ADE80', 45], [236, 64, '#93C5FD', 10], [322, 24, '#FFFFFF', -20],
  [266, 20, '#F9A8D4', 60], [150, 74, '#F9A8D4', -40], [332, 54, '#4ADE80', 15], [196, 92, '#FFFFFF', 70], [226, 104, '#FACC15', -15],
];
const confete = () => CONFETE.map(([x, y, c, r]) => `<rect x="${x}" y="${y}" width="6" height="3" rx="1" fill="${c}" transform="rotate(${r} ${x} ${y})" opacity="0.95"/>`).join('');

function torcida() {
  const cores = ['#2E1065', '#3B0764', '#4C1D95'];
  let s = '';
  for (let i = 0; i < 9; i++) {
    const x = 8 + i * 17;
    const y = ALT + 2 - (i % 2) * 4;
    const c = cores[i % 3];
    s += `<path d="M${x - 8} ${ALT + 2} Q ${x} ${y - 12} ${x + 8} ${ALT + 2} Z" fill="${c}"/><circle cx="${x}" cy="${y - 14}" r="5" fill="${c}"/>`;
    if (i % 3 !== 1) s += `<path d="M${x - 4} ${y - 5} L ${x - 8} ${y - 19} M${x + 4} ${y - 5} L ${x + 8} ${y - 19}" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`;
  }
  return s;
}

const gramado = (p: string) =>
  `<defs><linearGradient id="gr-${p}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34D399"/><stop offset="1" stop-color="#059669"/></linearGradient></defs>` +
  `<path d="M150 ${ALT} Q 250 ${ALT - 46} ${L + 10} ${ALT - 30} L ${L + 10} ${ALT} Z" fill="url(#gr-${p})"/>` +
  `<path d="M190 ${ALT} Q 262 ${ALT - 34} ${L + 10} ${ALT - 22}" stroke="#fff" stroke-width="2" opacity="0.6" fill="none"/>`;

// ---------- desenho principal de cada tema (lado direito, centro ~ x 290) ----------
function principal(tema: TemaBanner): string {
  switch (tema) {
    case 'torcida':
      return gramado(tema) + bola(292, 82, 26, `cb-${tema}`) + coracao(248, 92, 1, '#F9A8D4') + coracao(326, 100, 0.7, '#FFFFFF');
    case 'antes': {
      // mala de viagem com adesivos + aviãozinho com rastro
      let s = `<path d="M196 40 Q 240 20 300 30" stroke="#fff" stroke-width="2" stroke-dasharray="3 5" fill="none" opacity="0.8"/>`;
      s += `<g transform="translate(300 28) rotate(12)"><path d="M-14 0 L14 -2 L18 0 L14 2 Z" fill="#fff"/><path d="M-2 0 L-8 -10 L-3 -10 L6 0 L-3 10 L-8 10 Z" fill="#fff"/><path d="M-14 0 L-18 -6 L-15 -6 L-10 0 L-15 6 L-18 6 Z" fill="#fff"/></g>`;
      s += `<rect x="258" y="56" width="62" height="58" rx="10" fill="#000" opacity="0.18" transform="translate(3 4)"/>`;
      s += `<path d="M278 56 v-10 a5 5 0 0 1 5 -5 h12 a5 5 0 0 1 5 5 v10" stroke="#FDE68A" stroke-width="4" fill="none"/>`;
      s += `<rect x="258" y="56" width="62" height="58" rx="10" fill="#F59E0B"/><rect x="258" y="56" width="62" height="58" rx="10" fill="none" stroke="#B45309" stroke-width="2"/>`;
      s += `<rect x="270" y="56" width="5" height="58" fill="#B45309" opacity="0.5"/><rect x="303" y="56" width="5" height="58" fill="#B45309" opacity="0.5"/>`;
      s += `<circle cx="289" cy="78" r="10" fill="#22C55E"/><polygon points="${estrela(289, 78, 7, 3)}" fill="#FACC15"/>`;
      s += `<rect x="279" y="94" width="22" height="11" rx="3" fill="#fff" transform="rotate(-8 290 99)"/><text x="283" y="103" font-size="7" font-weight="900" fill="#2563EB" transform="rotate(-8 290 99)">BR</text>`;
      s += coracao(316, 64, 0.8, '#F9A8D4');
      s += `<circle cx="264" cy="118" r="4" fill="#1F2937"/><circle cx="314" cy="118" r="4" fill="#1F2937"/>`;
      return s;
    }
    case 'experiencias': {
      // estrela de palco, notas musicais e brilho
      let s = `<polygon points="${estrela(290, 72, 34, 15)}" fill="#000" opacity="0.15" transform="translate(3 4)"/>`;
      s += `<polygon points="${estrela(290, 72, 34, 15)}" fill="#FACC15" stroke="#B45309" stroke-width="2" stroke-linejoin="round"/>`;
      s += `<circle cx="282" cy="68" r="3" fill="#7C2D12"/><circle cx="298" cy="68" r="3" fill="#7C2D12"/><path d="M283 78 q 7 6 14 0" stroke="#7C2D12" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
      s += `<circle cx="277" cy="76" r="3" fill="#FB7185" opacity="0.8"/><circle cx="303" cy="76" r="3" fill="#FB7185" opacity="0.8"/>`;
      s += `<g fill="#fff"><ellipse cx="236" cy="96" rx="6" ry="4.5"/><rect x="240.5" y="70" width="2.5" height="26"/><path d="M243 70 q 10 3 8 14 q -2 -8 -8 -8 z"/></g>`;
      s += `<g fill="#FDE68A"><ellipse cx="330" cy="38" rx="5" ry="4"/><rect x="333.5" y="18" width="2.2" height="20"/></g>`;
      s += `<path d="M318 104 l4 -8 l4 8 l-8 -5 l8 0 z" fill="#fff" opacity="0.9"/>`;
      return s;
    }
    case 'tenda': {
      // tenda listrada com bandeirinha e balões
      let s = `<path d="M246 120 L290 52 L334 120 Z" fill="#000" opacity="0.15" transform="translate(3 3)"/>`;
      s += `<defs><clipPath id="ct-tenda"><path d="M246 120 L290 52 L334 120 Z"/></clipPath></defs>`;
      s += `<path d="M246 120 L290 52 L334 120 Z" fill="#FFFFFF"/>`;
      s += `<g clip-path="url(#ct-tenda)">${[0, 1, 2, 3, 4].map((i) => `<path d="M290 52 L${250 + i * 20} 120 L${260 + i * 20} 120 Z" fill="#EC4899"/>`).join('')}</g>`;
      s += `<path d="M246 120 L290 52 L334 120" fill="none" stroke="#9D174D" stroke-width="2" stroke-linejoin="round"/>`;
      s += `<path d="M278 120 Q 290 96 302 120 Z" fill="#4C1D95"/>`;
      s += `<path d="M290 52 L290 34" stroke="#fff" stroke-width="2"/><path d="M290 34 L306 39 L290 44 Z" fill="#FACC15"/>`;
      s += `<ellipse cx="238" cy="60" rx="9" ry="11" fill="#22C55E"/><path d="M238 71 q -3 14 4 26" stroke="#fff" stroke-width="1" fill="none"/>`;
      s += `<ellipse cx="226" cy="74" rx="8" ry="10" fill="#60A5FA"/><path d="M226 84 q 3 12 -2 22" stroke="#fff" stroke-width="1" fill="none"/>`;
      s += coracao(322, 70, 0.8, '#FFFFFF');
      return s;
    }
    case 'seguro': {
      // escudo com coração, lua e estrelinhas (plantão de noite também)
      let s = `<path d="M290 34 L322 46 Q 322 92 290 112 Q 258 92 258 46 Z" fill="#000" opacity="0.18" transform="translate(3 4)"/>`;
      s += `<path d="M290 34 L322 46 Q 322 92 290 112 Q 258 92 258 46 Z" fill="#ECFDF5" stroke="#065F46" stroke-width="2.5" stroke-linejoin="round"/>`;
      s += `<path d="M290 42 L314 51 Q 314 88 290 104 Q 266 88 266 51 Z" fill="#34D399"/>`;
      s += coracao(290, 66, 1.6, '#FFFFFF');
      s += `<polygon points="${estrela(244, 52, 7, 3)}" fill="#FDE68A"/><polygon points="${estrela(330, 96, 6, 2.5)}" fill="#fff"/><polygon points="${estrela(236, 98, 5, 2)}" fill="#A7F3D0"/>`;
      s += `<path d="M330 36 a 10 10 0 1 0 6 18 a 8 8 0 1 1 -6 -18 z" fill="#FDE68A" opacity="0.9"/>`;
      return s;
    }
    case 'parceiros': {
      // drink com guarda-chuvinha + chave de hotel + estrelinhas
      let s = `<path d="M262 50 L318 50 L290 86 Z" fill="#000" opacity="0.15" transform="translate(3 4)"/>`;
      s += `<path d="M262 50 L318 50 L290 86 Z" fill="#FBCFE8" opacity="0.9"/><path d="M268 56 L312 56 L290 84 Z" fill="#F472B6"/>`;
      s += `<path d="M290 86 L290 112" stroke="#fff" stroke-width="3"/><path d="M276 114 L304 114" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`;
      s += `<circle cx="304" cy="50" r="7" fill="#FACC15"/><circle cx="304" cy="50" r="3.5" fill="#F97316"/>`;
      s += `<path d="M282 50 L272 30" stroke="#fff" stroke-width="1.5"/><path d="M262 32 Q 272 18 284 30 Z" fill="#22D3EE"/><path d="M266 30 Q 272 24 280 30" stroke="#fff" stroke-width="1" fill="none"/>`;
      s += `<g transform="translate(232 86) rotate(-20)"><circle cx="0" cy="0" r="9" fill="none" stroke="#FDE68A" stroke-width="3.5"/><rect x="7" y="-2" width="22" height="4" rx="2" fill="#FDE68A"/><rect x="22" y="2" width="3" height="6" fill="#FDE68A"/><rect x="27" y="2" width="3" height="5" fill="#FDE68A"/></g>`;
      s += `<polygon points="${estrela(330, 92, 6, 2.5)}" fill="#fff"/><polygon points="${estrela(322, 30, 5, 2)}" fill="#FDE68A"/>`;
      s += coracao(250, 46, 0.8, '#fff');
      return s;
    }
  }
}

const FESTIVOS: TemaBanner[] = ['torcida', 'tenda', 'experiencias'];

export function svgBanner(tema: TemaBanner): string {
  const [a, b, c] = FUNDOS[tema];
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L} ${ALT}" preserveAspectRatio="xMidYMid slice">`;
  s += `<defs><linearGradient id="fd-${tema}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="0.55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient></defs>`;
  s += `<rect x="0" y="0" width="${L}" height="${ALT}" fill="url(#fd-${tema})"/>`;
  s += `<circle cx="285" cy="48" r="72" fill="#fff" opacity="0.08"/>`;
  if (tema === 'torcida') s += torcida();
  s += confete();
  if (FESTIVOS.includes(tema)) s += bandeirinhas(['#FACC15', '#22C55E', '#3B82F6', '#F472B6', '#FFFFFF', '#FACC15', '#22C55E', '#3B82F6', '#F472B6', '#FFFFFF', '#FACC15', '#22C55E']);
  s += principal(tema);
  s += `</svg>`;
  return s;
}
