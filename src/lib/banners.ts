// Banners do carrossel (Home e Trip), vindos da tabela `banners_app` (migration 050).
// Regras: só ativos e dentro do prazo (a própria política do banco filtra); cada
// banner escolhe em quais telas aparece; a ordem é sorteada com PESO (quem paga
// ou está em período de destaque tem mais chance de abrir na frente); no máximo 4.
// Se a tabela ainda não existir ou a consulta falhar, devolve `null` e a tela usa a lista antiga do código.
import { useFocusEffect, useRouter } from 'expo-router';
import { createElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking } from 'react-native';

import CartaoCarnaval from '../components/CartaoCarnaval';
import { FaixaCarnavalComJanela } from '../components/publico/FaixaCarnaval';
import type { Anuncio } from '../components/CarrosselAnuncios';
import { useAuth } from './authContext';
import { registrarAviso } from './avisos';
import { useI18n } from './i18n';
import { supabase } from './supabase';

export type BannerDB = {
  id: string;
  chave: string | null;
  tag: string;
  titulo: string;
  cta: string;
  icone: string;
  cor: string;
  logo_url: string | null;
  destino: string;
  telas: string[];
  parceria: 'patrocinio' | 'institucional' | 'proprio';
  peso: number;
  peso_periodo: number | null;
  periodo_inicio: string | null;
  periodo_fim: string | null;
  traducoes: Record<string, { tag?: string; titulo?: string; cta?: string }> | null;
};

const MAX_BANNERS = 4;

// Campanhas de "Quero ser avisada(o)" que o banner pode registrar (destino 'aviso:<chave>').
export const CAMPANHAS_AVISO: { chave: string; rotulo: string }[] = [
  { chave: 'carnaval2027', rotulo: 'Carnaval LGBT+ 2027' },
  { chave: 'brasil2027', rotulo: 'Brasil 2027' },
];
const ROTULO_AVISO: Record<string, string> = Object.fromEntries(CAMPANHAS_AVISO.map((c) => [c.chave, c.rotulo]));

function pesoEfetivo(b: BannerDB, hoje: string): number {
  const dentro = !!b.peso_periodo && !!b.periodo_inicio && !!b.periodo_fim && hoje >= b.periodo_inicio && hoje <= b.periodo_fim;
  return Math.max(1, dentro ? (b.peso_periodo as number) : b.peso);
}

// Sorteio com peso, sem repetir: o primeiro lugar muda a cada abertura.
function ordenarPorPeso(lista: BannerDB[], hoje: string): BannerDB[] {
  const pool = lista.map((b) => ({ b, p: pesoEfetivo(b, hoje) }));
  const saida: BannerDB[] = [];
  while (pool.length > 0 && saida.length < MAX_BANNERS) {
    const total = pool.reduce((s, x) => s + x.p, 0);
    let r = Math.random() * total;
    let i = 0;
    for (; i < pool.length - 1; i++) {
      r -= pool[i].p;
      if (r <= 0) break;
    }
    saida.push(pool[i].b);
    pool.splice(i, 1);
  }
  return saida;
}

const ROTULO_PARCERIA: Record<string, Record<string, string>> = {
  patrocinio: { pt: 'APOIO', en: 'SPONSORED', es: 'PATROCINADO' },
  institucional: { pt: 'PARCEIRO INSTITUCIONAL', en: 'INSTITUTIONAL PARTNER', es: 'SOCIO INSTITUCIONAL' },
};

/** Devolve a lista de anúncios da tela ('home' | 'trip' | 'cat:<slug da categoria>') ou null (usar a lista do código). */
// Rodada 139 — os banners de parceiros/campanhas também podem aparecer nas categorias ('cat:bares', 'cat:festas'…).
export function useAnunciosApp(
  tela: string,
  extras?: { custom?: Record<string, Anuncio['custom']> }
): { anuncios: Anuncio[] | null; aoExibir: (id: string) => void } {
  const router = useRouter();
  const { user } = useAuth();
  const { t, idioma } = useI18n();
  const [banners, setBanners] = useState<BannerDB[] | null>(null);
  const vistos = useRef<Set<string>>(new Set());
  // Recarrega sempre que a tela volta a aparecer: o que a equipe liga/desliga vale sem fechar o app.
  const [versao, setVersao] = useState(0);
  useFocusEffect(useCallback(() => { setVersao((v) => v + 1); }, []));

  useEffect(() => {
    let ativo = true;
    (async () => {
      const { data, error } = await supabase.from('banners_app').select('*');
      if (!ativo) return;
      if (error || !data) {
        setBanners(null);
        return;
      }
      const hoje = new Date().toISOString().slice(0, 10);
      // Conta da equipe enxerga também os desligados (política de admin): o app mostra só o que está no ar.
      const agora = Date.now();
      const noAr = (b: any) => b.ativo !== false && (!b.inicio || new Date(b.inicio).getTime() <= agora) && (!b.fim || new Date(b.fim).getTime() >= agora);
      const daTela = (data as BannerDB[]).filter((b) => (b.telas || []).includes(tela) && noAr(b));
      // Desligado no Modo equipe = some do app (não volta para o banner fixo de exemplo).
      setBanners(daTela.length > 0 ? ordenarPorPeso(daTela, hoje) : []);
    })();
    return () => {
      ativo = false;
    };
  }, [tela, versao]);

  const registrar = useCallback(
    (id: string, tipo: 'exibicao' | 'clique') => {
      // Medição anônima: só banner, tipo e tela.
      supabase.from('banners_eventos').insert({ banner_id: id, tipo, tela }).then(() => {}, () => {});
    },
    [tela]
  );

  const abrir = useCallback(
    (b: BannerDB) => {
      const d = (b.destino || '').trim();
      if (d.startsWith('aviso:')) {
        // 09/12/2026 — "Quero ser avisada(o)" vale para qualquer campanha (aviso:brasil2027, aviso:carnaval2027…).
        const alvo = d.slice(6);
        registrarAviso({
          userId: user?.id,
          alvo,
          alvoLabel: ROTULO_AVISO[alvo] || b.tag || alvo,
          t,
          irParaLogin: () => router.push('/(tabs)/profile'),
        });
      } else if (d.startsWith('http')) {
        Linking.openURL(d).catch(() => {});
      } else if (d.startsWith('local:')) {
        router.push(`/business/${d.slice(6)}` as any);
      } else if (d.startsWith('/')) {
        router.push(d as any);
      }
    },
    [router, user?.id, t]
  );

  const anuncios = useMemo<Anuncio[] | null>(() => {
    if (!banners) return null;
    return banners.map((b) => {
      const tr = (idioma !== 'pt' && b.traducoes?.[idioma]) || {};
      const rotulo = ROTULO_PARCERIA[b.parceria]?.[idioma] || ROTULO_PARCERIA[b.parceria]?.pt;
      return {
        id: b.id,
        chave: b.chave ?? undefined,
        degrade: b.chave === 'museu' ? (['#6D28D9', '#DB2777'] as [string, string]) : undefined,
        tag: tr.tag || b.tag,
        titulo: tr.titulo || b.titulo,
        cta: tr.cta || b.cta,
        icone: (b.icone || 'star') as Anuncio['icone'],
        cor: b.cor || '#7E57C2',
        logoUrl: (b as any).estilo === 'foto' ? undefined : b.logo_url || undefined,
        // Formato do banner (migration 146): 'info' = degradê com ícone/logo; 'foto' = foto no cartão inteiro, dizeres por cima.
        fotoUrl: (b as any).estilo === 'foto' && (b as any).foto_url ? (b as any).foto_url : undefined,
        fotoModo: (b as any).estilo === 'foto' && (b as any).foto_url ? ('fundo' as const) : undefined,
        rotulo,
        // 09/12/2026 — o banner do Carnaval usa cartão próprio: contagem regressiva + "Avise-me" que grava + janela "O que vem por aí".
        custom: b.chave === 'carnaval2027'
          // 14/12/2026 — na Trip, a mesma faixa fina da Home nova (por enquanto só no Expo Go, como a Home nova).
          ? (tela === 'trip'
            ? createElement(FaixaCarnavalComJanela, { semMargem: true, onToque: () => registrar(b.id, 'clique') })
            : createElement(CartaoCarnaval, { onToque: () => registrar(b.id, 'clique'), compacto: tela === 'trip' }))
          : b.chave ? extras?.custom?.[b.chave] : undefined,
        onPress: () => {
          registrar(b.id, 'clique');
          abrir(b);
        },
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [banners, idioma, registrar, abrir, tela]);

  const aoExibir = useCallback(
    (id: string) => {
      if (!banners || !banners.some((b) => b.id === id)) return;
      if (vistos.current.has(id)) return;
      vistos.current.add(id);
      registrar(id, 'exibicao');
    },
    [banners, registrar]
  );

  return { anuncios, aoExibir };
}
