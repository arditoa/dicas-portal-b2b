// 02/12/2026 — Andrea: o local pode estar em até 3 categorias (1 principal + 2 extras) e marcar até 3
// subcategorias em cada uma. DESTAQUE (banners, vagas pagas, ofertas, Em Alta) só na categoria PRINCIPAL;
// nas extras o local entra só na lista. Espelho no app: src/lib/limitesCategoria.ts. Banco: migration 171.
import { SUBCATEGORIAS_APP } from './subcategoriasApp';

export const MAX_CATEGORIAS = 3;
export const MAX_SUBCATEGORIAS_POR_CATEGORIA = 3;

// Categorias que o parceiro pode escolher no cadastro (espelha src/lib/categorias.ts do app).
export const CATEGORIAS_CADASTRO = [
  { value: 'lugares', label: 'Bares & Vida Noturna', emBreve: false },
  { value: 'eventos', label: 'Festas & Eventos', emBreve: false },
  { value: 'gastronomia', label: 'Gastronomia', emBreve: false },
  { value: 'cultura', label: 'Cultura', emBreve: false },
  { value: 'turismo', label: 'Turismo', emBreve: false },
  { value: 'beleza', label: 'Beleza & Estética', emBreve: false },
  { value: 'mais18', label: 'Espaços 18+', emBreve: false },
  { value: 'saude', label: 'Saúde & Bem-estar', emBreve: false },
  { value: 'servicos', label: 'Serviços', emBreve: false },
  { value: 'produtos', label: 'Moda & Acessórios', emBreve: false },
  { value: 'educacao', label: 'Educação', emBreve: false },
  { value: 'artistas', label: 'Artistas & Entretenimento', emBreve: false },
  { value: 'lojas', label: 'Lojas', emBreve: true },
  { value: 'lazer', label: 'Lazer', emBreve: true },
] as const;

export const rotuloCategoria = (v?: string | null) =>
  CATEGORIAS_CADASTRO.find((c) => c.value === v)?.label ?? (v || '—');

/** Uma categoria escolhida: a primeira da lista é a principal. */
export type EscolhaCategoria = { categoria: string; subcategorias: string[]; livre: string };

/** Subcategorias finais de uma escolha (lista + texto livre de "Outra"), sem repetir, no máximo 3. */
export function subcategoriasFinais(e: EscolhaCategoria): string[] {
  const todas = [...e.subcategorias.filter((s) => s !== '__outros__'), ...(e.subcategorias.includes('__outros__') || !temListaSub(e.categoria) ? [e.livre.trim()] : [])]
    .map((s) => s.trim())
    .filter(Boolean);
  const vistos = new Set<string>();
  return todas.filter((s) => (vistos.has(s.toLowerCase()) ? false : (vistos.add(s.toLowerCase()), true))).slice(0, MAX_SUBCATEGORIAS_POR_CATEGORIA);
}

export const temListaSub = (categoria: string) => !!SUBCATEGORIAS_APP[categoria];

/** Converte o que está no banco (principal + extras) para a lista de escolhas do seletor. */
export function escolhasDoBanco(
  principal: { categoria?: string | null; subcategoria?: string | null; subcategorias?: string[] | null },
  extras: { categoria: string; subcategoria?: string | null; subcategorias?: string[] | null }[]
): EscolhaCategoria[] {
  const conv = (categoria: string, subs: string[]): EscolhaCategoria => {
    const lista = SUBCATEGORIAS_APP[categoria]?.itens.map((i) => i.rotulo) ?? [];
    const daLista = subs.filter((s) => lista.includes(s));
    const fora = subs.filter((s) => !lista.includes(s));
    if (!temListaSub(categoria)) return { categoria, subcategorias: [], livre: subs[0] ?? '' };
    return { categoria, subcategorias: fora.length ? [...daLista, '__outros__'] : daLista, livre: fora[0] ?? '' };
  };
  const subsDe = (x: { subcategoria?: string | null; subcategorias?: string[] | null }) =>
    (x.subcategorias && x.subcategorias.length ? x.subcategorias : x.subcategoria ? [x.subcategoria] : []).filter(Boolean) as string[];
  const out: EscolhaCategoria[] = [];
  if (principal.categoria) out.push(conv(principal.categoria, subsDe(principal)));
  for (const x of extras) if (x.categoria !== principal.categoria) out.push(conv(x.categoria, subsDe(x)));
  return out;
}

/** O que falta preencher nas escolhas (para a lista de "falta" do formulário). */
export function faltandoNasEscolhas(escolhas: EscolhaCategoria[]): string[] {
  const f: string[] = [];
  if (escolhas.length === 0) f.push('Categoria: marque pelo menos 1');
  for (const e of escolhas) {
    if (temListaSub(e.categoria) && e.subcategorias.length === 0) f.push(`Subcategoria de ${rotuloCategoria(e.categoria)}: marque pelo menos 1`);
    if (e.subcategorias.includes('__outros__') && !e.livre.trim()) f.push(`Subcategoria de ${rotuloCategoria(e.categoria)}: escreva a sua em "Outra"`);
  }
  return f;
}
