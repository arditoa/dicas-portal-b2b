// Rodada 145 — Início do Modo parceiro (aba 1 de 4: Início · Divulgar · Fidelizar · Meu espaço).
//
//   • Logo, selo "Modo parceiro" logo abaixo e "Ver como cliente" (moldura TelaParceiro).
//   • Saudação pelo horário (Bom dia / Boa tarde / Boa noite) + nome do local.
//   • Cartão "Agora": festa de hoje › próxima festa › subir festa › check-ins de hoje › cupom.
//   • Seus números (7 ou 30 dias): visitas, Instagram, cupons, check-ins e as demais métricas
//     (WhatsApp, rota, telefone, favoritos, banner, festas, Lista VIP), com comparação no período de 7 dias.
//   • Ações rápidas.
//   • ESPAÇO RESERVADO para frases de venda (Plano Fundador, divulgação): ver <ChamadaVenda /> no fim do arquivo.
import LembretesDoInicio from '../../../components/parceiro/LembretesDoInicio';
import AlertasDeAjuda from '../../../components/parceiro/AlertasDeAjuda';
import BannerInstagram from '../../../components/parceiro/BannerInstagram';
import CartaoPostsInstagram from '../../../components/parceiro/CartaoPostsInstagram';
import CartaoSuaSemana from '../../../components/parceiro/CartaoSuaSemana';
import AvisosNoCelular from '../../../components/AvisosNoCelular';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CartaoResumo } from '../../../components/parceiro/CartaoResumo';
import { LinhaLista } from '../../../components/parceiro/LinhaLista';
import { ListaGrupo } from '../../../components/parceiro/ListaGrupo';
import { TelaTema } from '../../../components/parceiro/TelaTema';
import { TIPO, useTemaParceiro } from '../../../components/parceiro/tema';
import { TituloGrande } from '../../../components/parceiro/TituloGrande';
import { useClientesVip } from '../../../lib/clientesVip';
import ConviteCrescer from '../../../components/ConviteCrescer';
import FundoCaixaDegrade from '../../../components/FundoCaixaDegrade';
import { CP, ESP, RAIO, TelaParceiro, TituloSecao } from '../../../components/parceiro/TelaParceiro';
import { NOME_PAPEL, Permissao, recursosDaCategoria, useModoParceiro } from '../../../lib/modoParceiro';
import { abrirItem, IconeFeather, itensDaAba, nivelDoPlano } from '../../../lib/parceiroMenu';
import { festaNaJanelaDaPorta, usePendencias } from '../../../lib/pendencias';
import { comSituacao, useStatusDivulgar } from '../../../lib/statusDivulgar';
import { euVouDoLocal, vao } from '../../../lib/parceiro/publico';
import { supabase } from '../../../lib/supabase';

type Numeros = Record<string, number>;
type Periodo = 7 | 30;
type Festa = { id: string; titulo: string; data_inicio: string; data_fim: string | null; status: string; listas_vip: { id: string }[] | null };
type Lista = { aguardando: number; aprovados: number; entraram: number; pessoasEntraram: number };
type Agora = {
  icone: IconeFeather; cores: [string, string]; rotulo: string; titulo: string; detalhe?: string;
  botoes: { titulo: string; chave: string; rota?: string; principal?: boolean }[];
};
type Metrica = { chave: string; rotulo: string; icone: IconeFeather; cores?: [string, string] };

const NOME_PLANO: Record<string, string> = { fundador: 'Fundador', premium: 'Premium', intermediario: 'Intermediário' };
const VAZIA: Lista = { aguardando: 0, aprovados: 0, entraram: 0, pessoasEntraram: 0 };

const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const diaHora = (iso: string) =>
  `${new Date(iso).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '')} · ${hora(iso)}`;
// Festa de hoje = janela do banco (12h antes do início até 12h depois do fim), igual à porta.
// "Festa de hoje" no Início: começou há no máximo 24h e ainda não acabou (sem fim: 8h de festa), ou começa hoje.
// (A janela da porta é mais larga — 12h antes/depois — e uma festa com data de fim errada parecia "acontecendo agora" dias depois.)
const diaBR = (ms: number) => new Date(ms - 3 * 3600e3).toISOString().slice(0, 10);
const acontecendoAgora = (f: Festa, agora: number) => {
  const ini = new Date(f.data_inicio).getTime();
  const fim = f.data_fim ? new Date(f.data_fim).getTime() : ini + 8 * 3600e3;
  return ini <= agora && agora <= fim && agora - ini <= 24 * 3600e3;
};
const ehDeHoje = (f: Festa, agora: number) =>
  festaNaJanelaDaPorta(f.data_inicio, f.data_fim, agora) &&
  (acontecendoAgora(f, agora) || (new Date(f.data_inicio).getTime() > agora && diaBR(new Date(f.data_inicio).getTime()) === diaBR(agora)));

async function analytics(localId: string, inicio: Date, fim: Date): Promise<Numeros> {
  const { data, error } = await supabase.rpc('resumo_analytics_local', {
    p_local_id: localId, p_inicio: inicio.toISOString(), p_fim: fim.toISOString(),
  });
  if (error) throw error;
  const n: Numeros = {};
  for (const l of (data as { tipo: string; total: number }[]) || []) n[l.tipo] = Number(l.total);
  return n;
}

export default function InicioParceiro() {
  const router = useRouter();
  const { localAtivo, pode, recarregar } = useModoParceiro();
  const [periodo, setPeriodo] = useState<Periodo>(7);
  const [atual, setAtual] = useState<Numeros | null>(null);
  const [anterior, setAnterior] = useState<Numeros | null>(null);
  const [festas, setFestas] = useState<Festa[]>([]);
  const [listas, setListas] = useState<Record<string, Lista>>({});
  const [checkinsHoje, setCheckinsHoje] = useState<number | null>(null);
  const [vaoPorFesta, setVaoPorFesta] = useState<Record<string, number>>({}); // "Eu vou" (migração 113)
  const [carregando, setCarregando] = useState(false);
  const [maisNumeros, setMaisNumeros] = useState(false);
  // Lousa fechada por padrão (Início mais limpo): mostra só o que falta; toca para abrir tudo.
  const [lousaAberta, setLousaAberta] = useState(false);
  const [atualizando, setAtualizando] = useState(false);
  const pend = usePendencias(localAtivo, pode);
  const st = useStatusDivulgar(localAtivo, pode);
  const c = useTemaParceiro();
  // dez/2026 (A3) — aniversariantes da semana (só dia/mês de quem autorizou: clientes_vip_do_local) e dias com agenda.
  const clientesVip = useClientesVip(pode('resultados') ? localAtivo?.local_id : undefined);
  const recarregarClientes = clientesVip.recarregar;
  const [diasAgenda, setDiasAgenda] = useState<number | null>(null);

  const localId = localAtivo?.local_id;
  const categoria = localAtivo?.categoria ?? '';
  const podeRes = pode('resultados');
  const podeFestas = pode('festa') || pode('porta') || pode('lista_vip');
  const podeCheck = pode('checkins');
  const podeSubirFesta = pode('festa');

  const carregar = useCallback(async () => {
    if (!localId) return;
    setCarregando(true);
    const r = recursosDaCategoria(categoria);
    const agora = new Date();
    const ini = new Date(agora.getTime() - periodo * 864e5);
    const iniAnt = new Date(agora.getTime() - 2 * periodo * 864e5);
    const atualN: Numeros = {};
    const antN: Numeros = {};
    const tarefas: Promise<void>[] = [];

    if (podeRes) {
      tarefas.push((async () => {
        try {
          const [a, b] = await Promise.all([analytics(localId, ini, agora), analytics(localId, iniAnt, ini)]);
          Object.assign(atualN, a);
          Object.assign(antN, b);
        } catch (err: any) { console.warn('[parceiro] analytics:', err?.message); }
      })());
    }

    if (podeCheck && r.checkins) {
      tarefas.push((async () => {
        // checkins_do_local devolve até 31 dias (e 300 linhas): no período de 30 dias não há comparação.
        const dias = Math.min(31, periodo * 2);
        const { data, error } = await supabase.rpc('checkins_do_local', { p_local_id: localId, p_dias: dias });
        if (error) return;
        const linhas = ((data as { criado_em: string; situacao: string }[]) || []).filter((c) => c.situacao !== 'cancelado');
        const t = (c: { criado_em: string }) => new Date(c.criado_em).getTime();
        atualN.checkins = linhas.filter((c) => t(c) >= ini.getTime()).length;
        if (periodo === 7) antN.checkins = linhas.filter((c) => t(c) >= iniAnt.getTime() && t(c) < ini.getTime()).length;
        const inicioDia = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()).getTime();
        setCheckinsHoje(linhas.filter((c) => t(c) >= inicioDia).length);
      })());
    }

    if (podeFestas && r.eventos) {
      tarefas.push((async () => {
        // Pedidos de Lista VIP no período (todas as festas do local).
        const { data: sol } = await supabase
          .from('listas_vip_solicitacoes')
          .select('status, acompanhantes, created_at, listas_vip!inner(eventos!inner(local_id))')
          .eq('listas_vip.eventos.local_id', localId)
          .gte('created_at', iniAnt.toISOString());
        for (const x of (sol as unknown as { status: string; acompanhantes: number; created_at: string }[]) || []) {
          const alvo = new Date(x.created_at).getTime() >= ini.getTime() ? atualN : antN;
          alvo.lista_pedidos = (alvo.lista_pedidos || 0) + 1;
          if (x.status === 'check_in') alvo.lista_entraram = (alvo.lista_entraram || 0) + 1 + (x.acompanhantes || 0);
        }

        // Festas de hoje e dos próximos 7 dias (cartão "Agora").
        const { data, error } = await supabase
          .from('eventos')
          .select('id, titulo, data_inicio, data_fim, status, listas_vip(id)')
          .eq('local_id', localId)
          .neq('status', 'cancelado')
          .gte('data_inicio', new Date(agora.getTime() - 3 * 864e5).toISOString()) // festa longa ainda na janela de 12h após o fim
          .lte('data_inicio', new Date(agora.getTime() + 7 * 864e5).toISOString())
          .order('data_inicio', { ascending: true })
          .limit(20);
        if (error) return;
        const fs = (data as unknown as Festa[]) || [];
        setFestas(fs);
        const ids = fs.flatMap((f) => (f.listas_vip || []).map((l) => l.id));
        if (!ids.length) { setListas({}); return; }
        const { data: ped } = await supabase.from('listas_vip_solicitacoes').select('lista_vip_id, status, acompanhantes').in('lista_vip_id', ids);
        const por: Record<string, Lista> = {};
        for (const p of (ped as { lista_vip_id: string; status: string; acompanhantes: number }[]) || []) {
          const l = (por[p.lista_vip_id] ||= { ...VAZIA });
          if (p.status === 'solicitada') l.aguardando++;
          if (p.status === 'aprovada' || p.status === 'check_in') l.aprovados++;
          if (p.status === 'check_in') { l.entraram++; l.pessoasEntraram += 1 + (p.acompanhantes || 0); }
        }
        setListas(por);
      })());
    }

    if (podeSubirFesta && r.agenda) {
      tarefas.push((async () => {
        const seg = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - ((agora.getDay() + 6) % 7));
        const ch = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const dias = Array.from({ length: 7 }, (_, k) => new Date(seg.getFullYear(), seg.getMonth(), seg.getDate() + k));
        const { data, error } = await supabase.from('agenda_semanal').select('dia_semana, data, tipo, ativo').eq('local_id', localId);
        if (error) { setDiasAgenda(null); return; }
        const linhas = ((data as { dia_semana: number | null; data: string | null; tipo: string | null; ativo: boolean | null }[]) || []).filter((l) => l.ativo !== false);
        if (linhas.some((l) => l.tipo === 'semana' && l.data === ch(seg))) { setDiasAgenda(7); return; }
        setDiasAgenda(dias.filter((d) => linhas.some((l) => l.tipo !== 'semana' && (l.data ? l.data === ch(d) : l.dia_semana === d.getDay()))).length);
      })());
    }

    if (podeFestas || podeRes) {
      tarefas.push((async () => {
        const x = await euVouDoLocal(localId);
        if (!x) return;
        setVaoPorFesta(x.porEvento);
        if (x.total) atualN.eu_vou = x.total;
      })());
    }

    await Promise.all(tarefas);
    setAtual(atualN);
    setAnterior(antN);
    setCarregando(false);
  }, [localId, categoria, periodo, podeRes, podeFestas, podeCheck, podeSubirFesta]);

  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));

  if (!localAtivo) return null;
  const r = recursosDaCategoria(localAtivo.categoria);
  const ehFesta = localAtivo.categoria === 'eventos';
  const p = (x: Permissao) => pode(x);
  const plano = localAtivo.plano_comercial ? NOME_PLANO[localAtivo.plano_comercial] : undefined;

  // ---------- cartão "Agora" ----------
  const soma = (f: Festa): Lista =>
    (f.listas_vip || []).reduce<Lista>((acc, l) => {
      const x = listas[l.id];
      return x ? { aguardando: acc.aguardando + x.aguardando, aprovados: acc.aprovados + x.aprovados, entraram: acc.entraram + x.entraram, pessoasEntraram: acc.pessoasEntraram + x.pessoasEntraram } : acc;
    }, { ...VAZIA });
  const agoraMs = Date.now();
  const festaHoje = festas.find((f) => f.status === 'aprovado' && ehDeHoje(f, agoraMs));
  const proxima = festas.find((f) => new Date(f.data_inicio).getTime() > agoraMs && f !== festaHoje);
  let agora: Agora | null = null;
  // Festa de hoje SEM Lista VIP não precisa de cartão próprio: aparece em "No ar agora".
  if (festaHoje && (festaHoje.listas_vip || []).length > 0) {
    const l = soma(festaHoje);
    const temLista = (festaHoje.listas_vip || []).length > 0;
    agora = {
      icone: 'zap', cores: ['#C2185B', '#6A1B9A'],
      rotulo: acontecendoAgora(festaHoje, agoraMs) ? 'Acontecendo agora' : 'Hoje tem festa',
      titulo: `${festaHoje.titulo} · ${hora(festaHoje.data_inicio)}`,
      detalhe: (temLista ? `${l.entraram} entraram (${l.pessoasEntraram} pessoas) · ${l.aprovados} aprovados · ${l.aguardando} esperando` : 'Sem Lista VIP nesta festa')
        + (vaoPorFesta[festaHoje.id] ? ` · ${vao(vaoPorFesta[festaHoje.id])} pelo app` : ''),
      botoes: [
        ...(p('porta') && temLista ? [{ titulo: 'Abrir a porta', chave: 'porta', rota: '/parceiro/aprovacoes', principal: true }] : []),
        ...(p('lista_vip') && l.aguardando > 0 ? [{ titulo: `Aprovar ${l.aguardando}`, chave: 'lista', rota: '/parceiro/aprovacoes' }] : []),
      ],
    };
  } else if (!festaHoje && proxima) {
    const l = soma(proxima);
    const temLista = (proxima.listas_vip || []).length > 0;
    agora = {
      icone: 'calendar', cores: ['#4A1C8C', '#1F3A93'],
      rotulo: proxima.status === 'aprovado' ? 'Próxima festa' : 'Próxima festa · em aprovação',
      titulo: proxima.titulo,
      detalhe: `${diaHora(proxima.data_inicio)}${temLista ? ` · ${l.aguardando + l.aprovados} pedidos na lista` : ''}${vaoPorFesta[proxima.id] ? ` · ${vao(vaoPorFesta[proxima.id])}` : ''}`,
      botoes: [
        ...(p('lista_vip') && l.aguardando > 0 ? [{ titulo: `Aprovar ${l.aguardando}`, chave: 'lista', rota: '/parceiro/aprovacoes', principal: true }] : []),
        ...(p('festa') ? [{ titulo: 'Editar festa', chave: 'eventos', rota: `/parceiro/festa-editar?id=${proxima.id}` }] : []),
      ],
    };
  } else if (r.eventos && p('festa') && ehFesta) {
    agora = {
      icone: 'plus-circle', cores: ['#4A1C8C', '#C2185B'], rotulo: 'Nenhuma festa nos próximos 7 dias',
      titulo: 'Suba a próxima festa', detalhe: 'Com flyer, data e público. Aparece em Eventos depois da aprovação.',
      botoes: [{ titulo: 'Subir festa', chave: 'festa', rota: '/parceiro/festa-editar', principal: true }],
    };
  }

  // ---------- métricas (só as que valem para a categoria e o acesso) ----------
  const grandes: Metrica[] = [];
  const pequenas: Metrica[] = [];
  if (podeRes) {
    grandes.push({ chave: 'visualizacao_perfil', rotulo: 'Visitas à página', icone: 'eye', cores: ['#E1306C', '#9B3CFF'] });
    grandes.push({ chave: 'clique_instagram', rotulo: 'Cliques no Instagram', icone: 'instagram', cores: ['#7E57C2', '#3F51B5'] });
    if (r.cupom !== false) grandes.push({ chave: 'clique_cupom', rotulo: 'Cliques em cupom', icone: 'tag', cores: ['#F2A900', '#D2551A'] });
  }
  if (podeCheck && r.checkins) grandes.push({ chave: 'checkins', rotulo: 'Check-ins', icone: 'check-circle', cores: ['#1B9E5F', '#1F6F93'] });
  if (podeFestas && r.listaVip) {
    grandes.push({ chave: 'lista_pedidos', rotulo: 'Pedidos de Lista VIP', icone: 'users', cores: ['#6A1B9A', '#C2185B'] });
    pequenas.push({ chave: 'lista_entraram', rotulo: 'Entraram pela lista', icone: 'log-in' });
  }
  // "Eu vou": quantas pessoas marcaram nas festas e na agenda que ainda vão acontecer (sem comparação).
  if ((podeFestas || podeRes) && (atual?.eu_vou ?? 0) > 0) pequenas.unshift({ chave: 'eu_vou', rotulo: 'Marcaram "Eu vou"', icone: 'users' });
  if (podeRes) {
    pequenas.push(
      { chave: 'clique_whatsapp', rotulo: 'WhatsApp', icone: 'message-circle' },
      { chave: 'clique_rota', rotulo: 'Pediram a rota', icone: 'map-pin' },
      { chave: 'clique_telefone', rotulo: 'Ligações', icone: 'phone' },
      { chave: 'favoritou', rotulo: 'Salvaram o local', icone: 'heart' },
    );
    if (!ehFesta) pequenas.push({ chave: 'visualizacao_banner', rotulo: 'Banner visto', icone: 'image' }, { chave: 'clique_banner', rotulo: 'Cliques no banner', icone: 'mouse-pointer' });
    if (r.eventos) pequenas.push({ chave: 'visualizacao_festa', rotulo: 'Festas vistas', icone: 'star' }, { chave: 'clique_ingresso', rotulo: 'Cliques no ingresso', icone: 'credit-card' });
  }

  const variacao = (chave: string): { txt: string; d: number } | null => {
    if (periodo !== 7 || chave === 'eu_vou') return null;
    const v = atual?.[chave] ?? 0;
    const a = anterior?.[chave];
    if (a === undefined && !v) return null;
    if (!v && !a) return null;
    const d = v - (a ?? 0);
    return { d, txt: d > 0 ? `▲ ${d}` : d < 0 ? `▼ ${Math.abs(d)}` : '= igual' };
  };
  const corVar = (d: number) => (d > 0 ? '#5BD69A' : d < 0 ? '#FF8A8A' : CP.dim);
  const destaque = grandes[0];
  const outrasGrandes = grandes.slice(1);
  const pequenasVisiveis = maisNumeros ? pequenas : pequenas.slice(0, 4);
  const tudoZero = !!atual && [...grandes, ...pequenas].every((m) => !atual[m.chave]);
  const nivel = nivelDoPlano(localAtivo.plano_comercial);
  const visitas = atual?.visualizacao_perfil ?? 0;
  const varVisitas = variacao('visualizacao_perfil');

  // Atalhos = só o que a casa SOBE na semana, todos do mesmo tamanho numa linha.
  // Festa em destaque fica na aba Divulgar (é compra/cota do plano, não tarefa da semana).
  // Rodada 148 — Festa logo depois da agenda: é grátis em todos os planos. Os pagos (cupom, banner, reservas) vêm depois.
  const ORDEM = ['agenda', 'festa', 'cupons', 'banner', 'reservas'];
  const rapidas = comSituacao([...itensDaAba('divulgar', localAtivo, pode), ...itensDaAba('espaco', localAtivo, pode).filter((i) => i.chave === 'reservas')], st)
    .filter((i) => ORDEM.includes(i.chave))
    .sort((a, b) => ORDEM.indexOf(a.chave) - ORDEM.indexOf(b.chave));
  // ---------- Lousa da semana: cada linha = o que subir, como está e o botão do próximo passo ----------
  type LinhaLousa = { item: (typeof rapidas)[number]; titulo: string; situacao: string; tom: 'ok' | 'alerta' | 'neutro'; acao: string; aoTocar?: () => void };
  // Cada ação da lousa vira um ícone (o texto fica só para leitor de tela).
  const ICONE_ACAO: Record<string, IconeFeather> = {
    Subir: 'upload', Criar: 'plus', Nova: 'plus', Ver: 'eye', Trocar: 'refresh-cw', Confirmar: 'check',
    Ajustar: 'sliders', Ligar: 'power', Liberar: 'unlock', Abrir: 'chevron-right',
  };
  const lousa: LinhaLousa[] = rapidas.map((it) => {
    const s = it.seloTom ? { txt: it.selo || '', tom: it.seloTom } : null;
    if (it.bloqueado) return { item: it, titulo: it.titulo, situacao: it.selo || 'Planos pagos', tom: 'neutro', acao: 'Liberar' };
    switch (it.chave) {
      case 'agenda':
        return { item: it, titulo: 'Agenda da semana', situacao: s?.txt || 'Programação de cada dia', tom: s?.tom || 'neutro', acao: s?.tom === 'ok' ? 'Ver' : 'Subir' };
      case 'cupons':
        // "Novo cupom": liberado → abre direto a criação; senão, a lista (mostra quando libera).
        return {
          item: it, titulo: 'Cupom', situacao: s?.txt || 'Na página da casa', tom: s?.tom || 'neutro', acao: s?.tom === 'ok' ? 'Criar' : 'Ver',
          aoTocar: s?.tom === 'ok' ? () => router.push('/parceiro/cupom-editar') : undefined,
        };
      case 'banner':
        return { item: it, titulo: 'Banner', situacao: s?.txt || 'Na Home e na categoria', tom: s?.tom || 'neutro', acao: 'Trocar' };
      case 'festa': {
        const f = festaHoje || proxima;
        return {
          item: it, titulo: 'Festa', acao: 'Nova',
          situacao: festaHoje ? `Hoje: ${festaHoje.titulo}` : proxima ? `Próxima: ${diaHora(proxima.data_inicio)}` : 'Nenhuma nos próximos 7 dias',
          tom: f ? 'ok' : ehFesta ? 'alerta' : 'neutro',
        };
      }
      case 'reservas': {
        const h = st.reservasHoje;
        if (h && (h.confirmadas || h.aguardando)) {
          return {
            item: it, titulo: 'Reservas de hoje', acao: h.aguardando ? 'Confirmar' : 'Ver',
            situacao: `${h.confirmadas} confirmada${h.confirmadas === 1 ? '' : 's'}${h.aguardando ? ` · ${h.aguardando} esperando` : ''}`,
            tom: h.aguardando ? 'alerta' : 'ok',
            aoTocar: h.aguardando ? () => router.push('/parceiro/aprovacoes') : undefined,
          };
        }
        return { item: it, titulo: 'Reservas', situacao: s?.txt || 'Botão na página da casa', tom: s?.tom || 'neutro', acao: s?.tom === 'ok' ? 'Ajustar' : 'Ligar' };
      }
      default:
        return { item: it, titulo: it.titulo, situacao: it.sub, tom: 'neutro', acao: 'Abrir' };
    }
  });
  const emDia = lousa.filter((l) => l.tom === 'ok').length;

  const atualizar = async () => {
    setAtualizando(true);
    await recarregar();
    await Promise.all([carregar(), pend.recarregar(), st.recarregar(), recarregarClientes()]);
    setAtualizando(false);
  };

  // ---------- dez/2026 (A3): linhas do Início no estilo Apple ----------
  const linhaDe = (chave: string) => lousa.find((l) => l.item.chave === chave);
  const lFesta = linhaDe('festa');
  const lAgenda = linhaDe('agenda');
  const lBanner = linhaDe('banner');
  const lCupom = linhaDe('cupons');
  const lReservas = linhaDe('reservas');
  const tocarLinha = (l: (typeof lousa)[number]) => (l.aoTocar ? l.aoTocar() : abrirItem(router, l.item, localAtivo.nome));
  const detalheAgenda = diasAgenda == null ? lAgenda?.situacao : diasAgenda > 0 ? `${diasAgenda} ${diasAgenda === 1 ? 'dia' : 'dias'}` : 'Falta esta semana';
  const podeOperar = p('porta') || p('lista_vip') || p('checkins');
  const festaHojeLista = festaHoje && (festaHoje.listas_vip || []).length > 0 ? soma(festaHoje) : null;
  const detalhePorta = festaHojeLista ? `${festaHojeLista.entraram} entraram` : checkinsHoje != null ? `${checkinsHoje} check-in${checkinsHoje === 1 ? '' : 's'} hoje` : undefined;
  const aniversariosSemana = podeRes ? clientesVip.aniversariantes.filter((c) => (c.dias_para_aniversario ?? 99) <= 7).length : null;
  const statusResumo = pend.total > 0
    ? { texto: `${pend.total} ${pend.total > 1 ? 'coisas esperando' : 'coisa esperando'} você`, tom: 'alerta' as const }
    : { texto: 'Nada esperando resposta', tom: 'ok' as const };
  const todasMetricas = [...grandes, ...pequenas].filter((m) => m.chave !== 'visualizacao_perfil');

  return (
    <TelaTema atualizando={atualizando} aoAtualizar={atualizar}>
      <TituloGrande
        titulo="Início"
        direita={
          localAtivo.papel !== 'porta_pin' ? (
            <Pressable onPress={() => router.push('/parceiro/lembretes' as any)} style={({ pressed }) => [i.sino, { backgroundColor: c.bloco }, pressed && { opacity: 0.6 }]} accessibilityRole="button" accessibilityLabel="Avisos e lembretes">
              <Feather name="bell" size={18} color={c.texto} />
            </Pressable>
          ) : undefined
        }
      />

      {/* Acima de tudo, quando existirem: "Me ajuda aqui" (migração 136), convite do plano, lembretes e "Ligue os avisos" */}
      <AlertasDeAjuda localId={localId} />
      {localAtivo.papel !== 'porta_pin' && <BannerInstagram localId={localId} />}
      {localAtivo.papel !== 'porta_pin' && pode('festa') && <CartaoSuaSemana localId={localId} categoria={categoria} c={c} />}
      {localAtivo.papel !== 'porta_pin' && pode('festa') && <CartaoPostsInstagram localId={localId} categoria={categoria} c={c} />}
      <ConviteCrescer local={localAtivo} />
      <LembretesDoInicio />
      {localAtivo.papel !== 'porta_pin' && (
        <AvisosNoCelular para="casa" cores={{ card: c.bloco, borda: c.separador, texto: c.texto, dim: c.secundario, destaque: c.rosa }} />
      )}

      {/* Resumo: visitas na página (quem vê os resultados) e o que espera resposta (leva a Aprovações) */}
      <View style={{ marginTop: 8 }}>
        <CartaoResumo
          legenda={podeRes ? `Últimos ${periodo} dias` : 'Agora'}
          numero={podeRes ? visitas : pend.total}
          texto={podeRes ? 'visitas na sua página' : 'esperando resposta'}
          status={statusResumo}
          onPress={pend.total > 0 ? () => router.push('/parceiro/aprovacoes') : undefined}
        />
      </View>
      {localAtivo.papel === 'porta_pin' && !!localAtivo.expira_em && (
        <Text style={[TIPO.legenda, i.nota, { color: c.secundario }]}>Acesso da porta até {hora(localAtivo.expira_em)}.</Text>
      )}
      {localAtivo.papel === 'dono' && nivel !== 'premium' && pend.total === 0 && (
        <Pressable onPress={() => router.push('/parceiro/divulgar')} accessibilityRole="link" style={i.dica}>
          <Text style={[TIPO.legenda, { color: c.rosa }]}>Apareça na Home com banner e cupons ›</Text>
        </Pressable>
      )}

      {/* Esta semana: o que a casa sobe (regras e cadeados de sempre) */}
      {(lFesta || lAgenda || lBanner || lCupom || lReservas) && (
        <ListaGrupo titulo="Esta semana">
          {lFesta ? <LinhaLista icone="plus" corIcone={c.rosa} nome="Subir festa" detalhe={lFesta.situacao} bloqueado={lFesta.item.bloqueado} onPress={() => abrirItem(router, lFesta.item, localAtivo.nome)} /> : null}
          {lAgenda ? <LinhaLista icone="calendar" corIcone="#FF2D55" nome="Agenda da semana" detalhe={detalheAgenda} bloqueado={lAgenda.item.bloqueado} onPress={() => tocarLinha(lAgenda)} /> : null}
          {lBanner ? <LinhaLista icone="image" corIcone="#AF52DE" nome="Mudar banner" detalhe={lBanner.situacao} bloqueado={lBanner.item.bloqueado} onPress={() => tocarLinha(lBanner)} /> : null}
          {lCupom ? <LinhaLista icone="tag" corIcone="#34C759" nome="Novo cupom" detalhe={lCupom.situacao} bloqueado={lCupom.item.bloqueado} onPress={() => tocarLinha(lCupom)} /> : null}
          {lReservas ? <LinhaLista icone="bookmark" corIcone="#5856D6" nome={lReservas.titulo} detalhe={lReservas.situacao} bloqueado={lReservas.item.bloqueado} onPress={() => tocarLinha(lReservas)} /> : null}
        </ListaGrupo>
      )}

      {/* Hoje na casa */}
      {(podeOperar || aniversariosSemana != null) && (
        <ListaGrupo titulo="Hoje na casa">
          {podeOperar ? (
            <LinhaLista
              icone="maximize"
              corIcone="#5E5CE6"
              nome="Porta e check-in"
              detalhe={festaHoje ? `${festaHoje.titulo} · ${detalhePorta || hora(festaHoje.data_inicio)}` : detalhePorta}
              onPress={() => router.push('/parceiro/aprovacoes')}
            />
          ) : null}
          {aniversariosSemana != null ? (
            <LinhaLista
              icone="gift"
              corIcone="#FF9500"
              nome="Aniversariantes da semana"
              valor={aniversariosSemana}
              onPress={() => router.push({ pathname: '/parceiro/clientes', params: { filtro: 'aniversario' } })}
            />
          ) : null}
          <LinhaLista icone="radio" corIcone="#32ADE6" nome="No ar agora" detalhe={festaHoje ? (acontecendoAgora(festaHoje, agoraMs) ? 'Festa acontecendo' : 'Festa hoje') : undefined} onPress={() => router.push('/parceiro/no-ar' as any)} />
          {!!proxima && !festaHoje && p('festa') ? (
            <LinhaLista icone="calendar" corIcone="#8E8E93" nome="Próxima festa" detalhe={`${proxima.titulo} · ${diaHora(proxima.data_inicio)}`} onPress={() => router.push(`/parceiro/festa-editar?id=${proxima.id}` as any)} />
          ) : null}
        </ListaGrupo>
      )}

      {/* Seus números (resultados): os mesmos de antes, em lista; 7 ou 30 dias */}
      {todasMetricas.length > 0 && (
        <ListaGrupo
          titulo={`Seus números · ${periodo} dias`}
          explicacao={tudoZero ? 'Os números começam a contar quando o público abre sua página, salva o local ou pede a Lista VIP.' : periodo === 7 ? 'Setas: comparação com a semana anterior.' : undefined}
        >
          {(maisNumeros ? todasMetricas : todasMetricas.slice(0, 5)).map((m) => {
            const v = variacao(m.chave);
            return <LinhaLista key={m.chave} icone={m.icone} corIcone={m.cores?.[0] || '#8E8E93'} nome={m.rotulo} detalhe={v ? v.txt : undefined} valor={carregando && !atual ? '…' : atual?.[m.chave] ?? 0} />;
          })}
          {todasMetricas.length > 5 ? (
            <LinhaLista nome={maisNumeros ? 'Ver menos' : `Ver mais ${todasMetricas.length - 5} números`} corNome={c.rosa} semSeta onPress={() => setMaisNumeros((x) => !x)} />
          ) : null}
          <LinhaLista nome={periodo === 7 ? 'Ver últimos 30 dias' : 'Ver últimos 7 dias'} corNome={c.rosa} semSeta onPress={() => setPeriodo(periodo === 7 ? 30 : 7)} />
        </ListaGrupo>
      )}
    </TelaTema>
  );
}

const i = StyleSheet.create({
  sino: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  nota: { marginTop: 7, marginHorizontal: 16 },
  dica: { minHeight: 44, justifyContent: 'center', marginHorizontal: 16 },
});

// Faixa de mensagem quando não há pendências. Hoje mostra a saudação; é aqui que entram as
// mensagens da equipe Dicas (Plano Fundador, divulgação de festas…), sem preço e sem pagamento no app.
const GIZ = '#EEF3EF'; // cor do giz na lousa
const ROTULO_CURTO: Record<string, string> = {
  festa: 'Nova festa', agenda: 'Agenda da semana', banner: 'Banner', cupons: 'Novo cupom', destaque_festa: 'Festa em destaque', eventos: 'Minhas festas',
};
function ChamadaVenda({ titulo, sub, dica, aoTocarDica }: { titulo: string; sub: string; dica: string | null; aoTocarDica: () => void }) {
  return (
    <View style={e.msgCaixa}>
      <View style={e.msgLinha}>
        <View style={[e.msgIcone, { backgroundColor: '#14301F' }]}><Feather name="check" size={18} color="#4CAF7D" /></View>
        <View style={{ flex: 1 }}>
          <Text style={e.msgTitulo} numberOfLines={1}>{titulo}</Text>
          <Text style={e.msgSub} numberOfLines={2}>{sub}</Text>
        </View>
      </View>
      {!!dica && (
        <TouchableOpacity style={e.msgDica} onPress={aoTocarDica} accessibilityRole="button">
          <Feather name="trending-up" size={14} color={CP.rosa} />
          <Text style={e.msgDicaTxt}>{dica}</Text>
          <Feather name="chevron-right" size={16} color={CP.rosa} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const e = StyleSheet.create({
  msg: {
    marginTop: ESP.m, backgroundColor: CP.card, borderColor: CP.borda, borderWidth: 1, borderRadius: RAIO.m,
    paddingHorizontal: ESP.m, paddingVertical: ESP.m, minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: ESP.m,
  },
  msgCaixa: { marginTop: ESP.m, backgroundColor: CP.card, borderColor: CP.borda, borderWidth: 1, borderRadius: RAIO.m, padding: ESP.m },
  msgLinha: { flexDirection: 'row', alignItems: 'center', gap: ESP.m },
  msgDica: {
    flexDirection: 'row', alignItems: 'center', gap: ESP.s, marginTop: ESP.m, paddingTop: ESP.m,
    borderTopColor: CP.borda, borderTopWidth: StyleSheet.hairlineWidth,
  },
  msgDicaTxt: { flex: 1, color: CP.rosa, fontSize: 12, fontWeight: '800' },
  msgAlerta: { backgroundColor: '#3A1424', borderColor: '#7A2348' },
  msgIcone: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  msgNum: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  msgTitulo: { color: CP.texto, fontSize: 14, fontWeight: '700' },
  msgSub: { color: CP.dim, fontSize: 12, marginTop: 1 },

  agora: {
    flexDirection: 'row', alignItems: 'center', gap: ESP.m, borderRadius: RAIO.m, overflow: 'hidden',
    paddingHorizontal: 14, paddingVertical: 14, marginTop: ESP.s, backgroundColor: CP.card,
  },
  agoraTopo: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  agoraRotulo: { color: 'rgba(255,255,255,0.9)', fontSize: 10, fontWeight: '800', letterSpacing: 1.1, textTransform: 'uppercase' },
  agoraTitulo: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', marginTop: 3 },
  agoraDetalhe: { color: 'rgba(255,255,255,0.85)', fontSize: 12, lineHeight: 16, marginTop: 2 },
  agoraBotao: { backgroundColor: '#FFFFFF', borderRadius: RAIO.s, paddingHorizontal: ESP.m, minHeight: 40, justifyContent: 'center' },
  agoraBotaoTexto: { color: '#1A0F1F', fontSize: 13, fontWeight: '800' },

  atalhos: { flexDirection: 'row', gap: ESP.s },
  atalho: { flex: 1, borderRadius: RAIO.m, borderWidth: 1, paddingVertical: ESP.m, paddingHorizontal: 6, minHeight: 96, alignItems: 'center' },
  atalhoIcone: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  atalhoTxt: { color: CP.texto, fontSize: 12, fontWeight: '800', marginTop: ESP.s, lineHeight: 15, textAlign: 'center' },
  atalhoSit: { fontSize: 10, fontWeight: '700', marginTop: 3, textAlign: 'center' },
  atalhoCadeado: { position: 'absolute', top: ESP.s, right: ESP.s, width: 20, height: 20, borderRadius: 10, backgroundColor: '#3A3950', alignItems: 'center', justifyContent: 'center' },

  // Lousa: fundo verde-ardósia escuro, letras cor de giz, riscos tracejados entre as linhas.
  lousa: { marginTop: ESP.xl, backgroundColor: '#17201C', borderColor: '#2C3A33', borderWidth: 1, borderRadius: RAIO.m, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 },
  lousaTopo: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  lousaTitulo: { flex: 1, color: GIZ, fontSize: 12, fontWeight: '800', letterSpacing: 1.6, textTransform: 'uppercase' },
  lousaConta: { color: '#9FB0A6', fontSize: 11, fontWeight: '700' },
  lousaLinha: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8 },
  lousaRisco: { borderTopWidth: 1, borderStyle: 'dashed', borderTopColor: '#34443C' },
  lousaMarca: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  lousaItem: { color: GIZ, fontSize: 15, fontWeight: '700' },
  lousaFeito: { color: '#C7D3CB' },
  lousaSit: { fontSize: 12, fontWeight: '600', marginTop: 1 },
  lousaAcao: { borderWidth: 1, borderColor: '#5B6E63', width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  lousaAcaoTxt: { color: GIZ, fontSize: 12, fontWeight: '800' },

  periodo: { flexDirection: 'row', backgroundColor: CP.card, borderRadius: 14, padding: 2, borderColor: CP.borda, borderWidth: 1 },
  periodoBotao: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  periodoAtivo: { backgroundColor: CP.rosa },
  periodoTexto: { color: CP.dim, fontSize: 11, fontWeight: '700' },

  // 1 número em destaque (degradê) + caixas iguais escuras + lista compacta com "ver mais"
  destaque: { flexDirection: 'row', alignItems: 'center', borderRadius: RAIO.m, overflow: 'hidden', padding: ESP.l, minHeight: 100, backgroundColor: CP.card },
  destaqueTopo: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  destaqueRotulo: { color: 'rgba(255,255,255,0.92)', fontSize: 13, fontWeight: '700' },
  destaqueValor: { color: '#FFFFFF', fontSize: 38, fontWeight: '800', marginTop: 2, letterSpacing: -0.5 },
  destaqueVar: { backgroundColor: 'rgba(0,0,0,0.22)', borderRadius: RAIO.s, paddingHorizontal: 10, paddingVertical: 6, alignItems: 'flex-end' },
  destaqueVarTxt: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  destaqueVarSub: { color: 'rgba(255,255,255,0.8)', fontSize: 10 },

  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: ESP.s },
  numeroCaixa: {
    width: '48%', flexGrow: 1, borderRadius: RAIO.m, padding: ESP.m, minHeight: 96, backgroundColor: CP.card,
    borderColor: CP.borda, borderWidth: 1,
  },
  numeroTopo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  numeroIcone: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  numeroValor: { color: '#FFFFFF', fontSize: 24, fontWeight: '800', marginTop: ESP.s },
  numeroRotulo: { color: CP.dim, fontSize: 12, fontWeight: '600' },
  numeroVar: { fontSize: 11, fontWeight: '800' },

  cartaoPequenas: { backgroundColor: CP.card, borderColor: CP.borda, borderWidth: 1, borderRadius: RAIO.m, overflow: 'hidden' },
  pequena: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: ESP.m, minHeight: 46 },
  pequenaBorda: { borderTopColor: CP.borda, borderTopWidth: StyleSheet.hairlineWidth },
  pequenaRotulo: { flex: 1, color: CP.dim, fontSize: 13 },
  pequenaValor: { color: CP.texto, fontSize: 15, fontWeight: '800', minWidth: 28, textAlign: 'right' },
  pequenaVar: { fontSize: 11, fontWeight: '800' },
  verMais: { color: CP.rosa, fontSize: 13, fontWeight: '800' },
  zero: { color: CP.fraco, fontSize: 12, lineHeight: 17, marginTop: ESP.s },

});

// Rodada 148 — atalho "No ar agora"
const noAr = StyleSheet.create({
  botao: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#161520', borderColor: '#4CAF7D44', borderWidth: 1, borderRadius: 16, padding: 12, marginTop: 12 },
  icone: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#4CAF7D1F', alignItems: 'center', justifyContent: 'center' },
  tit: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  sub: { color: '#A0A0B2', fontSize: 12, marginTop: 1 },
});
