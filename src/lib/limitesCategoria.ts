// 02/12/2026 — espelho de portal-b2b-lgbt/src/lib/limitesCategoria.ts (mantenha iguais).
// O local pode estar em até 3 categorias (1 principal + 2 extras) e marcar até 3 subcategorias em cada.
// DESTAQUE (banners, vagas pagas, cupons na vitrine, Em Alta) só na categoria PRINCIPAL; nas extras o local entra só na lista.
// Banco: migration 171 (locais.subcategorias, local_categorias_extra.subcategorias).
export const MAX_CATEGORIAS = 3;
export const MAX_SUBCATEGORIAS_POR_CATEGORIA = 3;
