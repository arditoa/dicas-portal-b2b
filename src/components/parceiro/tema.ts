// Redesenho do Modo parceiro (estilo Apple: lista agrupada, como o app Ajustes do iPhone).
// Só o Modo parceiro usa este tema; o app do público continua com as cores dele.
//
// Claro e fixo por padrão, independente do celular (o app.json fica em "dark" por causa do app do público).
// Escuro só quando a pessoa liga "Tela escura" em Meu espaço (salvo no aparelho, para quem trabalha na porta à noite).
// Para forçar um dos dois num trecho (ex.: prévia), use <ModoTemaParceiro.Provider value="claro|escuro">.
// (A tela de teste /parceiro/_pecas saiu do app: _to_delete/antes-dez-2026/src__app__parceiro___pecas.tsx)
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useSyncExternalStore } from 'react';
import { TextStyle } from 'react-native';

export type CoresParceiro = {
  fundo: string;
  bloco: string;
  texto: string;
  secundario: string;
  separador: string;
  seta: string;
  rosa: string;
  verde: string;
  /** fundo da linha enquanto o dedo está em cima */
  tocando: string;
  /** barra de abas: cápsula, aba ativa e ícone das abas paradas */
  barra: string;
  barraAtiva: string;
  barraIcone: string;
  barraBorda: string;
  barraSombra: string;
  escuro: boolean;
};

export const CORES_CLARO: CoresParceiro = {
  fundo: '#F2F2F7',
  bloco: '#FFFFFF',
  texto: '#000000',
  secundario: '#6E6E73',
  separador: '#E5E5EA',
  seta: '#C4C4C7',
  rosa: '#D0206F',
  verde: '#248A3D',
  tocando: '#D1D1D6',
  barra: 'rgba(255,255,255,0.92)',
  barraAtiva: '#EDEDF0',
  barraIcone: '#1C1C1E',
  barraBorda: 'rgba(0,0,0,0.06)',
  barraSombra: 'rgba(0,0,0,0.12)',
  escuro: false,
};

export const CORES_ESCURO: CoresParceiro = {
  fundo: '#000000',
  bloco: '#1C1C1E',
  texto: '#FFFFFF',
  secundario: '#8E8E93',
  separador: '#38383A',
  seta: '#5A5A5E',
  rosa: '#FF4FA3',
  verde: '#30D158',
  tocando: '#2C2C2E',
  barra: 'rgba(28,28,30,0.92)',
  barraAtiva: '#2C2C2E',
  barraIcone: '#F2F2F7',
  barraBorda: 'rgba(255,255,255,0.08)',
  barraSombra: 'rgba(0,0,0,0.5)',
  escuro: true,
};

/** Fonte do sistema (sem fontFamily): SF no iPhone, Roboto no Android. */
export const TIPO = {
  tituloGrande: { fontSize: 34, lineHeight: 41, fontWeight: '700', letterSpacing: 0.37 },
  numero: { fontSize: 34, lineHeight: 41, fontWeight: '700', letterSpacing: 0.37 },
  texto: { fontSize: 17, lineHeight: 22, letterSpacing: -0.41 },
  textoForte: { fontSize: 17, lineHeight: 22, fontWeight: '600', letterSpacing: -0.41 },
  detalhe: { fontSize: 15, lineHeight: 20, letterSpacing: -0.24 },
  legenda: { fontSize: 13, lineHeight: 18, letterSpacing: -0.08 },
  aba: { fontSize: 10.5, lineHeight: 13, fontWeight: '600' },
} satisfies Record<string, TextStyle>;

/** Medidas comuns (cantos e margens) das peças. */
export const MEDIDA = {
  margem: 16,
  canto: 14,
  cantoIcone: 8,
  icone: 30,
  linhaMin: 50,
};

/** Barra de abas flutuante: medidas usadas na barra e no espaço que as telas reservam no fim. */
export const BARRA = { lateral: 12, fundo: 22, altura: 64, canto: 32 };

export type ModoTema = 'claro' | 'escuro';
/** Força claro/escuro (tela de teste). Sem valor = a escolha "Tela escura" deste aparelho. */
export const ModoTemaParceiro = createContext<ModoTema | null>(null);

// "Tela escura": guardada no aparelho; um valor só para o app todo, e quem usa o hook redesenha quando muda.
const CHAVE_TELA_ESCURA = 'parceiro:telaEscura';
let telaEscura = false;
let leu = false;
let escolheuAntesDeLer = false;
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((f) => f());
const ouvir = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
const ler = () => telaEscura;

function lerDoAparelho() {
  if (leu) return;
  leu = true;
  AsyncStorage.getItem(CHAVE_TELA_ESCURA)
    .then((v) => {
      // Se a pessoa já mexeu no interruptor enquanto lia, vale o que ela escolheu.
      if (escolheuAntesDeLer) return;
      const escuro = v === '1';
      if (escuro !== telaEscura) { telaEscura = escuro; avisar(); }
    })
    .catch(() => {});
}

export function definirTelaEscura(escuro: boolean) {
  escolheuAntesDeLer = true;
  telaEscura = escuro;
  avisar();
  AsyncStorage.setItem(CHAVE_TELA_ESCURA, escuro ? '1' : '0').catch(() => {});
}

/** [ligada, definir] — o interruptor "Tela escura" de Meu espaço. */
export function useTelaEscura(): [boolean, (escuro: boolean) => void] {
  lerDoAparelho();
  return [useSyncExternalStore(ouvir, ler, ler), definirTelaEscura];
}

export function useTemaParceiro(): CoresParceiro {
  const forcado = useContext(ModoTemaParceiro);
  const [escuroSalvo] = useTelaEscura();
  const modo: ModoTema = forcado ?? (escuroSalvo ? 'escuro' : 'claro');
  return modo === 'escuro' ? CORES_ESCURO : CORES_CLARO;
}

/**
 * Espaço que a barra flutuante ocupa no pé da tela (cápsula + distância do fundo + área segura).
 * As abas recebem o valor pelo layout; fora delas (telas empilhadas por cima) é 0.
 * Use no paddingBottom da rolagem: `useEspacoDaBarra() + 16`.
 */
export const EspacoDaBarra = createContext(0);
export const useEspacoDaBarra = () => useContext(EspacoDaBarra);
