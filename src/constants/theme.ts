export const THEME = {
  bg: '#0F0F12',
  surface: '#1A1A22',
  surface2: '#262632',
  card: '#1A1A22',
  border: '#2E2E3D',
  text: '#FFFFFF',
  textDim: '#A0A0B0',
  textFaint: '#606070',
  pink: '#E1306C',
  pinkSoft: '#FF5A8D',
  green: '#3FA772',
  gold: '#C8853C',
  teal: '#3FA0A7',
  violet: '#8A2BE2',
  blue: '#007AFF',
  terracotta: '#E07A5F',
  pill: '#262632',
};

export const COLORS = {
  ...THEME,
  primary: THEME.pink,
  secondary: THEME.pinkSoft,
  background: THEME.bg,
};

export const SPACING = {
  minTouchTarget: 44,
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  pill: 8,
};

export const BADGES = {
  pill: {
    backgroundColor: '#262632',
    color: '#FFFFFF',
  },
};

// Título de seção padrão do app (nov/2026): MAIÚSCULAS, branco, 15/700 com letras um pouco afastadas.
// Usado em "Festas em destaque", "Agenda de hoje", "Roteiros e experiências" e "Dicas úteis sobre o Brasil".
// 09/12/2026 (Andrea): agora no estilo "Últimas lojas" do iFood — frase normal (sem maiúsculas), 20/600, sem espaçamento.
export const TITULO_SECAO = {
  fontSize: 18, // 16/12 (Andrea): 16 ficava quase igual ao "Ver tudo"; 20 tinha ficado grande demais. "Ver tudo" = 14
  fontWeight: '700' as const,
  letterSpacing: -0.1,
  textTransform: 'none' as const,
  // Branco (teste nov/2026). Alternativa testada antes: lilás claro '#D9C9FF'.
  color: '#FFFFFF',
};

export default {
  THEME,
  COLORS,
  SPACING,
  BADGES,
};
