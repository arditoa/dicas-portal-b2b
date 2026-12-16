'use client';
import { BarChart3, Bell, Instagram, FileSpreadsheet, CalendarDays, Check, ChevronDown, ChevronUp, ClipboardCheck, Compass, LayoutDashboard, LayoutGrid, Loader2, LogOut, Megaphone, Menu, MessageCircle, KeyRound, Inbox, Route as RouteIcon, Search, ShieldAlert, Sparkles, Star, Store, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { normalizarTelefoneBR } from '../../lib/parceiroAuth';
import { erroFotoNaoSuportada } from '../../lib/validarFoto';
import PainelPontosProximos from '../../components/PainelPontosProximos';
import NovaFestaAdm from '../../components/NovaFestaAdm';
import PainelValidacaoHospedagem from '../../components/PainelValidacaoHospedagem';
import PainelDestinos from '../../components/PainelDestinos';
import PainelRoteiros from '../../components/PainelRoteiros';
import BuscaGlobal from '../../components/BuscaGlobal';
import AdminMfa from '../../components/AdminMfa';
import PainelBanners from '../../components/PainelBanners';
import PainelMapaApp from '../../components/PainelMapaApp';
import PainelCaixasHome from '../../components/PainelCaixasHome';
import { CaixasCuradoriaLocal } from '../../components/EditorCaixasHome';
import PainelVitrine from '../../components/PainelVitrine';
import PainelCategorias from '../../components/PainelCategorias';
import PosicaoLocal from '../../components/PosicaoLocal';
import BannerDestaqueAdmin from '../../components/BannerDestaqueAdmin';
import DestaqueFestaPlano from '../../components/DestaqueFestaPlano';
import SubcategoriaAdmin from '../../components/SubcategoriaAdmin';
import { SUBCATEGORIAS_APP } from '../../lib/subcategoriasApp';
import PainelPush from '../../components/PainelPush';
import PainelWhatsappParceiros from '../../components/PainelWhatsappParceiros';
import PainelDestaqueHora from '../../components/PainelDestaqueHora';
import PainelVisaoGeral from '../../components/PainelVisaoGeral';
import { deveIncluirEm, estaFixadoEm, estaFixadoParaHoje, pagaPlanoComDireitoADestaque } from '../../lib/destaque';
import PainelOcorrencias from '../../components/PainelOcorrencias';
import PainelDenunciasComunidade from '../../components/PainelDenunciasComunidade';
import PainelRelatorioPublico from '../../components/PainelRelatorioPublico';
import PainelAcoesMarca from '../../components/PainelAcoesMarca';
import PainelInstagramCasas from '../../components/PainelInstagramCasas';
import RelatorioLocais from '../../components/RelatorioLocais';
import SeletorRelacaoComunidade from '../../components/cadastro/SeletorRelacaoComunidade';
import { rotuloCategoria } from '../../lib/limitesCategoria';
import { GRUPOS_EVENTO, PUBLICO_FESTA_CADASTRO, TIPOS_EVENTO_CADASTRO, slugTag } from '../../lib/taxonomia';

const URL_PORTAL = 'https://dicas-portal-b2b-dun.vercel.app'; // ajuste aqui quando o domínio definitivo (ex.: portal.vezpabar.com) estiver configurado

// Painel admin mínimo — reaproveita is_admin()/RLS que já existe em todas as
// tabelas (nenhuma migration nova precisou ser feita pra segurança daqui;
// o filtro de acesso abaixo é só de UX, a segurança real já está no banco).
// Cobre as 4 filas de aprovação/ação manual que a investigação encontrou
// sem nenhuma interface: cadastros de local pendentes, pedidos de vínculo
// de conta, leads institucionais, e — a mais importante pra sustentar o
// negócio — parceiros que pediram um plano pago e estão esperando a Andrea
// cobrar (Pix/WhatsApp) e confirmar.

type LocalPendente = {
  id: string;
  nome: string;
  categoria: string;
  subcategoria: string | null;
  cidade: string;
  bairro: string | null;
  cnpj: string | null;
  contato_nome: string | null;
  contato_telefone: string | null;
  contato_email: string | null;
  created_at: string;
};

// Rodada 25 — a festa/evento cadastrado em /cadastro/evento nasce
// `status='pendente'` (mesmo trigger enforce_evento_seguro_insert de
// sempre) mas NUNCA teve fila nenhuma aqui pra aprovar — o /admin só
// tinha filas pra `locais`. A Andrea reportou que uma festa cadastrada
// não aparecia pra aprovação; essa é a causa: a fila simplesmente não
// existia, não é um bug de RLS/trigger (is_admin() já cobre SELECT e
// UPDATE de eventos pendentes, ver pode_gerenciar_evento() na 008).
//
// eventos.descricao carrega o contato/local digitados no cadastro
// (não existe coluna own própria pra isso — ver cadastro/evento/page.tsx,
// "Descrição carrega os dados de contato/local"), por isso é mostrada
// inteira aqui em vez de só um resumo.
type EventoPendente = {
  id: string;
  titulo: string;
  tipo: string;
  descricao: string | null;
  data_inicio: string;
  data_fim: string | null;
  contato_nome: string | null;
  contato_whatsapp: string | null;
  created_at: string;
  // Festa subida por uma casa parceira (portal ou Modo parceiro): o cadastro da casa já tem os dados dela.
  local_id?: string | null;
  locais?: { nome: string } | null;
};

// Rodada 26 — compatibilidade com eventos cadastrados ANTES da migration
// 015: nesses, o contato só existe como texto solto dentro da descrição
// ("Contato: nome — whatsapp", formato exato que cadastro/evento/page.tsx
// sempre gerou). Eventos novos já chegam com contato_nome/contato_whatsapp
// de verdade — isso aqui é só pra não perder o aviso automático nos que já
// estavam pendentes antes da coluna existir.
function extrairContatoDescricao(descricao: string): { nome: string | null; whatsapp: string | null } | null {
  const m = descricao.match(/Contato:\s*([^\n—]+?)\s*—\s*([^\n]+)/);
  if (!m) return null;
  return { nome: m[1].trim() || null, whatsapp: m[2].trim() || null };
}

// Rodada 30 — melhorias sugeridas pela própria consultoria de UX (a
// Andrea pediu "todos que sugerir"): mostrar há quanto tempo cada item
// está esperando, em vez de só ordenar por data e deixar ela adivinhar.
// Mais crítico na fila de plano pago (Prioridade 1 do roadmap: "cada dia
// sem contato é o pior tipo de fricção"), mas útil nas outras filas
// também.
function diasDesde(dataISO: string): number {
  const ms = Date.now() - new Date(dataISO).getTime();
  return Math.max(0, Math.floor(ms / (1000 * 60 * 60 * 24)));
}

function textoDias(dias: number): string {
  if (dias === 0) return 'hoje';
  if (dias === 1) return 'há 1 dia';
  return `há ${dias} dias`;
}

// Quanto mais tempo esperando, mais chamativo — sem cor nenhuma até 2
// dias (normal), amarelo a partir de 3, vermelho e em negrito a partir
// de 7 (o limiar que o roadmap já discutia como "esfriando").
function corDias(dias: number): string {
  if (dias >= 7) return 'text-red-400 font-bold';
  if (dias >= 3) return 'text-amber-400';
  return 'text-[#626274]';
}

const PLANO_PRECO: Record<string, string> = {
  intermediario: 'R$359/mês',
  premium: 'R$499/mês',
  // Rodada 59 — Andrea corrigiu: "esse 3500 esta equivocado". Fundador
  // não é mensalidade — é pacote único de 12 meses (mesmo valor de
  // /planos e da página /parceiro-fundador do site institucional).
  // Atualização — "12x R$349" agora lidera (mais vendável), R$3.490 à
  // vista fica como opção entre parênteses.
  fundador: 'R$349/mês × 12 (ou R$3.490 à vista)',
};

type InteresseNoPlano = {
  id: string;
  nome: string;
  plano_comercial: string;
  plano_comercial_status: string;
  contato_nome: string | null;
  contato_telefone: string | null;
  contato_email: string | null;
  plano_comercial_atualizado_em: string;
};

type AprovadoSemConta = {
  id: string;
  nome: string;
  contato_nome: string | null;
  contato_telefone: string | null;
  contato_email: string | null;
  owner_id: string | null;
};

// Rodada 29 — pedido direto da Andrea: sem parceiro pagante ainda, como
// deixar "Em Alta"/"Destaque da semana" atraentes? `locais.plano_destaque`
// já existe e já é respeitado pela Home (ordenação + badge "Destaque"/
// "VIP" em (tabs)/index.tsx), mas até agora só dava pra mudar rodando SQL
// na mão — não existia UI nenhuma pra isso. Isso aqui é o seletor manual
// que faltava, pra usar como selo editorial/"Fundador" antes de cobrar de
// verdade. Sem relação com `plano_comercial` (o plano PAGO) — os dois
// aparecem juntos aqui só pra dar contexto, nunca são a mesma coisa.
//
// Rodada 43 — a Andrea reportou "todo cadastro entra em Alta" (a Home
// nunca FILTRAVA quem entra, só ordenava — corrigido em src/lib/destaque.ts
// e (tabs)/index.tsx) e pediu, direto no /admin, ao lado de cada local:
// controle de em quais seções ele aparece (várias ao mesmo tempo, não só
// uma), vendo o plano pago real dele como referência, com poder de
// direcionar manualmente mesmo quem não paga "caso o app esteja vazio".
// Isso troca destaque_secao_fixada (Rodada 41, um valor só) por
// destaque_secoes (migration 024, array) — o campo antigo fica no banco
// congelado, só como histórico, sem uso novo. Ela também pediu edição de
// conteúdo (logo, instagram, descrição, fotos) de qualquer local direto
// daqui — sem migration nova pra isso, a RLS já dava esse acesso a
// is_admin() desde a 001/007, só faltava a UI.
type LocalDestaque = {
  id: string;
  nome: string;
  categoria: string;
  subcategoria: string | null;
  cidade: string;
  bairro: string | null;
  plano_destaque: 'basico' | 'destaque' | 'vip';
  plano_comercial: string;
  plano_comercial_status: string;
  fundador: boolean;
  destaque_secoes: string[];
  destaque_ate: string | null;
  // Rodada 44 — seletor unificado "Escolha pela experiência" (até 3,
  // migration 025). Só guarda as 9 experiências reais + Cupons
  // Exclusivos/Eventos — Membro Fundador/Destaque da Semana aparecem
  // juntos no mesmo seletor da UI mas continuam gravando em
  // local_badges/destaque_secoes (ver selecaoAtualExperiencia abaixo).
  experiencias: string[];
  descricao: string | null;
  instagram: string | null;
  foto_capa_url: string | null;
  // Rodada 57 — logo do local, separado da foto de capa. Pedido dela:
  // "Membro Fundador, deixar o admin subir o logo do local" — o botão
  // que já existia aqui ("Subir logo") na verdade gravava em
  // foto_capa_url (foto do ambiente, não um logo de verdade); agora tem
  // upload dedicado pra logo_url, usado pelos avatares do banner "Membro
  // Fundador" na Home do app (com fallback pra foto_capa_url se vazio).
  logo_url: string | null;
  // Rodada 57 — "bairro para exibir" (ver mesmo campo em
  // dashboard/perfil/page.tsx): só texto de apresentação, nunca usado
  // pra geocodificação.
  bairro_exibicao: string | null;
  classificacao_lgbt: string | null;
  galeria_fotos: string[];
  video_url: string | null;
  tags: string[];
};

// Rodada 44 — reestruturação do /admin pedida pela Andrea: separar
// "Aprovações" (fluxo de aprovação) de uma aba nova, "Gestão de
// Categorias e Destaques", dedicada a buscar/filtrar estabelecimentos e
// atribuir selos/destaques. Ela mandou a lista exata de filtros e pediu
// sugestões — perguntei antes de implementar (4 perguntas) e o
// combinado ficou:
//  1) As categorias que ainda não existem pro usuário final (Beleza,
//     Espaço 18+ e Serviços, que ela mantém "Em breve" por decisão
//     própria mesmo tendo categoria_tipo real) continuam sem lançar nada
//     novo — os chips abaixo são só organização/preparação no admin, sem
//     categoria_tipo nova nem exibição no app.
//  2) categoriaReal: null = nenhum local tem essa categoria ainda, então
//     o filtro sempre retorna lista vazia (comportamento intencional,
//     não um bug).
//
// Rodada 46 — pedido direto da Andrea pra sugerir categorias novas
// (pensando em atrair mais usuários e monetizar com quem paga pra
// aparecer). Em vez de inventar do zero, ativa 3 categorias que já
// existiam aqui como placeholder "Em breve" (Beleza, Lojas, Lazer —
// migration 026): ampliam o motivo de alguém abrir o app fora do
// circuito de baladas (beleza/lifestyle é uso do dia a dia, não só fim
// de semana) e são categorias naturalmente "vendáveis" pra pequenos
// negócios pagarem por visibilidade, igual bares/gastronomia já fazem
// com plano comercial. "Espaço 18+" fica de fora por ora — não é
// limitação técnica, é decisão de produto/verificação de idade que
// precisa ser tomada antes de virar categoria de banco.
const CATEGORIA_CHIPS: { slug: string; label: string; categoriaReal: string | null }[] = [
  { slug: 'bares', label: 'Bares', categoriaReal: 'lugares' },
  { slug: 'gastronomia', label: 'Gastronomia', categoriaReal: 'gastronomia' },
  { slug: 'festas', label: 'Festas', categoriaReal: 'eventos' }, // Festas & Eventos: categoria própria de local (enum 'eventos'), com subcategorias; a agenda de datas fica na tabela `eventos`
  { slug: 'artistas', label: 'Artistas & Entretenimento', categoriaReal: 'artistas' }, // categoria nova — migration 069
  { slug: 'cultura', label: 'Cultura', categoriaReal: 'cultura' },
  { slug: 'dicas_trip', label: 'Dicas Trip', categoriaReal: 'turismo' },
  { slug: 'beleza', label: 'Beleza', categoriaReal: 'beleza' },
  { slug: 'mais18', label: 'Espaço 18+', categoriaReal: 'mais18' }, // valor novo do enum — migration 070
  { slug: 'saude', label: 'Saúde', categoriaReal: 'saude' }, // valor novo do enum — migration 089
  { slug: 'lojas', label: 'Lojas', categoriaReal: 'lojas' },
  { slug: 'servicos', label: 'Serviços', categoriaReal: 'servicos' }, // existe no banco — só não aparece pro usuário final ainda (decisão da Andrea, não limitação técnica)
  { slug: 'educacao', label: 'Educação', categoriaReal: 'educacao' }, // categoria nova — migration 053
  { slug: 'produtos', label: 'Moda & Acessórios', categoriaReal: 'produtos' }, // categoria nova (Rodada 61) — ver migration 033
  { slug: 'lazer', label: 'Lazer', categoriaReal: 'lazer' },
];

const CATEGORIA_REAL_LABEL_ADMIN: Record<string, string> = {
  lugares: 'Bares',
  eventos: 'Festas',
  gastronomia: 'Gastronomia',
  cultura: 'Cultura',
  turismo: 'Dicas Trip',
  servicos: 'Serviços',
  produtos: 'Moda & Acessórios',
  educacao: 'Educação',
  artistas: 'Artistas & Entretenimento',
  beleza: 'Beleza',
  mais18: 'Espaços 18+',
  saude: 'Saúde & Bem-estar',
  lojas: 'Lojas',
  lazer: 'Lazer',
};

// Categorias que o admin pode escolher ao corrigir um cadastro errado.
// Mudar a categoria muda onde o local aparece no app (Bares, Gastronomia, Dicas Trip…).
const CATEGORIAS_EDITAVEIS = Object.entries(CATEGORIA_REAL_LABEL_ADMIN);

function localCombinaComFiltroPrincipal(l: LocalDestaque, filtro: string): boolean {
  if (filtro === 'todas') return true;
  // Mesmas regras do app (src/lib/destaque.ts): respeitam o prazo (destaque_ate) e o plano pago ativo.
  if (filtro === 'em_alta') return deveIncluirEm(l, 'em_alta');
  if (filtro === 'hoje') return estaFixadoParaHoje(l);
  if (filtro === 'selo_dicas') return l.destaque_secoes.includes('selo_dicas');
  if (filtro === 'patrocinado') return estaFixadoEm(l, 'patrocinado');
  if (filtro === 'fundador') return l.fundador;
  const chip = CATEGORIA_CHIPS.find((c) => c.slug === filtro);
  if (!chip || !chip.categoriaReal) return false;
  return l.categoria === chip.categoriaReal;
}

// Rodada 44 — seletor único "Escolha pela experiência" (até 3), pedido
// explícito da Andrea mesmo depois de eu levantar que Membro
// Fundador/Selo Dicas LGBT+ têm mecanismo próprio (local_badges /
// destaque_secoes) — ela confirmou que prefere ver tudo junto na mesma
// lista do admin. `destino` decide pra onde a marcação realmente é
// gravada (ver alternarExperiencia abaixo); a UI trata os 13 igual.
//
// Rodada 56 (2ª rodada de ajuste) — a Andrea pediu pra tirar "Destaque da
// Semana" daqui e colocar "Selo Dicas LGBT+" no lugar dela, ao lado de
// "Membro Fundador" ("o selo dicas LGBT pensei e deixar ao lado de
// membro fundador. Excluir destaque da semana, e deixar no local dos
// selos (atual)"). O valor gravado (`destaque_secoes`) continua sendo
// 'selo_dicas' — só o controle que liga/desliga mudou de lugar: antes
// vivia em OPCOES_SECAO_LOCAL_RAPIDA (linha ~332), agora vive aqui.
//
// Atenção — efeito colateral que a Andrea precisa saber: locais que já
// estavam marcados com o valor antigo 'destaque' (via "Destaque da
// Semana", agora removido) continuam com o brilho dourado/selo
// "DESTAQUE" na Home (src/lib/destaque.ts, deveExibirGlow, no app),
// porque esse dado não foi apagado — só o controle pra desmarcar
// desapareceu daqui. Se algum local ficar "preso" com esse brilho, será
// preciso desmarcar direto no banco (posso gerar o SQL se acontecer).
type OpcaoExperiencia = { slug: string; label: string; destino: 'experiencias' | 'fundador' | 'selo_dicas' };
const OPCOES_EXPERIENCIA: OpcaoExperiencia[] = [
  { slug: 'aniversario', label: 'Aniversário', destino: 'experiencias' },
  { slug: 'predominancia_lesbica', label: 'Predominância Lésbica', destino: 'experiencias' },
  { slug: 'predominancia_gay', label: 'Predominância Gay', destino: 'experiencias' },
  { slug: 'dates', label: 'Dates', destino: 'experiencias' },
  { slug: 'musica_ao_vivo', label: 'Música ao Vivo', destino: 'experiencias' },
  { slug: 'dancar', label: 'Dançar', destino: 'experiencias' },
  { slug: 'karaoke', label: 'Karaokê', destino: 'experiencias' },
  { slug: 'drag_show', label: 'Drag Show', destino: 'experiencias' },
  { slug: 'aula_de_danca', label: 'Aula de Dança', destino: 'experiencias' },
  { slug: 'membro_fundador', label: 'Membro Fundador', destino: 'fundador' },
  { slug: 'selo_dicas', label: 'Selo Dicas LGBT+ (conquista — nunca é venda)', destino: 'selo_dicas' },
  { slug: 'cupons_exclusivos', label: 'Cupons Exclusivos', destino: 'experiencias' },
  { slug: 'eventos', label: 'Eventos', destino: 'experiencias' },
];

// Junta as 3 fontes de dados numa lista só de slugs marcados, pra UI
// (checkbox) e pra contagem do limite de 3 tratarem tudo como uma lista
// única, exatamente como a Andrea pediu.
function selecaoAtualExperiencia(l: LocalDestaque): string[] {
  const selecao = [...(l.experiencias || [])];
  if (l.fundador) selecao.push('membro_fundador');
  if (l.destaque_secoes.includes('selo_dicas')) selecao.push('selo_dicas');
  return selecao;
}

// Rodada 45 — resumo em uma linha de "onde esse local aparece", pedido
// direto da Andrea ("mais fácil de entendermos o que está aonde, em
// qual sessão") — os checkboxes já mostram isso marcado, mas uma frase
// só ajuda a confirmar de longe, sem precisar ler cada checkbox.
function resumoSecoesLocal(l: LocalDestaque): string {
  const partes: string[] = [];
  const manualEmAlta = estaFixadoEm(l, 'em_alta');
  const automatico = pagaPlanoComDireitoADestaque(l);
  if (automatico && !manualEmAlta) partes.push('Em Alta (automático — plano pago)');
  else if (manualEmAlta) partes.push('Em Alta');
  if (estaFixadoParaHoje(l)) partes.push('O que Fazer Hoje');
  if (l.categoria === 'turismo' && deveIncluirEm(l, 'dicas_trip')) partes.push('Dicas Trip');
  if (estaFixadoEm(l, 'patrocinado')) partes.push('Patrocinado');
  if (l.destaque_secoes.includes('selo_dicas')) partes.push('Selo Dicas LGBT+');
  if (l.destaque_secoes.includes('destaque')) partes.push('Destaque da Semana');
  return partes.length > 0 ? partes.join(', ') : 'nenhuma seção marcada';
}

function resumoExperienciasLocal(l: LocalDestaque): string {
  const selecao = selecaoAtualExperiencia(l);
  if (selecao.length === 0) return 'nenhuma';
  return selecao
    .map((slug) => OPCOES_EXPERIENCIA.find((o) => o.slug === slug)?.label || slug)
    .join(', ');
}

// Rodada 41 — pedido direto da Andrea: "rotação automática semanal +
// fixar manualmente quando quiser" (opção híbrida que ela escolheu por
// pergunta de múltipla escolha). A rotação em si não precisa de UI nem
// de nada gravado toda semana — roda sozinha via
// `public.peso_rotacao_destaque` (023_destaque_rotativo_...sql), que
// muda o desempate automaticamente quando a semana ISO muda. O que
// precisa de UI é o "direcionar": marcar em quais seções esse local
// aparece, e até quando (opcional).
//
// Rodada 43 — antes só dava pra marcar UMA seção por vez
// (destaque_secao_fixada). Agora é multi-select (destaque_secoes).
//
// Rodada 44 — a Andrea pediu pra simplificar isso pra 3 checkboxes fixos
// e universais (Em Alta / O que Fazer Hoje / Dicas Trip, iguais em
// qualquer estabelecimento, independente da categoria dele) em vez de
// uma opção "Categoria X" que só aparecia pra quem já era daquela
// categoria — "Destaque" (brilho no card) saiu daqui e entrou no
// seletor único "Escolha pela experiência" acima, como "Destaque da
// Semana".
// Rodada 46 — "Patrocinado" somado à lista: selo novo de monetização
// (migration 026), igual "Destaque" só que sem estar amarrado a nenhum
// plano comercial — qualquer local pode comprar avulso, cobrança manual
// igual ao resto (Pix/WhatsApp, sem gateway).
//
// Rodada 47 — "Selo Dicas LGBT+" somado (migration 027): diferente de
// TODOS os outros valores desta lista, este NUNCA é pago — a Andrea foi
// explícita: "o selo dicas não se vende, apenas se conquista". É
// curadoria editorial pura, ela quem escolhe. Mecanismo idêntico por
// baixo (destaque_secoes), só o rótulo e o contexto de negócio mudam —
// por isso o label já deixa isso claro na própria lista, pra nunca virar
// item de venda por engano numa conversa com parceiro.
//
// Rodada 56 (2ª rodada de ajuste) — "Selo Dicas LGBT+" saiu desta lista
// rápida e foi pro seletor "Escolha pela experiência" (OPCOES_EXPERIENCIA
// acima), ao lado de "Membro Fundador" — pedido direto da Andrea. O
// valor gravado continua 'selo_dicas' em destaque_secoes; só o controle
// mudou de lugar (ver resumoSecoesLocal/totalSeloDicas mais abaixo, que
// continuam lendo o mesmo valor e não precisaram mudar).
//
// Rodada 56 (3ª rodada de ajuste) — "Destaque" volta pra cá (estava só
// no seletor "Escolha pela experiência", removido na 2ª rodada quando
// Selo Dicas tomou aquele lugar). Motivo: a Home agora tem uma seção
// própria "Destaque da Semana" (mesmo lugar onde era o carrossel do
// Selo Dicas) que lê exatamente esse valor via deveExibirGlow — sem
// controle aqui, a Andrea não teria como marcar manualmente ninguém
// além de quem já paga premium/fundador, e a seção ficaria vazia a
// maior parte do tempo. Reaproveita o mesmo `destaque_secoes: ['destaque']`
// de sempre (nada mudou no banco, só o controle voltou a existir).
// Rodada 135 — sobraram só os ajustes manuais que o app ainda lê. Posição paga vem do plano
// (botão "Posição no app"); Dicas Trip é automático pela categoria; Patrocinado e Destaque da
// Semana saíram (migration 092 limpa os valores antigos).
const OPCOES_SECAO_LOCAL_RAPIDA: { value: string; label: string; ajuda: string }[] = [
  { value: 'em_alta', label: 'Caixa Em Alta', ajuda: 'Home > caixa Em Alta, entre os primeiros' },
  { value: 'hoje', label: 'Caixa O que fazer hoje', ajuda: 'Home > caixa O que fazer hoje' },
];

// Rodada 46 — a Andrea reportou "eventos não sobem": a causa real era
// que evento nunca teve a opção 'hoje' aqui (só local ganhou isso na
// 025) — a suposição de que "evento já aparece automático pela data"
// não cobria festa recorrente/marcada com antecedência. Somado 'hoje' e
// 'patrocinado' (mesma ideia de locais, acima) — migration 026 libera os
// dois valores novos na constraint do banco.
// Rodada 135 — rótulos dizem onde a festa aparece. 'patrocinado' = divulgação paga (R$89),
// que liga a faixa "Festas em destaque" da aba Eventos (1 dia antes e no dia).
const OPCOES_SECAO_EVENTO: { value: string; label: string }[] = [
  { value: 'patrocinado', label: 'Divulgação paga R$89 (Festas em destaque)' },
  { value: 'hoje', label: 'Fixar em O que fazer hoje (Home)' },
  { value: 'evento_destaque', label: 'Primeira da lista na aba Eventos' },
];

// Rodada 38 — pedido direto da Andrea: organizador de evento paga uma
// taxa única (R$69, cobrança manual por Pix/WhatsApp — mesmo fluxo que já
// existe pra plano_comercial de bar, sem gateway de pagamento nenhum) pra
// ter destaque numa festa específica. `eventos.plano_destaque` já existe
// desde a 001 e o app já mostra o selo quando != 'basico'
// ((tabs)/events.tsx linha ~465) — só faltava esse seletor manual aqui,
// igual ao que já existe pra locais acima.
// Rodada 48 — pedido direto da Andrea: "além de expandir também para o
// ticks, poder subir flier" — confirmado que "ticks" são as marcações/
// seções do evento (destaque_secoes), que já existiam aqui só que com um
// fluxo de rascunho + botão "Aplicar", diferente do painel instantâneo
// que locais já tinham desde a Rodada 44. Unificado: agora clicar no
// checkbox já aplica na hora (alternarSecaoInstantaneaEvento), igual
// locais. `foto_capa_url` somado ao tipo pra dar a opção de subir o
// flier/arte do evento direto do admin — a coluna e o bucket
// (fotos-eventos) já existiam desde a Rodada 9/20 pro parceiro fazer
// isso no próprio portal; a RLS de storage já libera is_admin() nesse
// bucket também (fotos_eventos_insert_dono/update_dono, migration 009),
// então não precisou de migration nova, só esta UI.
type EventoDestaque = {
  id: string;
  titulo: string;
  tipo: string;
  data_inicio: string;
  plano_destaque: 'basico' | 'destaque' | 'vip';
  destaque_secoes: string[];
  destaque_ate: string | null;
  foto_capa_url: string | null;
  // Rodada 135 — marca dona da festa (festas aparecem dentro da ficha da marca) e etiquetas do app.
  local_id: string | null;
  data_fim: string | null;
  tags: string[] | null;
};

// Rodada 39 — mesma ideia do bloco "Locais aprovados — enviar/reenviar
// acesso" (Rodada 22) só que pra organizador de evento independente
// (criado_por preenchido, sem conta emprestada de local com dono).
type EventoComOrganizador = {
  id: string;
  titulo: string;
  contato_nome: string | null;
  contato_whatsapp: string | null;
};

type VinculoPendente = {
  id: string;
  local_id: string;
  user_id: string;
  documento_informado: string;
  criado_em: string;
  locais: { nome: string; contato_telefone: string | null; contato_email: string | null } | null;
};

type LeadInstitucional = {
  id: string;
  origem: string;
  nome_organizacao: string;
  nome_contato: string | null;
  email: string | null;
  whatsapp: string | null;
  mensagem: string | null;
  status: string;
  created_at: string;
};

// Rodada 89 — menu lateral do /admin, agrupado por tarefa do dia.
type SubAprov = 'todas' | 'interesse' | 'locais' | 'eventos' | 'vinculos' | 'leads' | 'hospedagem' | 'acesso';
type ItemSub = { id: SubAprov; rotulo: string; badge?: number };
type ItemMenu = { subs?: ItemSub[]; irPara?: SubAprov; id: 'contatos' | 'acessos' | 'visao' | 'aprovacoes' | 'locais' | 'eventos' | 'fundador' | 'destinos' | 'roteiros' | 'push' | 'whatsapp' | 'rodizio' | 'banners' | 'vitrine' | 'categorias' | 'denuncias' | 'comunidade' | 'publico' | 'acoes' | 'instagram' | 'mapa' | 'relatorio'; rotulo: string; icone: typeof Store; badge?: number; alerta?: boolean };
function MENU_ADMIN(pendentes: number, locais: number, eventos: number, fundadores: number, filas: { interesse: number; locais: number; eventos: number; vinculos: number; leads: number; acesso: number }): { grupo: string; itens: ItemMenu[] }[] {
  return [
    // Rodada 135 — 5 grupos: o que precisa de resposta, parceiros, vitrine, Trip e comunicação.
    { grupo: 'Hoje', itens: [
      { id: 'visao', rotulo: 'Visão geral', icone: LayoutDashboard },
      {
        id: 'aprovacoes', rotulo: 'Aprovações', icone: ClipboardCheck, badge: pendentes, alerta: true,
        subs: [
          { id: 'interesse', rotulo: 'Quer assinar plano', badge: filas.interesse },
          { id: 'locais', rotulo: 'Locais novos', badge: filas.locais },
          { id: 'eventos', rotulo: 'Festas e eventos novos', badge: filas.eventos },
          { id: 'vinculos', rotulo: 'Pedidos de vínculo', badge: filas.vinculos },
          { id: 'hospedagem', rotulo: 'Hospedagens e pontos' },
        ],
      },
      { id: 'denuncias', rotulo: 'Denúncias', icone: ShieldAlert },
      { id: 'comunidade', rotulo: 'Denúncias da comunidade', icone: ShieldAlert },
    ] },
    {
      grupo: 'Parceiros',
      itens: [
        { id: 'locais', rotulo: 'Locais e marcas', icone: Store, badge: locais },
        { id: 'eventos', rotulo: 'Festas e eventos', icone: CalendarDays, badge: eventos },
        // 14/12/2026 — saíram de Aprovações: não são aprovação, e o número vermelho confundia.
        { id: 'contatos', rotulo: 'Contatos do site', icone: Inbox, badge: filas.leads, irPara: 'leads' },
        { id: 'acessos', rotulo: 'Acessos ao portal', icone: KeyRound, badge: filas.acesso, irPara: 'acesso' },
        { id: 'instagram', rotulo: 'Instagram das casas', icone: Instagram },
        { id: 'acoes', rotulo: 'Ações de marca', icone: Megaphone },
      ],
    },
    {
      grupo: 'Relatórios',
      itens: [
        { id: 'relatorio', rotulo: 'Locais cadastrados', icone: FileSpreadsheet },
        { id: 'publico', rotulo: 'Relatório de público', icone: BarChart3 },
      ],
    },
    {
      grupo: 'Vitrine do app',
      itens: [
        { id: 'mapa', rotulo: 'Mapa do app (comece aqui)', icone: Compass },
        { id: 'categorias', rotulo: 'Categorias e vagas', icone: LayoutGrid },
        { id: 'banners', rotulo: 'Banners e parceiros', icone: Megaphone },
        { id: 'rodizio', rotulo: 'Caixas e Destaques', icone: Sparkles },
        { id: 'fundador', rotulo: 'Membros Fundadores', icone: Star, badge: fundadores },
        { id: 'vitrine', rotulo: 'Frases e desempenho', icone: BarChart3 },
      ],
    },
    {
      grupo: 'Trip',
      itens: [
        { id: 'destinos', rotulo: 'Destinos', icone: Compass },
        { id: 'roteiros', rotulo: 'Roteiros', icone: RouteIcon },
      ],
    },
    { grupo: 'Comunicação', itens: [
      { id: 'whatsapp', rotulo: 'WhatsApp dos parceiros', icone: MessageCircle },
      { id: 'push', rotulo: 'Avisos (push)', icone: Bell },
    ] },
  ];
}
// Grupo do menu de cada aba (aparece pequeno acima do título, para a pessoa saber onde está).
const GRUPO_DA_ABA: Record<string, string> = Object.fromEntries(
  MENU_ADMIN(0, 0, 0, 0, { interesse: 0, locais: 0, eventos: 0, vinculos: 0, leads: 0, acesso: 0 }).flatMap((g) => g.itens.map((i) => [i.id, g.grupo]))
);
const TITULO_SUB: Record<SubAprov, string> = {
  todas: 'Tudo',
  interesse: 'Quer assinar plano',
  locais: 'Locais novos',
  eventos: 'Festas e eventos novos',
  vinculos: 'Pedidos de vínculo',
  leads: 'Contatos do site',
  hospedagem: 'Hospedagens e pontos',
  acesso: 'Acessos ao portal',
};
const TITULO_ABA: Record<ItemMenu['id'], string> = {
  visao: 'Visão geral',
  contatos: 'Contatos do site',
  acessos: 'Acessos ao portal',
  aprovacoes: 'Aprovações',
  locais: 'Locais e marcas',
  eventos: 'Festas e eventos',
  fundador: 'Membros Fundadores',
  destinos: 'Destinos (Dicas Trip)',
  roteiros: 'Roteiros',
  push: 'Avisos (push)',
  whatsapp: 'WhatsApp dos parceiros',
  rodizio: 'Caixas da Home e Destaques',
  banners: 'Banners e parceiros',
  vitrine: 'Frases dos Fundadores e desempenho',
  categorias: 'Categorias e vagas',
  denuncias: 'Denúncias',
  comunidade: 'Denúncias da comunidade',
  publico: 'Relatório de público',
  acoes: 'Ações de marca',
  instagram: 'Instagram das casas',
  mapa: 'Mapa do app',
  relatorio: 'Locais cadastrados',
};
const SUBTITULO_ABA: Record<ItemMenu['id'], string> = {
  relatorio: 'Todos os locais em uma lista: números, filtros, o que precisa de atenção e exportação para Excel. Toque num local para abrir a ficha.',
  visao: 'Como o app e a carteira de parceiros estão indo: cadastros, uso das telas e desempenho dos locais.',
  contatos: 'Mensagens do formulário de contato do site (empresas, ONGs, imprensa).',
  acessos: 'Login das casas no app e no portal: quem ainda não tem e reenvio de senha.',
  aprovacoes: 'O que espera a equipe aprovar: casas novas, festas novas, pedidos de plano e de vínculo.',
  locais: 'Cada parceiro em uma ficha: identidade, fotos (com o lugar onde cada uma aparece), festas da marca e ajustes da equipe. Plano e vaga ficam em "Posição no app".',
  eventos: 'Cada festa: flier, tipo, público e estilo (os mesmos do app) e a divulgação paga.',
  fundador: 'Quem aparece no topo e no pé da Home como Membro Fundador. O plano Fundador ativo liga o selo sozinho; aqui você também pode conceder de cortesia. Logo e arte do banner ficam abaixo.',
  destinos: 'Cidades do Dicas Trip: foto de capa, frase, tags, melhor época e roteiro em destaque.',
  roteiros: 'Roteiros e experiências do Dicas Trip: foto, tags (até 8 principais), paradas e publicação.',
  whatsapp: 'Um clique monta a mensagem certa para cada parceiro, com a senha, e abre o WhatsApp. Você só aperta enviar.',
  push: 'Notificações push: escreva o aviso, teste no seu celular e envie para quem aceitou.',
  rodizio: 'As caixas da Home, uma por aba: o que está dentro de cada uma, quem a equipe escolheu e a regra. Em Alta tem o rodízio por horário; o bloco Destaques tem a oferta.',
  banners: 'Cartões que giram na tela inicial e na aba Trip (Copa, Embratur, Câmara LGBT, patrocinadores): textos, onde aparecem, peso, período e relatório de exibições e cliques.',
  vitrine: 'A frase que gera desejo de cada Membro Fundador, o limite de ofertas por plano e o desempenho (exibições e toques) dos destaques. O Patrocínio Master de cada categoria fica em "Categorias e vagas".',
  categorias: 'Escolha uma categoria. Em cada uma, na ordem em que aparece no app: Patrocínio Master, Banners (com os dizeres de cada local), subcategorias (Ativar, Em breve ou Esconder) e Cupons. Marque "Aparece no app" só quando houver anunciante; vaga sem local escolhido é automática (pelo plano).',
  denuncias: 'Ocorrências registradas no app: relato, provas, histórico e atendimento. Conteúdo sensível — acesso restrito à equipe.',
  comunidade: 'Pessoas denunciadas no "Eu vou" (assédio, foto imprópria, perfil falso, menor de 18…). Mude a situação, anote e, se precisar, tire a pessoa da comunidade.',
  publico: 'Números somados e anônimos de uma casa (período) ou de uma festa, para enviar à marca patrocinadora em PDF. Nunca nomes.',
  acoes: 'Campanhas de patrocinadores: etiquete cupons, festas e banners e gere o relatório com quem foi de verdade.',
  instagram: 'Posts que as casas publicaram. Marque com o tick e suba no lugar da casa (só quando ela deixou).',
  mapa: 'A Home e a página de categoria do app, de cima para baixo: o que aparece em cada parte, o que está no ar agora e onde edita.',
};

export default function AdminPage() {
  const router = useRouter();
  const [carregando, setCarregando] = useState(true);
  const [autorizado, setAutorizado] = useState(false);
  // Segundo fator (app autenticador): 'ok' = sessão já em nível aal2; senão o painel só mostra a tela do código.
  const [mfa, setMfa] = useState<'verificando' | 'ok' | 'cadastrar' | 'verificar'>('verificando');

  // Rodada 44 — nova navegação em abas pedida pela Andrea: Aba 1
  // "Aprovações" (fluxo de aprovação, tudo que já existia) e uma tela
  // dedicada a buscar/filtrar estabelecimentos e atribuir
  // selos/destaques.
  //
  // Rodada 45: essa segunda aba ganhou sub-abas Locais/Eventos, porque a
  // Andrea achou confuso tudo junto.
  //
  // Rodada 46: a Andrea ainda achou confuso — "Eventos" sobe de sub-aba
  // pra aba própria, no mesmo nível de "Locais". `subAbaCategorias` saiu
  // de existir; `aba` agora cobre os três níveis direto.
  const [subAprov, setSubAprov] = useState<SubAprov>('todas');
  // 14/12/2026: "Tudo" mostra só o que é aprovação de verdade; contatos e acessos têm a própria entrada no menu.
  const ver = (k: SubAprov) => subAprov === k || (subAprov === 'todas' && k !== 'leads' && k !== 'acesso');
  const [buscaAcesso, setBuscaAcesso] = useState('');
  const [novaFesta, setNovaFesta] = useState(false); // 14/12/2026: "+ Nova festa" no topo de todas as abas
  const [posicaoLocalId, setPosicaoLocalId] = useState<string | null>(null);
  const [aba, setAba] = useState<'visao' | 'aprovacoes' | 'locais' | 'eventos' | 'fundador' | 'destinos' | 'roteiros' | 'push' | 'whatsapp' | 'rodizio' | 'banners' | 'vitrine' | 'categorias' | 'denuncias' | 'comunidade' | 'publico' | 'acoes' | 'instagram' | 'mapa' | 'relatorio'>('visao');
  const [filtroPrincipal, setFiltroPrincipal] = useState<string>('todas');
  // Rodada 46 — filtro só da aba Eventos: "O que Fazer Hoje" (destaque_secoes
  // contém 'hoje', mesmo mecanismo que locais já tinham) vs todos.
  const [filtroEventos, setFiltroEventos] = useState<'todos' | 'hoje' | 'encerradas'>('todos');
  const [buscaLocal, setBuscaLocal] = useState('');
  const [buscaEvento, setBuscaEvento] = useState('');
  // Rodada 89 — listas grandes: mostra 25 por vez ("Mostrar mais") para continuar rápido com 100+ locais.
  const [limiteLocais, setLimiteLocais] = useState(25);
  const [filtroPlano, setFiltroPlano] = useState<'todos' | 'pagos' | 'sem_plano'>('todos');
  const [limiteEventos, setLimiteEventos] = useState(25);
  const [menuAberto, setMenuAberto] = useState(false);
  // Menu lateral recolhível: cada grupo (Operação, Catálogo…) e a lista de filas dentro de Aprovações. Lembra a escolha neste navegador.
  const [gruposFechados, setGruposFechados] = useState<Record<string, boolean>>({});
  useEffect(() => {
    try { const v = localStorage.getItem('admin_menu_fechados'); if (v) setGruposFechados(JSON.parse(v)); } catch { /* sem armazenamento: segue aberto */ }
  }, []);
  const alternarGrupo = (chave: string) => setGruposFechados((m) => {
    const n = { ...m, [chave]: !m[chave] };
    try { localStorage.setItem('admin_menu_fechados', JSON.stringify(n)); } catch { /* ignora */ }
    return n;
  });
  useEffect(() => { setLimiteLocais(25); }, [buscaLocal, filtroPrincipal, filtroPlano]);
  useEffect(() => { setLimiteEventos(25); }, [buscaEvento, filtroEventos]);
  const [experienciaAberta, setExperienciaAberta] = useState<Record<string, boolean>>({});
  // Rodada 48 — pedido direto da Andrea: "poder expandir os bares pros
  // dados (menos confuso quando tivermos vários)" — antes, o card de
  // cada estabelecimento/evento mostrava TUDO sempre aberto (checkboxes,
  // Escolha pela Experiência, upload de foto/conteúdo) — com poucos
  // locais era só uma rolagem grande, mas com muitos vira uma parede de
  // formulário. Fechado por padrão (a linha "Aparece em: ..." continua
  // sempre visível, então dá pra confirmar o essencial sem abrir nada);
  // um clique mostra os controles de edição completos.
  const [localExpandido, setLocalExpandido] = useState<Record<string, boolean>>({});
  // Pedidos da busca global: abrir um destino/roteiro dentro da aba dele (n muda a cada pedido, para reabrir o mesmo item).
  const [pedidoDestino, setPedidoDestino] = useState<{ id: string; n: number } | null>(null);
  const [pedidoRoteiro, setPedidoRoteiro] = useState<{ id: string; n: number } | null>(null);
  const rolarPara = (id: string) => setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
  const [eventoExpandido, setEventoExpandido] = useState<Record<string, boolean>>({});
  // Rodada 48 — upload de flier/arte do evento direto do admin, mesmo
  // espírito de enviandoFoto (locais) abaixo, só que pra eventos.
  const [enviandoFlierId, setEnviandoFlierId] = useState<string | null>(null);

  const [locaisPendentes, setLocaisPendentes] = useState<LocalPendente[]>([]);
  // 02/12/2026 — razão social, várias subcategorias e categorias extras dos pendentes (migration 171; consulta separada).
  const [extra171, setExtra171] = useState<Record<string, { razao_social: string | null; usa_nome_fantasia: boolean | null; subcategorias: string[]; extras: string[] }>>({});
  useEffect(() => {
    const ids = locaisPendentes.map((l) => l.id);
    if (ids.length === 0) return;
    (async () => {
      const { data: a, error } = await supabase.from('locais').select('id, razao_social, usa_nome_fantasia, subcategorias').in('id', ids);
      if (error) return;
      const { data: b } = await supabase.from('local_categorias_extra').select('local_id, categoria').in('local_id', ids);
      const m: Record<string, { razao_social: string | null; usa_nome_fantasia: boolean | null; subcategorias: string[]; extras: string[] }> = {};
      for (const x of (a as any[]) || []) m[x.id] = { razao_social: x.razao_social, usa_nome_fantasia: x.usa_nome_fantasia, subcategorias: x.subcategorias || [], extras: [] };
      for (const x of (b as any[]) || []) m[x.local_id]?.extras.push(x.categoria);
      setExtra171(m);
    })();
  }, [locaisPendentes]);
  const [eventosPendentes, setEventosPendentes] = useState<EventoPendente[]>([]);
  const [docsEventos, setDocsEventos] = useState<Record<string, string>>({});
  const [aprovadosSemConta, setAprovadosSemConta] = useState<AprovadoSemConta[]>([]);
  const [locaisDestaque, setLocaisDestaque] = useState<LocalDestaque[]>([]);
  // Locais liberados para subir pacotes (locais.pode_subir_pacotes, migration 052).
  // Consulta separada e tolerante: se a migration ainda não rodou, o catálogo continua funcionando.
  const [idsPodemPacotes, setIdsPodemPacotes] = useState<Set<string>>(new Set());
  // Arte de destaque da Home por local (locais.arte_destaque_url, migration 055). Consulta tolerante.
  const [artesDestaque, setArtesDestaque] = useState<Record<string, string>>({});
  const [eventosDestaque, setEventosDestaque] = useState<EventoDestaque[]>([]);
  const [eventosComOrganizador, setEventosComOrganizador] = useState<EventoComOrganizador[]>([]);
  const [vinculosPendentes, setVinculosPendentes] = useState<VinculoPendente[]>([]);
  const [leads, setLeads] = useState<LeadInstitucional[]>([]);
  const [interessesPlano, setInteressesPlano] = useState<InteresseNoPlano[]>([]);
  const [processando, setProcessando] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  // Rodada 22 (correção): window.open() depois de um await é bloqueado
  // silenciosamente por pop-up blocker em vários navegadores — a Andrea
  // confirmou que a aprovação funcionava mas o WhatsApp nunca abria. Em
  // vez de depender de abrir sozinho, mostra um cartão fixo na tela com
  // o link (ela clica) e o telefone/senha em texto (pra copiar também).
  const [contaCriada, setContaCriada] = useState<{ nomeLocal: string; telefone: string; senha: string | null; link: string } | null>(null);
  // Rodada 26 — aviso simples pro organizador quando aprovar o evento NÃO
  // cria login (porque o dono do local já gerencia esse evento, ou o
  // organizador já tinha conta) — só avisa que já pode ver o evento no app.
  const [eventoAprovado, setEventoAprovado] = useState<{ titulo: string; telefone: string; link: string } | null>(null);
  // Rodada 36 — mesmo espírito do card de contaCriada (locais) acima, mas
  // pra organizador de evento independente sem conta ainda — aprovar já
  // cria o login (senha por WhatsApp) via /api/aprovar-evento.
  const [eventoContaCriada, setEventoContaCriada] = useState<{ titulo: string; telefone: string; senha: string; contaNova: boolean; link: string } | null>(null);
  // Rodada 41 — rascunho local do "fixar destaque" (seção + prazo) antes
  // de aplicar — os campos precisam ser gravados juntos numa única
  // chamada, por isso não salva a cada clique/tecla.
  //
  // Rodada 43 — trocado de uma seção só (`secao: string`) pra várias ao
  // mesmo tempo (`secoes: string[]`), acompanhando destaque_secoes.
  const [rascunhoFixacao, setRascunhoFixacao] = useState<Record<string, { secoes: string[]; ate: string }>>({});

  const lerRascunhoFixacao = (id: string, secoesAtuais: string[] | null, ateAtual: string | null) =>
    rascunhoFixacao[id] ?? { secoes: secoesAtuais || [], ate: ateAtual ? ateAtual.slice(0, 10) : '' };

  const alternarSecaoRascunho = (
    id: string,
    valor: string,
    secoesAtuais: string[] | null,
    ateAtual: string | null
  ) => {
    const rascunho = lerRascunhoFixacao(id, secoesAtuais, ateAtual);
    const jaMarcado = rascunho.secoes.includes(valor);
    const novasSecoes = jaMarcado ? rascunho.secoes.filter((s) => s !== valor) : [...rascunho.secoes, valor];
    setRascunhoFixacao((atual) => ({ ...atual, [id]: { ...rascunho, secoes: novasSecoes } }));
  };

  // Rodada 43 — pedido direto da Andrea: editar logo/capa, instagram,
  // descrição, fotos e vídeo de qualquer local direto do /admin ("a
  // gente ter mais controle"). Rascunho local dos campos de texto (só
  // grava quando ela clica "Salvar conteúdo"); upload de foto já sobe
  // e grava na hora (não faz sentido rascunho pra isso).
  const [rascunhoConteudo, setRascunhoConteudo] = useState<
    Record<string, { descricao: string; instagram: string; video_url: string; tags: string; bairro_exibicao: string; classificacao_lgbt: string }>
  >({});
  const [enviandoFoto, setEnviandoFoto] = useState<string | null>(null);
  // Rodada 57 — configurações globais (chave/valor, migration 030) e
  // upload da arte de marketing do banner "Membro Fundador" (ver
  // enviarArteMarketing/removerArteMarketing abaixo).
  const [appConfig, setAppConfig] = useState<Record<string, string | null>>({});
  const [enviandoArteMarketing, setEnviandoArteMarketing] = useState(false);
  // Rodada 57 (2ª rodada) — busca da aba "Membro Fundador" nova (separada
  // de buscaLocal, que é da aba "Locais" — Andrea disse "não achei aonde
  // subo a foto menor do membro fundador [...] podemos fazer uma aba do
  // membro fundador", então o upload de logo + toggle saíram de dentro do
  // painel genérico "Conteúdo do local" pra uma aba própria e mais fácil
  // de achar).
  const [buscaFundador, setBuscaFundador] = useState('');

  // Rodada 137 — atalho: abre a ficha do local já aberta em Locais e marcas (usado por "Editar banner").
  const abrirFichaLocal = (id: string, nome: string) => {
    setFiltroPrincipal('todas');
    setBuscaLocal(nome.trim());
    setLocalExpandido((a) => ({ ...a, [id]: true }));
    setAba('locais');
    setTimeout(() => document.getElementById(`banner-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 400);
  };

  const lerRascunhoConteudo = (l: LocalDestaque) =>
    rascunhoConteudo[l.id] ?? {
      descricao: l.descricao || '',
      instagram: l.instagram || '',
      video_url: l.video_url || '',
      tags: (l.tags || []).join(', '),
      bairro_exibicao: l.bairro_exibicao || '',
      classificacao_lgbt: l.classificacao_lgbt || '',
    };

  const carregarFilas = useCallback(async () => {
    const [
      { data: locaisData },
      { data: eventosData },
      { data: aprovadosSemContaData },
      { data: vinculosData },
      { data: leadsData },
      { data: interessesData },
      { data: locaisDestaqueData },
      { data: badgesFundadorData },
      { data: eventosDestaqueData },
      { data: eventosComOrganizadorData },
      { data: appConfigData },
    ] = await Promise.all([
        supabase
          .from('locais')
          .select('id, nome, categoria, subcategoria, cidade, bairro, cnpj, contato_nome, contato_telefone, contato_email, created_at')
          .eq('status', 'pendente')
          .order('created_at', { ascending: true }),
        supabase
          .from('eventos')
          .select('id, titulo, tipo, descricao, data_inicio, data_fim, contato_nome, contato_whatsapp, created_at, local_id, locais(nome)')
          .eq('status', 'pendente')
          .order('created_at', { ascending: true }),
        supabase
          .from('locais')
          .select('id, nome, contato_nome, contato_telefone, contato_email, owner_id')
          .eq('status', 'aprovado')
          .order('created_at', { ascending: true }),
        supabase
          .from('solicitacoes_vinculo_local')
          .select('id, local_id, user_id, documento_informado, criado_em, locais(nome, contato_telefone, contato_email)')
          .eq('status', 'pendente')
          .order('criado_em', { ascending: true }),
        supabase
          .from('leads_institucionais')
          .select('id, origem, nome_organizacao, nome_contato, email, whatsapp, mensagem, status, created_at')
          .eq('status', 'novo')
          .order('created_at', { ascending: true }),
        supabase
          .from('locais')
          .select('id, nome, plano_comercial, plano_comercial_status, contato_nome, contato_telefone, contato_email, plano_comercial_atualizado_em')
          .in('plano_comercial_status', ['interesse', 'aguardando_pagamento'])
          .order('plano_comercial_atualizado_em', { ascending: true }),
        supabase
          .from('locais')
          .select(
            'id, nome, categoria, subcategoria, cidade, bairro, bairro_exibicao, plano_destaque, plano_comercial, plano_comercial_status, destaque_secoes, destaque_ate, experiencias, descricao, instagram, foto_capa_url, logo_url, galeria_fotos, video_url, tags, classificacao_lgbt'
          )
          .eq('status', 'aprovado')
          .order('nome', { ascending: true }),
        // Rodada 37 — selo "Membro Fundador" é um local_badges (não é
        // plano_destaque, ver experience/[tag].tsx no app) — busca junto
        // pra saber quem já tem, e mostrar o toggle certo abaixo.
        supabase
          .from('local_badges')
          .select('local_id, ativo')
          .ilike('rotulo', '%fundador%'),
        // Rodada 38 — eventos aprovados, pra dar destaque manual (mesma
        // lógica do bloco de locais acima) depois de cobrar o R$69.
        //
        // Rodada 46 — antes só buscava eventos FUTUROS: um evento cuja
        // data já passou desaparecia sozinho desta lista, sem nenhuma
        // explicação visível — exatamente o tipo de "por que não sobe"
        // que a Andrea reportou. Agora busca também os últimos 7 dias,
        // pra ela conseguir ver o evento e o aviso de "data já passou"
        // (abaixo) em vez do evento só sumir sem pista nenhuma.
        supabase
          .from('eventos')
          .select('id, titulo, tipo, data_inicio, data_fim, plano_destaque, destaque_secoes, destaque_ate, foto_capa_url, local_id, tags')
          .eq('status', 'aprovado')
          // Rodada 135 — 180 dias para trás: festa encerrada aparece (aba "Encerradas") para trocar a data.
          .gte('data_inicio', new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString())
          .order('data_inicio', { ascending: true }),
        supabase
          .from('eventos')
          .select('id, titulo, contato_nome, contato_whatsapp')
          .eq('status', 'aprovado')
          .not('criado_por', 'is', null)
          .not('contato_whatsapp', 'is', null)
          .order('titulo', { ascending: true }),
        // Rodada 57 — configurações globais do app (chave/valor, migration
        // 030), pra guardar a URL da arte de marketing do banner "Membro
        // Fundador" que a Andrea vai subir aqui (ver appConfig abaixo).
        supabase.from('app_config').select('chave, valor'),
      ]);

    setLocaisPendentes((locaisData as LocalPendente[]) || []);
    setEventosPendentes((eventosData as unknown as EventoPendente[]) || []);
    {
      // CPF/CNPJ do organizador (só controle; tabela privada que só o admin lê). Se a migração 087 ainda não rodou, ignora.
      const idsEv = ((eventosData as unknown as EventoPendente[]) || []).map((e) => e.id);
      if (idsEv.length > 0) {
        const { data: docs } = await supabase.from('eventos_documentos').select('evento_id, documento').in('evento_id', idsEv);
        setDocsEventos(Object.fromEntries(((docs as { evento_id: string; documento: string }[]) || []).map((d) => [d.evento_id, d.documento])));
      } else {
        setDocsEventos({});
      }
    }
    setAprovadosSemConta((aprovadosSemContaData as AprovadoSemConta[]) || []);
    setVinculosPendentes((vinculosData as unknown as VinculoPendente[]) || []);
    setLeads((leadsData as LeadInstitucional[]) || []);
    setInteressesPlano((interessesData as InteresseNoPlano[]) || []);
    const idsComFundadorAtivo = new Set(
      ((badgesFundadorData as { local_id: string; ativo: boolean }[]) || [])
        .filter((b) => b.ativo)
        .map((b) => b.local_id)
    );
    // Rodada 61 — Andrea reportou ordem inconsistente na lista de locais
    // quando o nome foi cadastrado tudo em CAIXA ALTA ou tudo minúsculo.
    // O `.order('nome')` do Supabase/Postgres depende da collation do
    // banco (não é garantidamente "A, a, B, b..." como a gente espera) —
    // reordenar aqui no cliente com localeCompare + sensitivity: 'base'
    // garante ordem alfabética de verdade, ignorando maiúsculas/minúsculas,
    // independente de como cada dono digitou o nome.
    const ordenarPorNome = <T extends { nome: string }>(lista: T[]) =>
      [...lista].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }));
    const ordenarPorTitulo = <T extends { titulo: string }>(lista: T[]) =>
      [...lista].sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR', { sensitivity: 'base' }));

    setLocaisDestaque(
      ordenarPorNome(
        ((locaisDestaqueData as Omit<LocalDestaque, 'fundador'>[]) || []).map((l) => ({
          ...l,
          fundador: idsComFundadorAtivo.has(l.id),
        }))
      )
    );
    {
      const { data: pp, error: ePP } = await supabase.from('locais').select('id').eq('pode_subir_pacotes', true);
      if (!ePP) setIdsPodemPacotes(new Set(((pp as { id: string }[]) || []).map((x) => x.id)));
    }
    // Rodada 135 — arte de destaque 1080×540 removida (o app não usava; coluna apagada na 092).
    setEventosDestaque((eventosDestaqueData as EventoDestaque[]) || []);
    setEventosComOrganizador(ordenarPorTitulo((eventosComOrganizadorData as EventoComOrganizador[]) || []));
    const configMap: Record<string, string | null> = {};
    (((appConfigData as { chave: string; valor: string | null }[]) || [])).forEach((c) => {
      configMap[c.chave] = c.valor;
    });
    setAppConfig(configMap);
  }, []);

  useEffect(() => {
    (async () => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData?.user) {
        router.push('/login');
        return;
      }
      const { data: perfil } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', userData.user.id)
        .maybeSingle();

      if (perfil?.role !== 'admin') {
        setCarregando(false);
        setAutorizado(false);
        return;
      }

      setAutorizado(true);

      // Segundo fator: sem nível aal2 nada do painel carrega (nem as filas).
      const aal = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal.error || aal.data?.currentLevel !== 'aal2') {
        setMfa(aal.data?.nextLevel === 'aal2' ? 'verificar' : 'cadastrar');
        setCarregando(false);
        return;
      }
      setMfa('ok');
      await carregarFilas();
      setCarregando(false);
    })();
  }, [router, carregarFilas]);

  // Rodada 22: aprovar já cria a conta de login do parceiro (por WhatsApp,
  // sem e-mail) e vincula o local, tudo numa chamada só, via
  // /api/aprovar-local (roda com a service_role key, nunca a chave anon do
  // navegador — precisa disso pra poder criar contas de autenticação). Ver
  // 012_aprovacao_gera_login_automatico.sql.
  const aprovarLocal = async (id: string) => {
    setProcessando(id);
    setErro('');
    try {
      const { data: sessao } = await supabase.auth.getSession();
      const token = sessao?.session?.access_token;
      const resp = await fetch('/api/aprovar-local', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ local_id: id }),
      });
      const resultado = await resp.json();
      if (!resp.ok) throw new Error(resultado.error || 'Erro ao aprovar.');

      if (resultado.senha) {
        const mensagem = `TÁ SABENDO? DEU CERTO! Seu cadastro foi efetivado! 🎉\n\nTudo bem? Aqui é o Emerson, do Dicas LGBT+ 🏳️‍🌈\n\nPassando para te parabenizar por decidir fazer do Futuro das Conexões *com* a Comunidade LGBT+ através da parceria com o Dicas LGBT+ App.\n\nO cadastro de "${resultado.nomeLocal}" foi aprovado. 🏳️‍🌈\n\nJá criamos seu acesso ao Portal de Parceiros (fotos, cupons, lista VIP, plano):\n\nLink: ${URL_PORTAL}/login\nLogin (seu WhatsApp): ${resultado.telefone}\nSenha ${resultado.contaNova ? '' : 'nova '}temporária: ${resultado.senha}\n\nDepois de entrar, troque a senha em "Minha Página".\n\nO app já está na App Store e no Google Play, com lançamento oficial para o público na segunda semana de janeiro, e seu espaço já estará lá para a comunidade encontrar.\n\nConte com a gente: pode me chamar aqui no WhatsApp sempre que precisar, seja dúvida, ajuste de foto ou horário, ideia ou qualquer outra coisa.\n\nUm abraço,\nEmerson\nDicas LGBT+`;
        setContaCriada({
          nomeLocal: resultado.nomeLocal,
          telefone: resultado.telefone,
          senha: resultado.senha,
          link: `https://api.whatsapp.com/send?phone=${resultado.telefone}&text=${encodeURIComponent(mensagem)}`,
        });
      } else if (resultado.outraMarca) {
        // Dono que já tem acesso: nova marca na mesma conta. Não vai senha; ele troca de marca no topo do portal.
        const mensagem = `TÁ SABENDO? DEU CERTO! 🎉\n\nTudo bem? Aqui é o Emerson, do Dicas LGBT+ 🏳️‍🌈\n\nO cadastro de "${resultado.nomeLocal}" foi aprovado e já está no seu Portal de Parceiros, na mesma conta que você já usa. No topo da tela você troca entre as suas marcas.\n\nLink: ${URL_PORTAL}/login\nLogin: o seu WhatsApp, com a sua senha de sempre. Se esqueceu a senha, me avise por aqui que eu envio uma nova.\n\nO app já está na App Store e no Google Play, com lançamento oficial para o público na segunda semana de janeiro, e seu espaço já estará lá para a comunidade encontrar.\n\nConte com a gente: pode me chamar aqui no WhatsApp sempre que precisar.\n\nUm abraço,\nEmerson\nDicas LGBT+`;
        setContaCriada({
          nomeLocal: resultado.nomeLocal,
          telefone: resultado.telefone,
          senha: null,
          link: `https://api.whatsapp.com/send?phone=${resultado.telefone}&text=${encodeURIComponent(mensagem)}`,
        });
      }
    } catch (e: any) {
      setErro(e.message || 'Erro ao aprovar.');
    }
    await carregarFilas();
    setProcessando(null);
  };

  const rejeitarLocal = async (l: LocalPendente) => {
    if (!window.confirm(`Rejeitar o cadastro de "${l.nome}"? Ele para de aparecer nesta fila.`)) return;
    setProcessando(l.id);
    setErro('');
    const { error } = await supabase.from('locais').update({ status: 'rejeitado' }).eq('id', l.id);
    if (error) setErro(error.message);
    await carregarFilas();
    setProcessando(null);
  };

  // Rodada 36 — aprovar evento agora passa por /api/aprovar-evento (roda
  // com a service_role key, igual /api/aprovar-local): quando o
  // organizador é independente (sem local com dono, sem conta ainda) e
  // informou WhatsApp no cadastro, a aprovação já cria o login dele pro
  // portal (mesmo espírito da Rodada 22/23 pra locais). Quando o dono do
  // local já gerencia esse evento, ou o organizador já tinha conta, a
  // rota só troca o status — sem criar nada — e aqui cai no aviso simples
  // de sempre (mesmo texto da Rodada 26).
  const aprovarEvento = async (ev: EventoPendente) => {
    setProcessando(ev.id);
    setErro('');
    try {
      const { data: sessao } = await supabase.auth.getSession();
      const token = sessao?.session?.access_token;
      const resp = await fetch('/api/aprovar-evento', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ evento_id: ev.id }),
      });
      const resultado = await resp.json();
      if (!resp.ok) throw new Error(resultado.error || 'Erro ao aprovar.');

      if (resultado.loginCriado && resultado.senha) {
        const mensagem = `Oi! Tudo bem? Aqui é o Emerson, do Dicas LGBT+ 🏳️‍🌈

Agradecemos por fazer parte! O evento "${resultado.tituloEvento}" foi aprovado. 🎉

Já criamos seu acesso ao Portal de Parceiros. Nele você edita a página da sua festa, cria novos eventos, monta Lista VIP e cupons:

Link: ${URL_PORTAL}/login
Login (seu WhatsApp): ${resultado.telefone}
Senha ${resultado.contaNova ? '' : 'nova '}temporária: ${resultado.senha}

Depois de entrar, troque a senha em "Minha Página".

O app já está na App Store e no Google Play, com lançamento oficial para o público na segunda semana de janeiro, e seu evento já estará lá para a comunidade encontrar.

Conte com a gente: pode me chamar aqui no WhatsApp sempre que precisar.

Um abraço,
Emerson
Dicas LGBT+`;
        setEventoContaCriada({
          titulo: resultado.tituloEvento,
          telefone: resultado.telefone,
          senha: resultado.senha,
          contaNova: resultado.contaNova,
          link: `https://api.whatsapp.com/send?phone=${resultado.telefone}&text=${encodeURIComponent(mensagem)}`,
        });
      } else {
        // Sem login novo — mesmo aviso simples de antes. Prioriza as
        // colunas de verdade (015); só cai pro texto da descrição se o
        // evento foi cadastrado ANTES dessa migration.
        const extraido = !ev.contato_whatsapp && ev.descricao ? extrairContatoDescricao(ev.descricao) : null;
        const nomeContato = ev.contato_nome || extraido?.nome || null;
        const whatsappBruto = ev.contato_whatsapp || extraido?.whatsapp || null;
        if (whatsappBruto) {
          const telefone = normalizarTelefoneBR(whatsappBruto);
          const trechoMarca = resultado.outraMarca && resultado.marcaNome
            ? `\n\nSua festa já está no mesmo portal que você usa: no topo da tela, escolha "${resultado.marcaNome}" na lista de marcas para ver e editar os dados dela.`
            : '';
          const mensagem = `Boas notícias${nomeContato ? `, ${nomeContato}` : ''}! Seu evento "${ev.titulo}" foi aprovado no Dicas LGBT+ 🏳️‍🌈.\n\nO app já está na App Store e no Google Play, com lançamento oficial para o público na segunda semana de janeiro, e seu evento já estará lá.${trechoMarca}\n\nPara editar data, descrição, foto, Lista VIP e cupons, use o Portal de Parceiros: ${URL_PORTAL}/login\nSeu login é o seu WhatsApp. Se esqueceu a senha, me avise por aqui que eu envio uma nova.\n\nConte com a gente: pode me chamar aqui no WhatsApp sempre que precisar.\n\nUm abraço,\nEmerson\nDicas LGBT+`;
          setEventoAprovado({
            titulo: ev.titulo,
            telefone,
            link: `https://api.whatsapp.com/send?phone=${telefone}&text=${encodeURIComponent(mensagem)}`,
          });
        }
      }
    } catch (e: any) {
      setErro(e.message || 'Erro ao aprovar.');
    }
    await carregarFilas();
    setProcessando(null);
  };

  // Rodada 39 — pedido da Andrea: poder gerar e reenviar uma senha nova
  // pro organizador que já tem conta, sem precisar ter guardado a antiga
  // (senha só existe em texto puro uma vez, no momento em que é gerada —
  // depois disso é só hash no banco, não tem como "recuperar"). Mesma
  // ideia do botão "Enviar acesso" que locais já têm (Rodada 22).
  const reenviarAcessoEvento = async (ev: EventoComOrganizador) => {
    setProcessando(ev.id);
    setErro('');
    try {
      const { data: sessao } = await supabase.auth.getSession();
      const token = sessao?.session?.access_token;
      const resp = await fetch('/api/aprovar-evento', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ evento_id: ev.id, reenviar: true }),
      });
      const resultado = await resp.json();
      if (!resp.ok) throw new Error(resultado.error || 'Erro ao reenviar acesso.');

      if (resultado.senha) {
        const mensagem = `Oi${ev.contato_nome ? `, ${ev.contato_nome}` : ''}! Aqui é o Emerson, do Dicas LGBT+ 🏳️‍🌈

Segue seu novo acesso ao Portal de Parceiros para o evento "${resultado.tituloEvento}":

Link: ${URL_PORTAL}/login
Login (seu WhatsApp): ${resultado.telefone}
Senha nova temporária: ${resultado.senha}

Depois de entrar, troque a senha em "Minha Página".

Conte com a gente: pode me chamar aqui no WhatsApp sempre que precisar.

Um abraço,
Emerson
Dicas LGBT+`;
        setEventoContaCriada({
          titulo: resultado.tituloEvento,
          telefone: resultado.telefone,
          senha: resultado.senha,
          contaNova: false,
          link: `https://api.whatsapp.com/send?phone=${resultado.telefone}&text=${encodeURIComponent(mensagem)}`,
        });
      }
    } catch (e: any) {
      setErro(e.message || 'Erro ao reenviar acesso.');
    }
    await carregarFilas();
    setProcessando(null);
  };

  const rejeitarEvento = async (ev: EventoPendente) => {
    if (!window.confirm(`Rejeitar o evento "${ev.titulo}"? Ele para de aparecer nesta fila.`)) return;
    setProcessando(ev.id);
    setErro('');
    const { error } = await supabase.from('eventos').update({ status: 'rejeitado' }).eq('id', ev.id);
    if (error) setErro(error.message);
    await carregarFilas();
    setProcessando(null);
  };

  const resolverVinculo = async (v: VinculoPendente, status: 'aprovado' | 'rejeitado') => {
    if (status === 'rejeitado' && !window.confirm(`Rejeitar o pedido de vínculo de "${v.locais?.nome || 'esse local'}"?`)) return;
    setProcessando(v.id);
    setErro('');
    const { error } = await supabase.from('solicitacoes_vinculo_local').update({ status }).eq('id', v.id);
    if (error) setErro(error.message);
    await carregarFilas();
    setProcessando(null);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  const marcarLeadEmContato = async (id: string) => {
    setProcessando(id);
    setErro('');
    const { error } = await supabase.from('leads_institucionais').update({ status: 'em_contato' }).eq('id', id);
    if (error) setErro(error.message);
    await carregarFilas();
    setProcessando(null);
  };

  // Atualizar plano_comercial_status é a única ação de admin que precisa
  // do banco confirmar de verdade que quem está chamando é admin (o
  // trigger protect_plano_comercial_status, na 005, reverte a mudança se
  // não for) — mas como esta tela já é admin-only, o botão só aparece pra
  // quem tem is_admin() = true de qualquer forma.
  const marcarAguardandoPagamento = async (id: string) => {
    setProcessando(id);
    setErro('');
    const { error } = await supabase.from('locais').update({ plano_comercial_status: 'aguardando_pagamento' }).eq('id', id);
    if (error) setErro(error.message);
    await carregarFilas();
    setProcessando(null);
  };

  const confirmarPagamento = async (id: string) => {
    setProcessando(id);
    setErro('');
    const { error } = await supabase.from('locais').update({ plano_comercial_status: 'ativo' }).eq('id', id);
    if (error) setErro(error.message);
    await carregarFilas();
    setProcessando(null);
  };

  // Rodada 29 — seletor manual de plano_destaque (básico/destaque/vip). É
  // a mesma coluna que a Home já usa pra ordenar "Em Alta"/"Dicas Trip" e
  // mostrar o badge "Destaque"/"VIP" — só que até aqui só dava pra mudar
  // rodando SQL direto no Supabase. Atualização local otimista (não
  // espera o recarregamento de toda fila) pra o select responder na hora.
  const atualizarDestaque = async (id: string, plano: 'basico' | 'destaque' | 'vip') => {
    setProcessando(id);
    setErro('');
    setLocaisDestaque((atual) => atual.map((l) => (l.id === id ? { ...l, plano_destaque: plano } : l)));
    const { error } = await supabase.from('locais').update({ plano_destaque: plano }).eq('id', id);
    if (error) {
      setErro(error.message);
      await carregarFilas();
    }
    setProcessando(null);
  };

  // Rodada 38 — mesma ação, mas pra eventos (tabela/coluna diferente).
  const atualizarDestaqueEvento = async (id: string, plano: 'basico' | 'destaque' | 'vip') => {
    setProcessando(id);
    setErro('');
    setEventosDestaque((atual) => atual.map((ev) => (ev.id === id ? { ...ev, plano_destaque: plano } : ev)));
    const { error } = await supabase.from('eventos').update({ plano_destaque: plano }).eq('id', id);
    if (error) {
      setErro(error.message);
      await carregarFilas();
    }
    setProcessando(null);
  };

  // Rodada 41 — "fixar": sobe pro topo da(s) seção(ões) marcada(s) até
  // uma data (ou pra sempre, se não informar). Rodada 43: agora grava um
  // ARRAY (destaque_secoes) em vez de um valor só — dá pra marcar várias
  // seções ao mesmo tempo no mesmo local/evento. Lista vazia = não
  // direcionar nada (só segue a rotação automática semanal por plano
  // pago). destaque_ate vazio grava null (sem prazo) — não é obrigatório.
  const fixarDestaqueLocal = async (id: string, secoes: string[], ate: string) => {
    setProcessando(id);
    setErro('');
    const patch = {
      destaque_secoes: secoes,
      destaque_ate: secoes.length > 0 && ate ? new Date(ate).toISOString() : null,
    };
    setLocaisDestaque((atual) => atual.map((l) => (l.id === id ? { ...l, ...patch } : l)));
    const { error } = await supabase.from('locais').update(patch).eq('id', id);
    if (error) {
      setErro(error.message);
      await carregarFilas();
    }
    setProcessando(null);
  };

  const fixarDestaqueEvento = async (id: string, secoes: string[], ate: string) => {
    setProcessando(id);
    setErro('');
    const patch = {
      destaque_secoes: secoes,
      destaque_ate: secoes.length > 0 && ate ? new Date(ate).toISOString() : null,
    };
    setEventosDestaque((atual) => atual.map((ev) => (ev.id === id ? { ...ev, ...patch } : ev)));
    const { error } = await supabase.from('eventos').update(patch).eq('id', id);
    if (error) {
      setErro(error.message);
      await carregarFilas();
    }
    setProcessando(null);
  };

  // Rodada 43 — salva descrição/instagram/video/tags de um local de uma
  // vez (mesmo espírito do "Aplicar fixação": junta tudo numa chamada só,
  // não grava a cada tecla). Tags são digitadas separadas por vírgula.
  const salvarConteudoLocal = async (l: LocalDestaque) => {
    const rascunho = lerRascunhoConteudo(l);
    setProcessando(l.id);
    setErro('');
    const patch = {
      descricao: rascunho.descricao.trim() || null,
      instagram: rascunho.instagram.trim() || null,
      video_url: rascunho.video_url.trim() || null,
      tags: rascunho.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      bairro_exibicao: rascunho.bairro_exibicao.trim() || null,
      classificacao_lgbt: rascunho.classificacao_lgbt || null,
    };
    setLocaisDestaque((atual) => atual.map((item) => (item.id === l.id ? { ...item, ...patch } : item)));
    const { error } = await supabase.from('locais').update(patch).eq('id', l.id);
    if (error) {
      setErro(error.message);
      await carregarFilas();
    }
    setProcessando(null);
  };

  // Rodada 43 — upload de logo/capa e fotos de galeria direto do
  // /admin, pra qualquer local (não só o dono dele) — a RLS de storage
  // (fotos_locais_insert_dono/update_dono, migration 007) já libera
  // is_admin() pra escrever em qualquer local, então não precisou de
  // migration nova, só esta UI. Mesmo padrão de path já usado no
  // cadastro (FormularioLocal.tsx): `${id}/capa-...` /
  // `${id}/galeria-...` no bucket público fotos-locais.
  const enviarFotoLocal = async (
    local: LocalDestaque,
    arquivo: File,
    destino: 'capa' | 'galeria' | 'logo'
  ) => {
    // Rodada 49 — a Andrea reportou que subiu uma foto de capa (Bar da
    // Gra) e ela não apareceu no app. Causa mais provável: HEIC/HEIF
    // (padrão do iPhone/Fotos no Mac) — o upload em si funciona (bucket
    // aceita qualquer mime type), mas o <Image> do React Native não sabe
    // decodificar esse formato e falha em silêncio. Ver validarFoto.ts.
    const erroFormato = erroFotoNaoSuportada(arquivo);
    if (erroFormato) {
      setErro(erroFormato);
      return;
    }
    setEnviandoFoto(local.id);
    setErro('');
    try {
      const extensao = arquivo.name.split('.').pop() || 'jpg';
      const caminho = `${local.id}/${destino}-${Date.now()}.${extensao}`;
      const { error: erroUpload } = await supabase.storage
        .from('fotos-locais')
        .upload(caminho, arquivo, { cacheControl: '3600', upsert: false });
      if (erroUpload) throw erroUpload;
      const { data } = supabase.storage.from('fotos-locais').getPublicUrl(caminho);
      const url = data.publicUrl;

      const patch =
        destino === 'capa'
          ? { foto_capa_url: url }
          : destino === 'logo'
          ? { logo_url: url }
          : { galeria_fotos: [...(local.galeria_fotos || []), url] };
      setLocaisDestaque((atual) => atual.map((item) => (item.id === local.id ? { ...item, ...patch } : item)));
      const { error: erroUpdate } = await supabase.from('locais').update(patch).eq('id', local.id);
      if (erroUpdate) throw erroUpdate;
    } catch (e: any) {
      setErro(e.message || 'Erro ao enviar foto.');
      await carregarFilas();
    }
    setEnviandoFoto(null);
  };

  // Só remove a referência da galeria (não apaga o arquivo do storage) —
  // consistente com a política de nunca excluir nada de forma
  // destrutiva; um arquivo órfão no bucket não causa problema nenhum.
  const removerFotoGaleria = async (local: LocalDestaque, url: string) => {
    setProcessando(local.id);
    setErro('');
    const patch = { galeria_fotos: (local.galeria_fotos || []).filter((f) => f !== url) };
    setLocaisDestaque((atual) => atual.map((item) => (item.id === local.id ? { ...item, ...patch } : item)));
    const { error } = await supabase.from('locais').update(patch).eq('id', local.id);
    if (error) {
      setErro(error.message);
      await carregarFilas();
    }
    setProcessando(null);
  };

  // Rodada 57 — upload de arte de marketing GLOBAL (não pertence a nenhum
  // local — bucket próprio "arte-marketing" + tabela "app_config", ver
  // migration 030). Primeiro uso: arte especial do banner "Membro
  // Fundador" na Home ("a gente mesmo criará", nas palavras da Andrea) —
  // escrito de forma genérica (recebe a `chave`) pra servir de padrão
  // pra outra arte/config global que aparecer no futuro, sem precisar de
  // upload dedicado novo cada vez.
  const enviarArteMarketing = async (chave: string, arquivo: File) => {
    const erroFormato = erroFotoNaoSuportada(arquivo);
    if (erroFormato) {
      setErro(erroFormato);
      return;
    }
    setEnviandoArteMarketing(true);
    setErro('');
    try {
      const extensao = arquivo.name.split('.').pop() || 'jpg';
      const caminho = `${chave}-${Date.now()}.${extensao}`;
      const { error: erroUpload } = await supabase.storage
        .from('arte-marketing')
        .upload(caminho, arquivo, { cacheControl: '3600', upsert: false });
      if (erroUpload) throw erroUpload;
      const { data } = supabase.storage.from('arte-marketing').getPublicUrl(caminho);
      const url = data.publicUrl;

      const { error: erroUpsert } = await supabase
        .from('app_config')
        .upsert({ chave, valor: url, atualizado_em: new Date().toISOString() }, { onConflict: 'chave' });
      if (erroUpsert) throw erroUpsert;
      setAppConfig((atual) => ({ ...atual, [chave]: url }));
    } catch (e: any) {
      setErro(e.message || 'Erro ao enviar arte.');
    }
    setEnviandoArteMarketing(false);
  };

  // Remove só a referência (chave -> null) — mesmo princípio de nunca
  // apagar arquivo do storage direto (ver removerFotoGaleria acima).
  // Volta o banner "Membro Fundador" pro design padrão sem foto.
  const removerArteMarketing = async (chave: string) => {
    setEnviandoArteMarketing(true);
    setErro('');
    const { error } = await supabase
      .from('app_config')
      .upsert({ chave, valor: null, atualizado_em: new Date().toISOString() }, { onConflict: 'chave' });
    if (error) {
      setErro(error.message);
    } else {
      setAppConfig((atual) => ({ ...atual, [chave]: null }));
    }
    setEnviandoArteMarketing(false);
  };

  // Rodada 37 — toggle do selo "Membro Fundador" (local_badges), separado
  // do plano_destaque acima — é o que faz um local aparecer na seção
  // "Membro Fundador" do app (experience/[tag].tsx). Faz upsert manual
  // porque local_badges não tem unique constraint em (local_id, rotulo).
  const alternarFundador = async (id: string, ativar: boolean) => {
    setProcessando(id);
    setErro('');
    setLocaisDestaque((atual) => atual.map((l) => (l.id === id ? { ...l, fundador: ativar } : l)));

    const { data: existente } = await supabase
      .from('local_badges')
      .select('id')
      .eq('local_id', id)
      .ilike('rotulo', '%fundador%')
      .maybeSingle();

    const { error } = existente
      ? await supabase.from('local_badges').update({ ativo: ativar }).eq('id', existente.id)
      : await supabase
          .from('local_badges')
          .insert({ local_id: id, rotulo: 'Membro Fundador', cor_tag: 'dourado', ativo: ativar });

    if (error) {
      setErro(error.message);
      await carregarFilas();
    }
    setProcessando(null);
  };

  // Rodada 44 — checkboxes de seleção rápida (Em Alta / O que Fazer Hoje
  // / Dicas Trip) da aba nova "Gestão de Categorias e Destaques": ao
  // contrário do "Aplicar seções" da Rodada 41/43 (rascunho + botão),
  // esses aplicam na hora, mesmo espírito do toggle "Membro Fundador"
  // que já existia (alternarFundador acima) — ela pediu "checkboxes de
  // seleção rápida", não um formulário com botão de salvar.
  // Corrige a categoria de um local (cadastro errado). Vale para locais já no catálogo e
  // para os que ainda estão aguardando aprovação.
  const trocarCategoria = async (id: string, nova: string) => {
    setProcessando(id);
    setErro('');
    // Rodada 129 — se a subcategoria atual é de OUTRA categoria da lista do app, ela não vale mais na nova:
    // limpa junto. Texto livre do parceiro (fora das listas) é preservado.
    const item = locaisDestaque.find((i) => i.id === id) ?? locaisPendentes.find((i) => i.id === id);
    const subAtual = (item?.subcategoria ?? '').trim();
    const naNova = (SUBCATEGORIAS_APP[nova]?.itens ?? []).some((i) => i.rotulo === subAtual);
    const deOutraCategoria = !naNova && Object.values(SUBCATEGORIAS_APP).some((g) => g.itens.some((i) => i.rotulo === subAtual));
    const ajuste = subAtual && deOutraCategoria ? { categoria: nova, subcategoria: null } : { categoria: nova };
    setLocaisDestaque((atual) => atual.map((it) => (it.id === id ? { ...it, ...ajuste } : it)));
    setLocaisPendentes((atual) => atual.map((it) => (it.id === id ? { ...it, ...ajuste } : it)));
    const { error } = await supabase.from('locais').update(ajuste).eq('id', id);
    if (error) {
      setErro(error.message);
      await carregarFilas();
    }
    setProcessando(null);
  };

  // Rodada 129 — reflete na tela a subcategoria que acabou de ser salva (componente SubcategoriaAdmin).
  const atualizarSubcategoriaLocal = (id: string, nova: string | null) => {
    setLocaisDestaque((atual) => atual.map((it) => (it.id === id ? { ...it, subcategoria: nova } : it)));
    setLocaisPendentes((atual) => atual.map((it) => (it.id === id ? { ...it, subcategoria: nova } : it)));
  };

  // Sobe/remove a arte de destaque (banner 2:1 do carrossel da Home). Só a equipe faz isso.
  const enviarArteDestaque = async (local: LocalDestaque, arquivo: File | null) => {
    setEnviandoFoto(local.id);
    setErro('');
    try {
      let url: string | null = null;
      if (arquivo) {
        const erroFormato = erroFotoNaoSuportada(arquivo);
        if (erroFormato) throw new Error(erroFormato);
        const extensao = arquivo.name.split('.').pop() || 'jpg';
        const caminho = `${local.id}/arte-destaque-${Date.now()}.${extensao}`;
        const { error: erroUpload } = await supabase.storage.from('fotos-locais').upload(caminho, arquivo, { cacheControl: '3600', upsert: false });
        if (erroUpload) throw erroUpload;
        url = supabase.storage.from('fotos-locais').getPublicUrl(caminho).data.publicUrl;
      }
      const { error: erroUpdate } = await supabase.from('locais').update({ arte_destaque_url: url }).eq('id', local.id);
      if (erroUpdate) throw new Error(`${erroUpdate.message} (rode a migration 055 no Supabase, se ainda não rodou)`);
      setArtesDestaque((atual) => {
        const novo = { ...atual };
        if (url) novo[local.id] = url; else delete novo[local.id];
        return novo;
      });
    } catch (e: any) {
      setErro(e.message || 'Erro ao enviar a arte.');
    }
    setEnviandoFoto(null);
  };

  // Libera/bloqueia o local para cadastrar pacotes de viagem pelo portal dele.
  const alternarPodePacotes = async (id: string, liberar: boolean) => {
    setProcessando(id);
    setErro('');
    setIdsPodemPacotes((atual) => {
      const novo = new Set(atual);
      if (liberar) novo.add(id); else novo.delete(id);
      return novo;
    });
    const { error } = await supabase.from('locais').update({ pode_subir_pacotes: liberar }).eq('id', id);
    if (error) {
      setErro(`${error.message} (rode a migration 052 no Supabase, se ainda não rodou)`);
      await carregarFilas();
    }
    setProcessando(null);
  };

  const alternarSecaoInstantanea = async (l: LocalDestaque, secao: string, marcar: boolean) => {
    setProcessando(l.id);
    setErro('');
    const novasSecoes = marcar
      ? Array.from(new Set([...l.destaque_secoes, secao]))
      : l.destaque_secoes.filter((s) => s !== secao);
    setLocaisDestaque((atual) => atual.map((item) => (item.id === l.id ? { ...item, destaque_secoes: novasSecoes } : item)));
    const { error } = await supabase.from('locais').update({ destaque_secoes: novasSecoes }).eq('id', l.id);
    if (error) {
      setErro(error.message);
      await carregarFilas();
    }
    setProcessando(null);
  };

  // Rodada 48 — mesmo espírito de alternarSecaoInstantanea (locais,
  // acima) só que pra eventos: clicar no checkbox já aplica na hora,
  // sem precisar de um botão "Aplicar" separado. `destaque_ate` (prazo)
  // não é afetado aqui — continua só sendo tocado pelo campo de data +
  // botão "Aplicar prazo", que agora usa ev.destaque_secoes (o valor
  // real/atual) em vez de um rascunho separado das seções.
  const alternarSecaoInstantaneaEvento = async (ev: EventoDestaque, secao: string, marcar: boolean) => {
    setProcessando(ev.id);
    setErro('');
    const novasSecoes = marcar
      ? Array.from(new Set([...ev.destaque_secoes, secao]))
      : ev.destaque_secoes.filter((s) => s !== secao);
    setEventosDestaque((atual) => atual.map((item) => (item.id === ev.id ? { ...item, destaque_secoes: novasSecoes } : item)));
    const { error } = await supabase.from('eventos').update({ destaque_secoes: novasSecoes }).eq('id', ev.id);
    if (error) {
      setErro(error.message);
      await carregarFilas();
    }
    setProcessando(null);
  };

  // Rodada 48 — upload de flier/arte do evento direto do admin, pra
  // qualquer evento (não só o organizador dele) — mesma ideia de
  // enviarFotoLocal abaixo, mas gravando em eventos.foto_capa_url e no
  // bucket fotos-eventos (já existe desde a Rodada 9, RLS já libera
  // is_admin(), sem migration nova). Mesmo limite de 5MB que o portal do
  // parceiro já usa (dashboard/eventos/page.tsx).
  // Rodada 135 — etiquetas da festa com o MESMO vocabulário do app (tipo, para quem, estilo).
  // Troca só as etiquetas desses três grupos e preserva as outras (formato, lista VIP etc.).
  const ESTILOS_FESTA = (GRUPOS_EVENTO.find((g) => g.id === 'musica')?.tags || []).map((r) => ({ slug: slugTag(r), rotulo: r }));
  const salvarEtiquetasEvento = async (ev: EventoDestaque, grupo: 'tipo' | 'publico' | 'estilo', valor: string, marcar = true) => {
    const atuais = ev.tags || [];
    const doGrupo: string[] =
      grupo === 'tipo' ? TIPOS_EVENTO_CADASTRO.map((t) => t.slug) : grupo === 'publico' ? PUBLICO_FESTA_CADASTRO.map((t) => t.slug) : ESTILOS_FESTA.map((t) => t.slug);
    let novas: string[];
    if (grupo === 'estilo') {
      const estilos = atuais.filter((t) => doGrupo.includes(t));
      if (marcar && estilos.length >= 3) { setErro('Até 3 estilos musicais por festa.'); return; }
      novas = marcar ? [...atuais, valor] : atuais.filter((t) => t !== valor);
    } else {
      novas = [...atuais.filter((t) => !doGrupo.includes(t)), ...(valor ? [valor] : [])];
    }
    setErro('');
    setEventosDestaque((a) => a.map((item) => (item.id === ev.id ? { ...item, tags: novas } : item)));
    const { error } = await supabase.from('eventos').update({ tags: novas }).eq('id', ev.id);
    if (error) { setErro(error.message); await carregarFilas(); }
  };

  const enviarFlierEvento = async (ev: EventoDestaque, arquivo: File) => {
    // Rodada 49 — mesmo guard de enviarFotoLocal acima (ver validarFoto.ts):
    // bloqueia HEIC/HEIF antes de gastar upload, já que o app não consegue
    // exibir esse formato.
    const erroFormato = erroFotoNaoSuportada(arquivo);
    if (erroFormato) {
      setErro(erroFormato);
      return;
    }
    if (arquivo.size > 5 * 1024 * 1024) {
      setErro('A imagem do flier precisa ter até 5MB.');
      return;
    }
    setEnviandoFlierId(ev.id);
    setErro('');
    try {
      const extensao = arquivo.name.split('.').pop() || 'jpg';
      const caminho = `${ev.id}/flier-${Date.now()}.${extensao}`;
      const { error: erroUpload } = await supabase.storage
        .from('fotos-eventos')
        .upload(caminho, arquivo, { cacheControl: '3600', upsert: false });
      if (erroUpload) throw erroUpload;
      const { data } = supabase.storage.from('fotos-eventos').getPublicUrl(caminho);
      const url = data.publicUrl;
      setEventosDestaque((atual) => atual.map((item) => (item.id === ev.id ? { ...item, foto_capa_url: url } : item)));
      const { error: erroUpdate } = await supabase.from('eventos').update({ foto_capa_url: url }).eq('id', ev.id);
      if (erroUpdate) throw erroUpdate;
    } catch (e: any) {
      setErro(e.message || 'Erro ao enviar o flier.');
      await carregarFilas();
    }
    setEnviandoFlierId(null);
  };

  // Rodada 44 — seletor único "Escolha pela experiência" (até 3). Cada
  // item marcado é despachado pro mecanismo que já é dono daquele
  // conceito (local_badges pra Membro Fundador, destaque_secoes pra
  // Destaque da Semana, locais.experiencias pros outros 11) — a Andrea
  // vê e marca tudo numa lista só, mas por baixo cada coisa continua
  // gravando onde sempre gravou, sem duplicar estado.
  const alternarExperiencia = async (l: LocalDestaque, opcao: OpcaoExperiencia, marcar: boolean) => {
    const selecaoAtual = l.experiencias || [];
    // Nov/2026 (18/11) — limite pelo plano, igual ao app (app_config 'experiencias_config'):
    // Fundador 3 · Premium 3 · Intermediário 1 · demais 0 (padrão; a equipe muda no Modo equipe › Experiências).
    let limites: Record<string, number> = { fundador: 3, premium: 3, intermediario: 1, demais: 0 };
    try {
      const { data: cfgRow } = await supabase.from('app_config').select('valor').eq('chave', 'experiencias_config').maybeSingle();
      const v = JSON.parse((cfgRow as { valor?: string } | null)?.valor || '{}');
      if (v.limites) limites = { ...limites, ...v.limites };
    } catch { /* usa o padrão */ }
    const planoAtivoL = l.plano_comercial_status === 'ativo' && ['fundador', 'premium', 'intermediario'].includes(l.plano_comercial || '') ? (l.plano_comercial as string) : 'demais';
    const limite = limites[planoAtivoL] ?? 0;
    const marcadasExp = selecaoAtual.length;
    if (marcar && opcao.destino === 'experiencias' && marcadasExp >= limite) {
      setErro(limite === 0
        ? 'O plano deste local não inclui experiências (ele só aparece se a experiência não tiver nenhuma casa paga).'
        : `O plano deste local permite até ${limite} ${limite === 1 ? 'experiência' : 'experiências'}. Desmarque uma antes de marcar outra.`);
      return;
    }
    setErro('');

    if (opcao.destino === 'fundador') {
      await alternarFundador(l.id, marcar);
      return;
    }
    if (opcao.destino === 'selo_dicas') {
      await alternarSecaoInstantanea(l, 'selo_dicas', marcar);
      return;
    }

    setProcessando(l.id);
    const novasExperiencias = marcar
      ? [...(l.experiencias || []), opcao.slug]
      : (l.experiencias || []).filter((e) => e !== opcao.slug);
    setLocaisDestaque((atual) => atual.map((item) => (item.id === l.id ? { ...item, experiencias: novasExperiencias } : item)));
    const { error } = await supabase.from('locais').update({ experiencias: novasExperiencias }).eq('id', l.id);
    if (error) {
      setErro(error.message);
      await carregarFilas();
    }
    setProcessando(null);
  };

  if (carregando) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="animate-spin text-[#E1306C]" size={28} />
      </div>
    );
  }

  if (!autorizado) {
    return (
      <div className="min-h-screen bg-[#0B0B0E] flex flex-col items-center justify-center p-6 text-center text-white">
        <ShieldAlert className="text-[#E1306C] mb-4" size={32} />
        <h1 className="text-xl font-black mb-2">Acesso restrito</h1>
        <p className="text-[#A0A0B2] text-sm">Essa área é só para administradores.</p>
      </div>
    );
  }

  if (mfa === 'cadastrar' || mfa === 'verificar') {
    return <AdminMfa modo={mfa} onConcluido={() => window.location.reload()} onSair={handleLogout} />;
  }

  // Rodada 30 — resumo rápido do que precisa de atenção, pra não ter que
  // rolar as 7 seções pra saber o que tem pendente. Cada pill pula
  // direto pra seção correspondente (âncora), sem precisar de estado
  // novo — só soma o que já está carregado.
  const resumoFilas = [
    { id: 'fila-interesse', label: 'interesses em plano pago', total: interessesPlano.length, cor: 'text-[#E1306C]' },
    { id: 'fila-locais', label: 'locais pendentes', total: locaisPendentes.length, cor: 'text-white' },
    { id: 'fila-eventos', label: 'eventos pendentes', total: eventosPendentes.length, cor: 'text-white' },
    { id: 'fila-vinculos', label: 'vínculos pendentes', total: vinculosPendentes.length, cor: 'text-white' },
  ];
  const totalPendente = resumoFilas.reduce((soma, f) => soma + f.total, 0);

  // Rodada 44 — lista filtrada da aba "Gestão de Categorias e
  // Destaques": chip de filtro principal (categoria ou Em Alta/O que
  // Fazer Hoje) + busca por nome/bairro/cidade, combinados.
  const locaisFiltrados = locaisDestaque.filter((l) => {
    if (!localCombinaComFiltroPrincipal(l, filtroPrincipal)) return false;
    if (filtroPlano === 'pagos' && !pagaPlanoComDireitoADestaque(l)) return false;
    if (filtroPlano === 'sem_plano' && pagaPlanoComDireitoADestaque(l)) return false;
    const termo = buscaLocal.trim().toLowerCase();
    if (!termo) return true;
    return (
      l.nome.toLowerCase().includes(termo) ||
      (l.bairro || '').toLowerCase().includes(termo) ||
      l.cidade.toLowerCase().includes(termo)
    );
  });

  // Rodada 57 (2ª rodada) — lista da aba própria "Membro Fundador": busca
  // simples (nome/bairro/cidade), sem o chip de categoria da aba "Locais"
  // (filtroPrincipal) — aqui qualquer local pode virar Membro Fundador,
  // não faz sentido restringir por categoria.
  const locaisFundadorFiltrados = locaisDestaque.filter((l) => {
    const termo = buscaFundador.trim().toLowerCase();
    if (!termo) return true;
    return (
      l.nome.toLowerCase().includes(termo) ||
      (l.bairro || '').toLowerCase().includes(termo) ||
      l.cidade.toLowerCase().includes(termo)
    );
  });

  // Rodada 47 — contagem de quem tem o Selo Dicas LGBT+ marcado. É só um
  // AVISO, nunca um bloqueio: a Andrea pediu explicitamente ter autonomia
  // pra ajustar mesmo com regra de negócio, "caso necessário devido a
  // demanda" — então passar da faixa recomendada nunca impede marcar mais.
  const totalSeloDicas = locaisDestaque.filter((l) => l.destaque_secoes.includes('selo_dicas')).length;

  // Rodada 45 — mesma busca, agora na aba própria Eventos.
  // Rodada 46 — + filtro "O que Fazer Hoje" (destaque_secoes contém 'hoje').
  // Rodada 135 — festa encerrada = já passou o fim (ou o início, se não tem fim). Some do app.
  const festaEncerrada = (ev: { data_inicio: string; data_fim?: string | null }) =>
    new Date(ev.data_fim || ev.data_inicio).getTime() < Date.now();
  const eventosFiltrados = eventosDestaque.filter((ev) => {
    const termo = buscaEvento.trim().toLowerCase();
    if (termo) return ev.titulo.toLowerCase().includes(termo); // a busca procura em todas, inclusive encerradas
    if (filtroEventos === 'encerradas') return festaEncerrada(ev);
    if (festaEncerrada(ev)) return false;
    if (filtroEventos === 'hoje' && !ev.destaque_secoes.includes('hoje')) return false;
    return true;
  }).sort((a, b) =>
    filtroEventos === 'encerradas' && !buscaEvento.trim()
      ? new Date(b.data_inicio).getTime() - new Date(a.data_inicio).getTime()
      : new Date(a.data_inicio).getTime() - new Date(b.data_inicio).getTime());
  const totalEncerradas = eventosDestaque.filter((ev) => festaEncerrada(ev)).length;
  // Datas (datetime-local) em edição, por festa.
  const paraCampoData = (iso: string | null) => {
    if (!iso) return '';
    const d = new Date(iso);
    const z = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`;
  };
  const salvarDatasEvento = async (ev: EventoDestaque, inicio: string, fim: string) => {
    if (!inicio) { setErro('Escolha a data de início.'); return; }
    if (fim && new Date(fim) < new Date(inicio)) { setErro('O fim precisa ser depois do início.'); return; }
    setErro('');
    setProcessando(ev.id);
    const patch = { data_inicio: new Date(inicio).toISOString(), data_fim: fim ? new Date(fim).toISOString() : null };
    setEventosDestaque((a) => a.map((item) => (item.id === ev.id ? { ...item, ...patch } : item)));
    const { error } = await supabase.from('eventos').update(patch).eq('id', ev.id);
    if (error) { setErro(error.message); await carregarFilas(); }
    setProcessando(null);
  };

  // Rodada 143 — filtros em chips no topo (antes coluna à esquerda). Categoria sem nenhum local não aparece.
  const filtroItem = (slug: string, label: string, qtd: number, vitrine = false) => (
    qtd === 0 && slug !== 'todas' && filtroPrincipal !== slug ? null : (
    <button
      key={slug}
      onClick={() => setFiltroPrincipal(filtroPrincipal === slug && slug !== 'todas' ? 'todas' : slug)}
      className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition ${
        filtroPrincipal === slug
          ? vitrine ? 'bg-[#FFD54F]/15 border-[#FFD54F]/50 text-[#FFD54F]' : 'bg-[#E1306C] border-[#E1306C] text-white'
          : 'border-[#232230] bg-[#161520] text-[#C9C9D6] hover:border-[#E1306C]/50 hover:text-white'
      }`}
    >
      {label}
      <span className={`text-[10px] font-bold ${filtroPrincipal === slug && !vitrine ? 'text-white/80' : 'text-[#8888A0]'}`}>{qtd}</span>
    </button>
    )
  );

  // Etiquetas curtas de cada local (substituem a frase longa "Aparece em: ...").
  const etiquetasLocal = (l: LocalDestaque): { texto: string; cls: string }[] => {
    const e: { texto: string; cls: string }[] = [];
    const VERDE = 'bg-[#4CAF7D]/15 text-[#4CAF7D]';
    const OURO = 'bg-[#FFD54F]/15 text-[#FFD54F]';
    const ROSA = 'bg-[#E1306C]/15 text-[#FF9DB8]';
    const ROXO = 'bg-[#7E57C2]/20 text-[#B39DDB]';
    const ALERTA = 'bg-amber-500/15 text-amber-400';
    if (l.fundador) e.push({ texto: 'Membro Fundador', cls: OURO });
    if (pagaPlanoComDireitoADestaque(l)) e.push({ texto: `Plano ${l.plano_comercial} ativo`, cls: VERDE });
    else if (l.plano_comercial_status === 'interesse' || l.plano_comercial_status === 'aguardando_pagamento') e.push({ texto: 'Plano aguardando pagamento', cls: ALERTA });
    if (l.fundador && l.plano_comercial === 'fundador' && l.plano_comercial_status !== 'ativo') e.push({ texto: 'Selo sem plano ativo', cls: ALERTA });
    if (deveIncluirEm(l, 'em_alta')) e.push({ texto: 'Em Alta', cls: ROSA });
    if (estaFixadoParaHoje(l)) e.push({ texto: 'Hoje', cls: ROSA });
    if (l.categoria === 'turismo' && deveIncluirEm(l, 'dicas_trip')) e.push({ texto: 'Dicas Trip', cls: ROSA });
    if (estaFixadoEm(l, 'patrocinado')) e.push({ texto: 'Patrocinado', cls: ROXO });
    if (l.destaque_secoes.includes('selo_dicas')) e.push({ texto: 'Selo Dicas', cls: ROXO });
    if (l.destaque_secoes.includes('destaque')) e.push({ texto: 'Destaque da semana', cls: ROXO });
    const exp = (l.experiencias || []).length;
    if (exp > 0) e.push({ texto: `${exp} experiência${exp > 1 ? 's' : ''}`, cls: 'bg-[#232230] text-[#A0A0B2]' });
    if (!l.foto_capa_url && !l.logo_url && !(l.galeria_fotos && l.galeria_fotos.length)) e.push({ texto: 'Sem foto', cls: ALERTA });
    if (/^\d{2}\.\d{3}\.\d{3}/.test(l.nome.trim())) e.push({ texto: 'Nome é razão social (ajustar)', cls: ALERTA });
    if (e.length === 0) e.push({ texto: 'Sem vitrine marcada', cls: 'bg-[#232230] text-[#626274]' });
    return e;
  };

  return (
    <div className="min-h-screen md:flex text-white">
      {/* MENU LATERAL — agrupado por tarefa do dia. No celular vira botão "Menu". */}
      <aside className="md:w-60 md:shrink-0 md:sticky md:top-0 md:h-screen md:overflow-y-auto border-b md:border-b-0 md:border-r border-[#232230] bg-[#0E0D14]">
        <div className="flex items-center justify-between px-5 py-4 md:block">
          <div>
            <p className="text-base font-black leading-tight">Dicas LGBT+</p>
            <p className="text-[11px] text-[#8888A0]">Painel de gestão</p>
          </div>
          <button className="md:hidden flex items-center gap-1.5 text-xs font-bold border border-[#232230] rounded-lg px-3 py-1.5" onClick={() => setMenuAberto((v) => !v)} aria-expanded={menuAberto}>
            <Menu size={14} /> Menu
          </button>
        </div>
        <nav className={`${menuAberto ? 'block' : 'hidden'} md:block px-3 pb-4`}>
          {MENU_ADMIN(totalPendente, locaisDestaque.length, eventosDestaque.length, locaisDestaque.filter((l) => l.fundador).length, { interesse: interessesPlano.length, locais: locaisPendentes.length, eventos: eventosPendentes.length, vinculos: vinculosPendentes.length, leads: leads.length, acesso: aprovadosSemConta.filter((l) => !l.owner_id).length }).map((g) => (
            <div key={g.grupo} className="mb-4">
              <button
                type="button"
                onClick={() => alternarGrupo(g.grupo)}
                aria-expanded={!gruposFechados[g.grupo]}
                className="w-full flex items-center justify-between px-2 mb-1 text-[10px] font-bold uppercase tracking-wider text-[#626274] hover:text-white transition"
              >
                <span>{g.grupo}</span>
                {gruposFechados[g.grupo] ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
              </button>
              {!gruposFechados[g.grupo] && g.itens.map((it) => {
                const Icone = it.icone;
                const ativo = it.irPara ? (aba === 'aprovacoes' && subAprov === it.irPara) : aba === it.id && (it.id !== 'aprovacoes' || subAprov === 'todas');
                return (
                  <div key={it.id}>
                  <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      if (it.irPara) { setAba('aprovacoes'); setSubAprov(it.irPara); }
                      else { setAba(it.id as typeof aba); if (it.id === 'aprovacoes') setSubAprov('todas'); }
                      setMenuAberto(false);
                    }}
                    aria-current={ativo ? 'page' : undefined}
                    className={`flex-1 min-w-0 flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-semibold transition ${ativo ? 'bg-[#E1306C]/15 text-white' : 'text-[#A0A0B2] hover:bg-[#1D1C29] hover:text-white'}`}
                  >
                    <Icone size={16} className={ativo ? 'text-[#E1306C]' : ''} />
                    <span className="flex-1 text-left truncate">{it.rotulo}</span>
                    {it.badge != null && it.badge > 0 && (
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${it.alerta ? 'bg-[#E1306C] text-white' : 'bg-[#232230] text-[#A0A0B2]'}`}>{it.badge}</span>
                    )}
                  </button>
                  {it.subs && (
                    <button
                      type="button"
                      onClick={() => alternarGrupo(`${it.id}-subs`)}
                      aria-expanded={!gruposFechados[`${it.id}-subs`]}
                      aria-label={gruposFechados[`${it.id}-subs`] ? 'Mostrar as filas' : 'Esconder as filas'}
                      className="shrink-0 p-1.5 rounded-md text-[#8888A0] hover:text-white hover:bg-[#1D1C29] transition"
                    >
                      {gruposFechados[`${it.id}-subs`] ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                    </button>
                  )}
                  </div>
                  {it.subs && !gruposFechados[`${it.id}-subs`] && (
                    <div className="ml-4 mt-1 mb-1 pl-2 border-l border-[#232230] space-y-0.5">
                      {it.subs.map((sub) => {
                        const subAtivo = aba === it.id && subAprov === sub.id;
                        return (
                          <button
                            key={sub.id}
                            onClick={() => { setAba('aprovacoes'); setSubAprov(sub.id); setMenuAberto(false); }}
                            aria-current={subAtivo ? 'page' : undefined}
                            className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-[13px] font-medium transition ${subAtivo ? 'bg-[#E1306C]/15 text-white' : 'text-[#8888A0] hover:bg-[#1D1C29] hover:text-white'}`}
                          >
                            <span className="flex-1 text-left truncate">{sub.rotulo}</span>
                            {sub.badge != null && (
                              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${sub.badge > 0 ? 'bg-[#E1306C]/20 text-[#FF7AA8]' : 'text-[#626274]'}`}>{sub.badge}</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  </div>
                );
              })}
            </div>
          ))}
          <button onClick={handleLogout} className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-[#626274] hover:text-white hover:bg-[#1D1C29]">
            <LogOut size={16} /> Sair
          </button>
        </nav>
      </aside>

      <main className="flex-1 min-w-0 p-5 md:p-8 max-w-6xl">
      {/* Busca global: acha qualquer local, festa, destino ou roteiro e abre direto para editar (tecla "/" ou Ctrl+K). */}
      <BuscaGlobal
        locais={locaisDestaque.map((l) => ({ id: l.id, nome: l.nome, categoria: l.categoria, bairro: l.bairro, cidade: l.cidade, fundador: l.fundador }))}
        eventos={eventosDestaque.map((e) => ({ id: e.id, titulo: e.titulo }))}
        rotuloCategoria={(c) => CATEGORIA_REAL_LABEL_ADMIN[c] || c}
        onAbrirLocal={(l) => {
          setAba('locais');
          setFiltroPrincipal('todas');
          setFiltroPlano('todos');
          setBuscaLocal(l.nome);
          setLocalExpandido((atual) => ({ ...atual, [l.id]: true }));
          rolarPara(`local-${l.id}`);
        }}
        onAbrirEvento={(e) => {
          setAba('eventos');
          setFiltroEventos('todos');
          setBuscaEvento(e.titulo);
          setEventoExpandido((atual) => ({ ...atual, [e.id]: true }));
          rolarPara(`evento-${e.id}`);
        }}
        onAbrirDestino={(slug) => {
          setAba('destinos');
          setPedidoDestino((p) => ({ id: slug, n: (p?.n ?? 0) + 1 }));
        }}
        onAbrirRoteiro={(id) => {
          setAba('roteiros');
          setPedidoRoteiro((p) => ({ id, n: (p?.n ?? 0) + 1 }));
        }}
      />
      <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
      <p className="text-[10px] font-bold uppercase tracking-wider text-[#626274] mb-1">{GRUPO_DA_ABA[aba]}</p>
      <h1 className="text-2xl font-black mb-1">{aba === 'aprovacoes' && (subAprov === 'leads' || subAprov === 'acesso') ? TITULO_SUB[subAprov] : aba === 'aprovacoes' && subAprov !== 'todas' ? `Aprovações · ${TITULO_SUB[subAprov]}` : TITULO_ABA[aba]}</h1>
      <p className="text-[#A0A0B2] text-xs mb-6">{aba === 'aprovacoes' && subAprov === 'leads' ? SUBTITULO_ABA.contatos : aba === 'aprovacoes' && subAprov === 'acesso' ? SUBTITULO_ABA.acessos : aba === 'aprovacoes' && subAprov !== 'todas' ? 'Use o menu à esquerda, embaixo de Aprovações, para trocar de fila. Clique em "Aprovações" para ver tudo junto.' : SUBTITULO_ABA[aba]}</p>
      </div>
      <button onClick={() => setNovaFesta(true)} className="shrink-0 bg-[#E1306C] hover:bg-[#c92a60] text-white text-sm font-bold px-4 py-2.5 rounded-xl flex items-center gap-2 shadow-lg shadow-[#E1306C]/20">
        <CalendarDays size={16} /> Nova festa
      </button>
      </div>
      {novaFesta && <NovaFestaAdm aoFechar={() => setNovaFesta(false)} aoPublicar={() => void carregarFilas()} />}

      {aba === 'visao' && <PainelVisaoGeral pendencias={totalPendente} onIrPara={(a) => setAba(a as typeof aba)} />}

      {contaCriada && (
        <div className="bg-[#4CAF7D]/10 border border-[#4CAF7D]/30 text-[#4CAF7D] p-4 rounded-xl text-xs mb-6">
          <p className="font-bold mb-2">
            ✅ "{contaCriada.nomeLocal}" aprovado{contaCriada.senha ? ' e conta criada' : ' como nova marca de uma conta que já existe (a senha não foi trocada)'} — o navegador pode ter bloqueado a
            abertura automática do WhatsApp, então aqui está tudo pra enviar manualmente:
          </p>
          <p className="text-[#D0D0E0] mb-2">
            Telefone: <b>{contaCriada.telefone}</b>{contaCriada.senha ? <> · Senha temporária: <b>{contaCriada.senha}</b></> : ' · usa a senha que já tem'}
          </p>
          <div className="flex items-center gap-3">
            <a
              href={contaCriada.link}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-[#25D366] text-black font-bold px-3 py-1.5 rounded-lg inline-block"
            >
              Abrir WhatsApp
            </a>
            <button onClick={() => setContaCriada(null)} className="text-[#A0A0B2] hover:text-white">
              Fechar
            </button>
          </div>
        </div>
      )}

      {eventoContaCriada && (
        <div className="bg-[#4CAF7D]/10 border border-[#4CAF7D]/30 text-[#4CAF7D] p-4 rounded-xl text-xs mb-6">
          <p className="font-bold mb-2">
            ✅ "{eventoContaCriada.titulo}" aprovado e conta criada — o navegador pode ter bloqueado a
            abertura automática do WhatsApp, então aqui está tudo pra enviar manualmente:
          </p>
          <p className="text-[#D0D0E0] mb-2">
            Telefone: <b>{eventoContaCriada.telefone}</b> · Senha temporária: <b>{eventoContaCriada.senha}</b>
          </p>
          <div className="flex items-center gap-3">
            <a
              href={eventoContaCriada.link}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-[#25D366] text-black font-bold px-3 py-1.5 rounded-lg inline-block"
            >
              Abrir WhatsApp
            </a>
            <button onClick={() => setEventoContaCriada(null)} className="text-[#A0A0B2] hover:text-white">
              Fechar
            </button>
          </div>
        </div>
      )}

      {eventoAprovado && (
        <div className="bg-[#4CAF7D]/10 border border-[#4CAF7D]/30 text-[#4CAF7D] p-4 rounded-xl text-xs mb-6">
          <p className="font-bold mb-2">
            ✅ "{eventoAprovado.titulo}" aprovado — clique pra avisar o organizador por WhatsApp:
          </p>
          <p className="text-[#D0D0E0] mb-2">
            Telefone: <b>{eventoAprovado.telefone}</b>
          </p>
          <div className="flex items-center gap-3">
            <a
              href={eventoAprovado.link}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-[#25D366] text-black font-bold px-3 py-1.5 rounded-lg inline-block"
            >
              Abrir WhatsApp
            </a>
            <button onClick={() => setEventoAprovado(null)} className="text-[#A0A0B2] hover:text-white">
              Fechar
            </button>
          </div>
        </div>
      )}

      {erro && <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-xl text-xs mb-6">{erro}</div>}

      {aba === 'aprovacoes' && (
      <>
      {ver('hospedagem') && (
        <>
          <PainelValidacaoHospedagem />
          <PainelPontosProximos />
        </>
      )}
      {subAprov === 'todas' && totalPendente === 0 && (
        <div className="flex flex-wrap gap-2 mb-8">
          <span className="text-xs bg-[#4CAF7D]/10 text-[#4CAF7D] border border-[#4CAF7D]/30 px-3 py-1.5 rounded-full font-bold">
            Tudo em dia — nada pendente agora
          </span>
        </div>
      )}

      {ver('interesse') && (
      <section className="mb-10" id="fila-interesse">
        <h2 className="text-base font-bold mb-3 text-[#E1306C]">
          💰 Parceiros interessados em plano pago ({interessesPlano.length})
        </h2>
        <p className="text-xs text-[#626274] mb-3">
          Esta é a fila que sustenta o negócio — ninguém vira assinante sem alguém aqui cobrar por
          Pix/WhatsApp e confirmar.
        </p>
        <div className="space-y-3">
          {interessesPlano.length === 0 && <p className="text-xs text-[#626274]">Nenhum interesse pendente agora.</p>}
          {interessesPlano.map((it) => (
            <div key={it.id} className="bg-[#161520] border border-[#E1306C]/30 rounded-xl p-4 flex justify-between items-start gap-4">
              <div>
                <h3 className="font-bold text-sm">{it.nome}</h3>
                <p className="text-xs text-[#E1306C] font-bold capitalize">
                  {it.plano_comercial} — {PLANO_PRECO[it.plano_comercial] || ''}
                  {it.plano_comercial_status === 'aguardando_pagamento' ? ' (já em contato)' : ' (novo pedido)'}
                </p>
                <p className="text-xs text-[#626274] mt-1">
                  Contato: {it.contato_nome || '—'} · {it.contato_telefone || '—'} · {it.contato_email || '—'}
                </p>
                <p className={`text-xs mt-1 ${corDias(diasDesde(it.plano_comercial_atualizado_em))}`}>
                  Esperando {textoDias(diasDesde(it.plano_comercial_atualizado_em))}
                  {diasDesde(it.plano_comercial_atualizado_em) >= 7 ? ' — esfriando, chama de novo' : ''}
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                {it.plano_comercial_status === 'interesse' && (
                  <button
                    onClick={() => marcarAguardandoPagamento(it.id)}
                    disabled={processando === it.id}
                    className="bg-[#232230] text-white text-xs font-bold px-3 py-2 rounded-lg hover:bg-[#2D2B3D]"
                  >
                    Já entrei em contato
                  </button>
                )}
                <button
                  onClick={() => confirmarPagamento(it.id)}
                  disabled={processando === it.id}
                  className="bg-[#4CAF7D]/10 text-[#4CAF7D] border border-[#4CAF7D]/30 text-xs font-bold px-3 py-2 rounded-lg hover:bg-[#4CAF7D]/20"
                >
                  Pagamento confirmado — ativar
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
      )}

      {ver('locais') && (
      <section className="mb-10" id="fila-locais">
        <h2 className="text-base font-bold mb-3">Locais pendentes de aprovação ({locaisPendentes.length})</h2>
        <div className="space-y-3">
          {locaisPendentes.length === 0 && <p className="text-xs text-[#626274]">Nenhum pendente.</p>}
          {locaisPendentes.map((l) => (
            <div key={l.id} className="bg-[#161520] border border-[#232230] rounded-xl p-4 hover:border-[#33324A] transition">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold text-sm truncate">{l.nome}</h3>
                  {extra171[l.id]?.razao_social && (
                    <p className="text-[11px] text-[#8888A0] truncate">Razão social: {extra171[l.id].razao_social}{extra171[l.id].usa_nome_fantasia === false ? ' (usa a razão social no app)' : ''}</p>
                  )}
                  <p className="text-xs text-[#8888A0] mt-0.5 truncate">
                    {CATEGORIA_REAL_LABEL_ADMIN[l.categoria] || l.categoria}
                    {(extra171[l.id]?.extras || []).length > 0 && <> <span className="text-[#626274]">+ {(extra171[l.id].extras).map(rotuloCategoria).join(', ')} (só lista)</span></>}
                    {' '}· {[l.bairro, l.cidade].filter(Boolean).join(', ') || '—'}
                  </p>
                  {(extra171[l.id]?.subcategorias || []).length > 1 && (
                    <p className="text-[11px] text-[#626274] truncate">Tipos: {extra171[l.id].subcategorias.join(', ')}</p>
                  )}
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${diasDesde(l.created_at) >= 3 ? 'bg-[#FFB74D]/15 text-[#FFB74D]' : 'bg-[#232230] text-[#A0A0B2]'}`}>
                      Esperando {textoDias(diasDesde(l.created_at))}
                    </span>
                    {!l.cnpj && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FFB74D]/15 text-[#FFB74D]">Sem CNPJ/CPF</span>}
                  </div>
                  <p className="text-[11px] text-[#626274] mt-2">
                    CNPJ/CPF {l.cnpj || '—'} · Contato: {l.contato_nome || '—'} · {l.contato_telefone || '—'} · {l.contato_email || '—'}
                  </p>
                  <div className="mt-3 flex flex-wrap items-start gap-2">
                    <span className="pt-2 text-[11px] font-bold text-[#D0D0E0]">Subcategoria</span>
                    <SubcategoriaAdmin
                      key={`${l.id}-${l.categoria}`}
                      localId={l.id}
                      categoria={l.categoria}
                      valor={l.subcategoria}
                      aoSalvar={(novo) => atualizarSubcategoriaLocal(l.id, novo)}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <select
                    value={l.categoria}
                    onChange={(e) => trocarCategoria(l.id, e.target.value)}
                    disabled={processando === l.id}
                    className="bg-[#0B0B0E] border border-[#232230] rounded-lg text-xs font-bold px-2.5 py-2 disabled:opacity-40"
                    title="Corrija a categoria antes de aprovar, se o cadastro veio errado"
                    aria-label="Categoria"
                  >
                    {!CATEGORIA_REAL_LABEL_ADMIN[l.categoria] && <option value={l.categoria}>{l.categoria}</option>}
                    {CATEGORIAS_EDITAVEIS.map(([v, rotulo]) => <option key={v} value={v}>Categoria: {rotulo}</option>)}
                  </select>
                  <button
                    onClick={() => aprovarLocal(l.id)}
                    disabled={processando === l.id}
                    className="bg-[#4CAF7D]/10 text-[#4CAF7D] border border-[#4CAF7D]/30 px-3 py-2 rounded-lg hover:bg-[#4CAF7D]/20 text-xs font-bold flex items-center gap-1.5"
                    title="Aprovar (já cria o login do parceiro e manda por WhatsApp)"
                  >
                    <Check size={14} /> Aprovar
                  </button>
                  <button
                    onClick={() => rejeitarLocal(l)}
                    disabled={processando === l.id}
                    className="bg-red-500/10 text-red-400 border border-red-500/30 px-3 py-2 rounded-lg hover:bg-red-500/20 text-xs font-bold flex items-center gap-1.5"
                    title="Rejeitar"
                  >
                    <X size={14} /> Rejeitar
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
      )}

      {ver('eventos') && (
      <section className="mb-10" id="fila-eventos">
        <h2 className="text-base font-bold mb-3">Eventos/festas pendentes de aprovação ({eventosPendentes.length})</h2>
        <div className="space-y-3">
          {eventosPendentes.length === 0 && <p className="text-xs text-[#626274]">Nenhum pendente.</p>}
          {eventosPendentes.map((ev) => (
            <div key={ev.id} className="bg-[#161520] border border-[#232230] rounded-xl p-4 flex justify-between items-start gap-4">
              <div>
                <h3 className="font-bold text-sm">
                  {ev.titulo} <span className="text-[#626274] font-normal capitalize">— {ev.tipo}</span>
                </h3>
                <p className="text-xs text-[#A0A0B2] mt-1">
                  {new Date(ev.data_inicio).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                  {ev.data_fim ? ` até ${new Date(ev.data_fim).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : ''}
                </p>
                {ev.descricao && (
                  <p className="text-xs text-[#626274] mt-1 whitespace-pre-line">{ev.descricao}</p>
                )}
                {docsEventos[ev.id] ? (
                  <p className="text-xs text-[#A0A0B2] mt-1">
                    {docsEventos[ev.id].length === 11 ? 'CPF' : 'CNPJ'} do organizador (controle): <b className="text-white">{docsEventos[ev.id]}</b>
                  </p>
                ) : ev.local_id ? (
                  <p className="text-xs text-[#4CAF7D] mt-1">Festa da casa parceira {ev.locais?.nome || ''} · dados no cadastro da casa (não precisa de CPF/CNPJ).</p>
                ) : (
                  <p className="text-xs text-amber-400 mt-1">Sem CPF/CNPJ informado.</p>
                )}
                <p className={`text-xs mt-1 ${corDias(diasDesde(ev.created_at))}`}>
                  Esperando {textoDias(diasDesde(ev.created_at))}
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  onClick={() => aprovarEvento(ev)}
                  disabled={processando === ev.id}
                  className="bg-[#4CAF7D]/10 text-[#4CAF7D] border border-[#4CAF7D]/30 p-2 rounded-lg hover:bg-[#4CAF7D]/20"
                  title="Aprovar"
                >
                  <Check size={16} />
                </button>
                <button
                  onClick={() => rejeitarEvento(ev)}
                  disabled={processando === ev.id}
                  className="bg-red-500/10 text-red-400 border border-red-500/30 p-2 rounded-lg hover:bg-red-500/20"
                  title="Rejeitar"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
      )}

      {ver('acesso') && (
      <section className="mb-10">
        {/* 14/12/2026 — só a casa SEM login é pendência. As demais já têm acesso: aqui é só para reenviar senha. */}
        <div className="flex flex-wrap gap-2 mb-4">
          <span className={`text-xs font-bold px-3 py-1.5 rounded-full border ${aprovadosSemConta.some((l) => !l.owner_id) ? 'bg-[#F2C94C]/10 text-[#F2C94C] border-[#F2C94C]/30' : 'bg-[#4CAF7D]/10 text-[#4CAF7D] border-[#4CAF7D]/30'}`}>
            {aprovadosSemConta.filter((l) => !l.owner_id).length === 0 ? 'Todas as casas aprovadas já têm login' : `${aprovadosSemConta.filter((l) => !l.owner_id).length} casa(s) aprovada(s) ainda sem login`}
          </span>
          <span className="text-xs font-bold px-3 py-1.5 rounded-full border bg-[#232230] text-[#A0A0B2] border-[#232230]">
            {aprovadosSemConta.filter((l) => !!l.owner_id).length} com login
          </span>
        </div>
        <h2 className="text-base font-bold mb-1">Reenviar senha para uma casa</h2>
        <p className="text-xs text-[#626274] mb-3">
          Use quando a casa esqueceu a senha ou nunca entrou. Gera uma senha provisória nova e abre o WhatsApp com a mensagem pronta.
          A senha antiga para de funcionar.
        </p>
        <input value={buscaAcesso} onChange={(e) => setBuscaAcesso(e.target.value)} placeholder="Buscar casa pelo nome"
          className="w-full max-w-md bg-[#0F0E15] border border-[#232230] rounded-lg px-3 py-2 text-sm mb-3 focus:outline-none focus:border-[#E1306C]" />
        <div className="space-y-3">
          {aprovadosSemConta.length === 0 && <p className="text-xs text-[#626274]">Nenhuma casa aprovada ainda.</p>}
          {aprovadosSemConta
            .filter((l) => !buscaAcesso.trim() || l.nome.toLowerCase().includes(buscaAcesso.trim().toLowerCase()))
            .sort((a, b) => Number(!!a.owner_id) - Number(!!b.owner_id) || a.nome.localeCompare(b.nome))
            .slice(0, buscaAcesso.trim() ? 50 : 12)
            .map((l) => (
            <div key={l.id} className="bg-[#161520] border border-[#232230] rounded-xl p-4 flex justify-between items-center gap-4">
              <div>
                <h3 className="font-bold text-sm">{l.nome}</h3>
                <p className="text-xs text-[#626274] mt-1">
                  {l.contato_nome || '—'} · {l.contato_telefone || 'sem telefone cadastrado'} · {l.contato_email || '—'}
                  {l.owner_id ? ' · já tem login' : <span className="text-[#F2C94C]"> · ainda sem login</span>}
                </p>
              </div>
              <button
                onClick={() => aprovarLocal(l.id)}
                disabled={processando === l.id || !l.contato_telefone}
                className="bg-[#25D366]/10 text-[#25D366] border border-[#25D366]/30 text-xs font-bold px-3 py-2 rounded-lg hover:bg-[#25D366]/20 flex items-center gap-1.5 shrink-0 disabled:opacity-40"
                title={!l.contato_telefone ? 'Sem WhatsApp cadastrado' : 'Enviar acesso'}
              >
                <MessageCircle size={14} /> {l.owner_id ? 'Reenviar senha' : 'Enviar acesso'}
              </button>
            </div>
          ))}
          {!buscaAcesso.trim() && aprovadosSemConta.length > 12 && (
            <p className="text-xs text-[#626274]">Mostrando 12 de {aprovadosSemConta.length}. Busque pelo nome para achar outra casa.</p>
          )}
        </div>
      </section>
      )}

      {ver('acesso') && (
      <section className="mb-10">
        <h2 className="text-base font-bold mb-3">
          Organizadores de evento — reenviar acesso ({eventosComOrganizador.length})
        </h2>
        <p className="text-xs text-[#626274] mb-3">
          Mesma ideia acima, só que pro organizador independente de uma festa (sem local com
          dono). A senha só existe em texto puro uma vez — depois disso é só hash no banco, então
          "reenviar" na verdade gera uma senha nova e manda de novo pelo WhatsApp.
        </p>
        <div className="space-y-3">
          {eventosComOrganizador.length === 0 && (
            <p className="text-xs text-[#626274]">Nenhum organizador com conta própria ainda.</p>
          )}
          {eventosComOrganizador.map((ev) => (
            <div key={ev.id} className="bg-[#161520] border border-[#232230] rounded-xl p-4 flex justify-between items-center gap-4">
              <div>
                <h3 className="font-bold text-sm">{ev.titulo}</h3>
                <p className="text-xs text-[#626274] mt-1">
                  {ev.contato_nome || '—'} · {ev.contato_whatsapp || 'sem telefone'}
                </p>
              </div>
              <button
                onClick={() => reenviarAcessoEvento(ev)}
                disabled={processando === ev.id || !ev.contato_whatsapp}
                className="bg-[#25D366]/10 text-[#25D366] border border-[#25D366]/30 text-xs font-bold px-3 py-2 rounded-lg hover:bg-[#25D366]/20 flex items-center gap-1.5 shrink-0 disabled:opacity-40"
                title={!ev.contato_whatsapp ? 'Sem WhatsApp cadastrado' : 'Enviar acesso'}
              >
                <MessageCircle size={14} /> Enviar acesso
              </button>
            </div>
          ))}
        </div>
      </section>
      )}

      {ver('vinculos') && (
      <section className="mb-10" id="fila-vinculos">
        <h2 className="text-base font-bold mb-3">Pedidos de vínculo de conta ({vinculosPendentes.length})</h2>
        <div className="space-y-3">
          {vinculosPendentes.length === 0 && <p className="text-xs text-[#626274]">Nenhum pendente.</p>}
          {vinculosPendentes.map((v) => (
            <div key={v.id} className="bg-[#161520] border border-[#232230] rounded-xl p-4 flex justify-between items-start gap-4">
              <div>
                <h3 className="font-bold text-sm">{v.locais?.nome || '(local não encontrado)'}</h3>
                <p className="text-xs text-[#A0A0B2]">CNPJ/CPF informado: {v.documento_informado}</p>
                <p className="text-xs text-[#626274] mt-1">
                  Confira o telefone/e-mail do cadastro original ({v.locais?.contato_telefone || '—'} /{' '}
                  {v.locais?.contato_email || '—'}) antes de aprovar.
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  onClick={() => resolverVinculo(v, 'aprovado')}
                  disabled={processando === v.id}
                  className="bg-[#4CAF7D]/10 text-[#4CAF7D] border border-[#4CAF7D]/30 p-2 rounded-lg hover:bg-[#4CAF7D]/20"
                  title="Aprovar vínculo"
                >
                  <Check size={16} />
                </button>
                <button
                  onClick={() => resolverVinculo(v, 'rejeitado')}
                  disabled={processando === v.id}
                  className="bg-red-500/10 text-red-400 border border-red-500/30 p-2 rounded-lg hover:bg-red-500/20"
                  title="Rejeitar"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
      )}

      {ver('leads') && (
      <section id="fila-leads">
        <h2 className="text-base font-bold mb-3">Mensagens novas ({leads.length})</h2>
        <div className="space-y-3">
          {leads.length === 0 && <p className="text-xs text-[#626274]">Nenhum novo.</p>}
          {leads.map((lead) => (
            <div key={lead.id} className="bg-[#161520] border border-[#232230] rounded-xl p-4 flex justify-between items-start gap-4">
              <div>
                <h3 className="font-bold text-sm">{lead.nome_organizacao}</h3>
                <p className="text-xs text-[#A0A0B2] capitalize">{lead.origem.replace(/_/g, ' ')}</p>
                <p className="text-xs text-[#626274] mt-1">
                  {lead.nome_contato || '—'} · {lead.whatsapp || '—'} · {lead.email || '—'}
                </p>
                {lead.mensagem && <p className="text-xs text-[#A0A0B2] mt-1">"{lead.mensagem}"</p>}
              </div>
              <button
                onClick={() => marcarLeadEmContato(lead.id)}
                disabled={processando === lead.id}
                className="bg-[#232230] text-white text-xs font-bold px-3 py-2 rounded-lg hover:bg-[#2D2B3D] shrink-0"
              >
                Marcar em contato
              </button>
            </div>
          ))}
        </div>
      </section>
      )}
      </>
      )}

      {/* Rodada 46 — pedido direto da Andrea: "Eventos" deixa de ser
          sub-aba dentro de "Gestão de Categorias e Destaques" e passa a
          ser uma aba própria, no mesmo nível de "Locais" — ela relatou
          que a mistura ainda confundia mesmo depois da separação em
          sub-abas da Rodada 45. Cada aba agora é 100% independente. */}
      {aba === 'locais' && (
      <>
      {/* Rodada 44 — filtro principal (categorias + Em Alta + O que Fazer
          Hoje) e busca por nome/bairro/cidade, tudo combinado numa lista
          só de estabelecimentos abaixo. */}
      <div>
      {/* FILTROS — Rodada 143: no topo, em chips (pedido da Andrea: mais visual). Busca, categorias, vitrines e plano. */}
      <div className="bg-[#161520] border border-[#232230] rounded-xl p-3 mb-5 space-y-2.5">
        <div className="flex items-center gap-2">
          <Search size={14} className="text-[#626274]" />
          <input
            type="text"
            value={buscaLocal}
            onChange={(e) => setBuscaLocal(e.target.value)}
            placeholder="Buscar por nome, bairro ou cidade..."
            className="flex-1 bg-[#0B0B0E] border border-[#232230] rounded-lg text-xs px-3 py-2"
          />
          <div className="flex rounded-lg border border-[#232230] overflow-hidden shrink-0">
            {([['todos', 'Todos'], ['pagos', 'Plano pago'], ['sem_plano', 'Sem plano']] as const).map(([v, r]) => (
              <button key={v} onClick={() => setFiltroPlano(v)} className={`px-2.5 py-2 text-[11px] font-bold transition ${filtroPlano === v ? 'bg-[#E1306C] text-white' : 'text-[#A0A0B2] hover:text-white'}`}>{r}</button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#626274] w-16 shrink-0">Categoria</span>
          {filtroItem('todas', 'Todas', locaisDestaque.length)}
          {CATEGORIA_CHIPS.filter((c) => c.categoriaReal).map((c) => filtroItem(c.slug, c.label, locaisDestaque.filter((l) => localCombinaComFiltroPrincipal(l, c.slug)).length))}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#626274] w-16 shrink-0">Vitrine</span>
          {filtroItem('em_alta', 'Em Alta', locaisDestaque.filter((l) => localCombinaComFiltroPrincipal(l, 'em_alta')).length, true)}
          {filtroItem('hoje', 'O que Fazer Hoje', locaisDestaque.filter((l) => localCombinaComFiltroPrincipal(l, 'hoje')).length, true)}
          {filtroItem('selo_dicas', 'Selo Dicas LGBT+', locaisDestaque.filter((l) => l.destaque_secoes.includes('selo_dicas')).length, true)}
          {filtroItem('fundador', 'Membros Fundadores', locaisDestaque.filter((l) => l.fundador).length, true)}
        </div>
      </div>

      <div className="min-w-0">
      <section className="mb-10">
        {/* Rodada 143 — contador discreto + explicação recolhida num "?" */}
        <div className="flex items-center justify-between gap-3 mb-3">
          <p className="text-[11px] text-[#8888A0]"><b className="text-[#D0D0E0]">{locaisFiltrados.length}</b>{locaisFiltrados.length !== locaisDestaque.length ? ` de ${locaisDestaque.length}` : ''} {locaisFiltrados.length === 1 ? 'local' : 'locais'}</p>
          <details className="relative text-[11px] text-[#8888A0] shrink-0">
            <summary className="cursor-pointer font-bold text-[#A0A0B2] hover:text-white list-none">? Como as vitrines funcionam</summary>
            <ul className="absolute right-0 z-20 mt-2 w-[380px] bg-[#0B0B0E] border border-[#232230] rounded-lg p-3 space-y-1.5 list-disc list-inside shadow-xl">
              <li><b className="text-[#D0D0E0]">O plano decide a posição</b> (Fundador, Premium, Intermediário, Master): escolha em &quot;Posição no app&quot;.</li>
              <li><b className="text-[#D0D0E0]">Caixas da Home</b> (Em Alta, Recomendados, O que fazer hoje) são escolha da equipe, também para quem não paga. O bloco Destaques é só de plano pago.</li>
              <li><b className="text-[#D0D0E0]">Selo Dicas LGBT+</b> é curadoria da equipe, nunca venda.</li>
              <li><b className="text-[#D0D0E0]">Marcas de festa</b> mostram as festas delas dentro da ficha, com o flier.</li>
            </ul>
          </details>
        </div>
        {totalSeloDicas > 0 && (
          <p className={`text-xs mb-3 ${totalSeloDicas > 8 ? 'text-amber-400' : 'text-[#A0A0B2]'}`}>
            <b className={totalSeloDicas > 8 ? 'text-amber-300' : 'text-[#D0D0E0]'}>Selo Dicas LGBT+</b>:{' '}
            {totalSeloDicas} local{totalSeloDicas !== 1 ? 'is' : ''} marcado{totalSeloDicas !== 1 ? 's' : ''} agora.{' '}
            {totalSeloDicas > 8
              ? 'Passou da faixa recomendada (até 8) pra manter a exclusividade — tudo bem se for por demanda, é só um aviso, não trava nada.'
              : 'Recomendação: até 8 locais, pra manter a exclusividade do selo (a decisão é sempre sua).'}
          </p>
        )}
        <div className="space-y-2">
          {locaisFiltrados.length === 0 && <p className="text-xs text-[#626274]">Nenhum estabelecimento encontrado com esse filtro/busca.</p>}
          {locaisFiltrados.slice(0, limiteLocais).map((l) => {
            const rascunhoConteudoItem = lerRascunhoConteudo(l);
            const selecaoExperiencia = selecaoAtualExperiencia(l);
            const aberto = experienciaAberta[l.id] ?? selecaoExperiencia.length > 0;
            const expandido = localExpandido[l.id] ?? false;
            return (
            <div key={l.id} id={`local-${l.id}`} className="scroll-mt-4 bg-[#161520] border border-[#232230] rounded-xl p-4 space-y-4 hover:border-[#33324A] transition">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold text-sm truncate">{l.nome}</h3>
                  <p className="text-xs text-[#8888A0] mt-0.5 truncate">
                    {CATEGORIA_REAL_LABEL_ADMIN[l.categoria] || l.categoria} · {[l.bairro, l.cidade].filter(Boolean).join(', ') || '—'}
                  </p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {etiquetasLocal(l).map((et) => (
                      <span key={et.texto} className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${et.cls}`}>{et.texto}</span>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => setPosicaoLocalId(l.id)}
                    className="flex items-center gap-1 text-xs font-bold px-3 py-2 rounded-lg border border-[#E1306C]/50 text-[#E1306C] hover:bg-[#E1306C]/10"
                    title="Categoria, subcategoria, plano e vaga (Master, Premium, Intermediário) deste local"
                  >
                    Posição no app
                  </button>
                  <button
                    onClick={() => setLocalExpandido((atual) => ({ ...atual, [l.id]: !expandido }))}
                    className="flex items-center gap-1 text-xs font-bold px-3 py-2 rounded-lg border border-[#232230] text-[#D0D0E0] hover:bg-[#1D1C29]"
                    aria-expanded={expandido}
                  >
                    {expandido ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    {expandido ? 'Fechar' : 'Editar'}
                  </button>
                </div>
              </div>

              {expandido && (
              <>
              <div className="flex items-center gap-3 flex-wrap border-t border-[#232230] pt-3">
                <label className="text-xs font-bold text-[#D0D0E0]" htmlFor={`cat-${l.id}`}>Categoria</label>
                <select
                  id={`cat-${l.id}`}
                  value={l.categoria}
                  onChange={(e) => trocarCategoria(l.id, e.target.value)}
                  disabled={processando === l.id}
                  className="bg-[#0B0B0E] border border-[#232230] rounded-lg text-xs font-bold px-2.5 py-2 disabled:opacity-40"
                >
                  {!CATEGORIA_REAL_LABEL_ADMIN[l.categoria] && <option value={l.categoria}>{l.categoria}</option>}
                  {CATEGORIAS_EDITAVEIS.map(([v, rotulo]) => <option key={v} value={v}>{rotulo}</option>)}
                </select>
                <span className="text-[11px] text-[#626274]">Se foi cadastrado errado, corrija aqui: muda onde aparece no app.</span>
              </div>
              <div className="flex items-start gap-3 flex-wrap border-t border-[#232230] pt-3">
                <span className="pt-2 text-xs font-bold text-[#D0D0E0]">Subcategoria</span>
                <SubcategoriaAdmin
                  key={`${l.id}-${l.categoria}`}
                  localId={l.id}
                  categoria={l.categoria}
                  valor={l.subcategoria}
                  aoSalvar={(novo) => atualizarSubcategoriaLocal(l.id, novo)}
                />
                <span className="text-[11px] text-[#626274]">É o ícone redondo em que o local aparece dentro da categoria no app. Não achou? Escolha &quot;Outra&quot; e reescreva.</span>
              </div>
              {l.categoria === 'turismo' && (
                <div className="flex items-center gap-3 flex-wrap border-t border-[#232230] pt-3">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-[#D0D0E0] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={idsPodemPacotes.has(l.id)}
                      disabled={processando === l.id}
                      onChange={(e) => alternarPodePacotes(l.id, e.target.checked)}
                    />
                    Pode subir pacotes
                  </label>
                  <span className="text-[11px] text-[#626274]">Agências e operadoras liberadas veem “Pacotes e roteiros” no portal e aparecem na tela Pacotes do app.</span>
                </div>
              )}
              <div className="border-t border-[#232230] pt-3">
                <p className="text-xs font-bold text-[#D0D0E0] mb-0.5">Caixas da Home (escolha da equipe)</p>
                <p className="text-[10px] text-[#626274] mb-2">As mesmas caixas que aparecem no app: Em Alta, Recomendados e O que fazer hoje. O bloco &quot;Destaques&quot; da Home e os banners das categorias são só de plano pago (Fundador e Premium), em &quot;Posição no app&quot;.</p>
                <div className="flex items-start gap-4 flex-wrap">
                  {OPCOES_SECAO_LOCAL_RAPIDA.map((o) => (
                    <label key={o.value} className="flex items-start gap-1.5 text-xs text-[#D0D0E0] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={l.destaque_secoes.includes(o.value)}
                        disabled={processando === l.id}
                        onChange={(e) => alternarSecaoInstantanea(l, o.value, e.target.checked)}
                        className="accent-[#E1306C] mt-0.5"
                      />
                      <span>{o.label}<span className="block text-[10px] text-[#626274]">{o.ajuda}</span></span>
                    </label>
                  ))}
                  <label className="flex items-start gap-1.5 text-xs text-[#D0D0E0] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={l.destaque_secoes.includes('selo_dicas')}
                      disabled={processando === l.id}
                      onChange={(e) => alternarSecaoInstantanea(l, 'selo_dicas', e.target.checked)}
                      className="accent-[#7E57C2] mt-0.5"
                    />
                    <span>Caixa Recomendados<span className="block text-[10px] text-[#626274]">Selo Dicas LGBT+: curadoria da equipe, nunca venda</span></span>
                  </label>
                  {/* Rodada 144 — caixas criadas pela equipe no Mapa do app */}
                  <CaixasCuradoriaLocal secoes={l.destaque_secoes} disabled={processando === l.id} onAlternar={(secao, marcar) => alternarSecaoInstantanea(l, secao, marcar)} />
                </div>
              </div>

              {l.categoria !== 'eventos' && (
              <div className="border-t border-[#232230] pt-3">
                <button
                  type="button"
                  onClick={() => setExperienciaAberta((atual) => ({ ...atual, [l.id]: !aberto }))}
                  className="flex items-center gap-1.5 text-xs font-bold text-[#D0D0E0]"
                >
                  Experiências do local {(l.experiencias || []).length > 0 ? `(${(l.experiencias || []).length}/3)` : ''}
                  {aberto ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                </button>
                <p className="text-[10px] text-[#626274] mt-0.5">Ícones de &quot;O que fazer hoje&quot; e filtro &quot;Experiência&quot; das categorias no app. Até 3.</p>
                {aberto && (
                  <div className="flex flex-wrap gap-3 mt-2">
                    {OPCOES_EXPERIENCIA.filter((o) => o.destino === 'experiencias').map((o) => (
                      <label key={o.slug} className="flex items-center gap-1.5 text-xs text-[#D0D0E0] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={(l.experiencias || []).includes(o.slug)}
                          disabled={processando === l.id}
                          onChange={(e) => alternarExperiencia(l, o, e.target.checked)}
                          className="accent-[#7E57C2]"
                        />
                        {o.label}
                      </label>
                    ))}
                  </div>
                )}
              </div>
              )}

              {l.categoria === 'eventos' && (() => {
                const festasDaMarca = eventosDestaque.filter((ev) => ev.local_id === l.id);
                return (
                  <div className="border-t border-[#232230] pt-3 space-y-2">
                    <p className="text-xs font-bold text-[#D0D0E0]">Festas desta marca ({festasDaMarca.length})</p>
                    <p className="text-[10px] text-[#626274]">O flier é a foto da festa: aparece no card &quot;Festas em destaque&quot; e na página da festa. A capa da marca, abaixo, não substitui o flier.</p>
                    {festasDaMarca.length === 0 && <p className="text-xs text-[#626274]">Nenhuma festa aprovada nos últimos 6 meses.</p>}
                    {festasDaMarca.map((ev) => {
                      const tipo = TIPOS_EVENTO_CADASTRO.find((t) => (ev.tags || []).includes(t.slug));
                      const publico = PUBLICO_FESTA_CADASTRO.find((t) => (ev.tags || []).includes(t.slug));
                      return (
                        <div key={ev.id} className={`flex items-center gap-3 flex-wrap rounded-lg border px-3 py-2 ${ev.foto_capa_url ? 'border-[#232230]' : 'border-amber-500/50'}`}>
                          {ev.foto_capa_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={ev.foto_capa_url} alt={ev.titulo} className="w-12 h-12 rounded-lg object-cover border border-[#232230] shrink-0" />
                          ) : (
                            <div className="w-12 h-12 rounded-lg bg-[#0B0B0E] border border-dashed border-amber-500/50 flex items-center justify-center text-[8px] text-amber-300 text-center px-1 shrink-0">sem flier</div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold truncate">{ev.titulo}</p>
                            <p className="text-[11px] text-[#8888A0]">
                              {new Date(ev.data_inicio).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                              {ev.data_fim ? ` até ${new Date(ev.data_fim).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : ''}
                              {' · '}{tipo?.rotulo || 'sem tipo'}{' · '}{publico?.rotulo || 'sem público'}
                            </p>
                            {festaEncerrada(ev) && <p className="text-[11px] text-[#E1306C] font-bold">Encerrada: não aparece no app. Troque a data em &quot;Data, tipo e público&quot;.</p>}
                            {!ev.foto_capa_url && <p className="text-[11px] text-amber-300">Sem flier: aparece sem foto no app.</p>}
                          </div>
                          <label className="text-xs font-bold text-[#E1306C] cursor-pointer hover:underline">
                            {enviandoFlierId === ev.id ? 'Enviando...' : ev.foto_capa_url ? 'Trocar flier' : 'Subir flier'}
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              disabled={enviandoFlierId === ev.id}
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) enviarFlierEvento(ev, f);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          <label className="flex items-center gap-1.5 text-xs text-[#D0D0E0] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={ev.destaque_secoes.includes('patrocinado')}
                              disabled={processando === ev.id}
                              onChange={(e) => alternarSecaoInstantaneaEvento(ev, 'patrocinado', e.target.checked)}
                              className="accent-[#E1306C]"
                            />
                            Divulgação paga R$89
                          </label>
                          <button
                            type="button"
                            onClick={() => { setBuscaEvento(ev.titulo); setFiltroEventos('todos'); setEventoExpandido((a) => ({ ...a, [ev.id]: true })); setAba('eventos'); }}
                            className="text-xs font-bold text-[#A0A0B2] hover:text-white"
                          >
                            Data, tipo e público
                          </button>
                          <div className="w-full">
                            <DestaqueFestaPlano
                              evento={{ ...ev, status: 'aprovado' }}
                              modo="admin"
                              onMudou={(lig) => setEventosDestaque((a) => a.map((x) => (x.id === ev.id ? { ...x, destaque_secoes: lig ? [...x.destaque_secoes.filter((v) => v !== 'plano_festa'), 'plano_festa'] : x.destaque_secoes.filter((v) => v !== 'plano_festa') } : x)))}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              {(() => {
                const planoBanner = l.fundador || ((l.plano_comercial === 'premium' || l.plano_comercial === 'fundador') && (l.plano_comercial_status || 'ativo') === 'ativo');
                const cat = CATEGORIA_REAL_LABEL_ADMIN[l.categoria] || l.categoria;
                return (
                  <BannerDestaqueAdmin
                    key={`banner-${l.id}`}
                    ehFundador={l.fundador}
                    categoriaRotulo={cat}
                    categoria={l.categoria}
                    localId={l.id}
                    nome={l.nome}
                    etiqueta={l.subcategoria || l.nome}
                    temBanner={planoBanner}
                    ondeAparece={l.fundador ? `no topo da categoria ${cat}, na categoria Destaques e na Home (Membros Fundadores)` : `no topo da categoria ${cat}`}
                  />
                );
              })()}

              <div className="border-t border-[#232230] pt-3 space-y-3">
                <p className="text-xs font-bold text-[#D0D0E0]">Fotos e textos {l.categoria === 'eventos' ? 'da marca' : 'do local'} (o que aparece no app)</p>
                <div className="flex items-start gap-4 flex-wrap">
                  <div className="shrink-0">
                    <p className="text-[10px] font-bold text-[#D0D0E0]">Capa</p>
                    <p className="text-[10px] text-[#626274] mb-1 max-w-[9rem]">Cards, mapa e topo da página</p>
                    {l.foto_capa_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={l.foto_capa_url} alt={l.nome} className="w-16 h-16 rounded-lg object-cover border border-[#232230]" />
                    ) : (
                      <div className="w-16 h-16 rounded-lg bg-[#0B0B0E] border border-dashed border-[#232230] flex items-center justify-center text-[9px] text-[#626274] text-center px-1">
                        sem foto
                      </div>
                    )}
                    <label className="block mt-1 text-center text-[10px] font-bold text-[#E1306C] cursor-pointer hover:underline">
                      {enviandoFoto === l.id ? 'Enviando...' : l.foto_capa_url ? 'Trocar' : 'Subir capa'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={enviandoFoto === l.id}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) enviarFotoLocal(l, f, 'capa');
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>

                  {/* Rodada 57 — pedido da Andrea: "Membro Fundador, deixar
                      o admin subir o logo do local". Antes só existia o
                      upload de "Foto de capa" acima (que o botão chamava,
                      de forma confusa, de "Subir logo" — mas gravava em
                      foto_capa_url, a foto do ambiente). Agora é um campo
                      de verdade, separado: logo_url, usado pelos avatares
                      redondos do banner "Membro Fundador" na Home. */}
                  <div className="shrink-0">
                    <p className="text-[10px] font-bold text-[#D0D0E0]">Logo</p>
                    <p className="text-[10px] text-[#626274] mb-1 max-w-[9rem]">Bolinha dos Membros Fundadores</p>
                    {l.logo_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={l.logo_url} alt={l.nome} className="w-16 h-16 rounded-full object-cover border border-[#232230]" />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-[#0B0B0E] border border-dashed border-[#232230] flex items-center justify-center text-[9px] text-[#626274] text-center px-1">
                        sem logo
                      </div>
                    )}
                    <label className="block mt-1 text-center text-[10px] font-bold text-[#E1306C] cursor-pointer hover:underline">
                      {enviandoFoto === l.id ? 'Enviando...' : l.logo_url ? 'Trocar' : 'Subir logo'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={enviandoFoto === l.id}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) enviarFotoLocal(l, f, 'logo');
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>

                  <div className="shrink-0">
                    <p className="text-[10px] font-bold text-[#D0D0E0]">Galeria ({l.galeria_fotos.length})</p>
                    <p className="text-[10px] text-[#626274] mb-1">Carrossel da página; só aparece com plano pago</p>
                    <div className="flex items-center gap-1.5 flex-wrap max-w-xs">
                      {l.galeria_fotos.map((url) => (
                        <div key={url} className="relative">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={url} alt="" className="w-12 h-12 rounded-md object-cover border border-[#232230]" />
                          <button
                            onClick={() => removerFotoGaleria(l, url)}
                            title="Remover da galeria"
                            className="absolute -top-1.5 -right-1.5 bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] leading-none"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                      <label className="w-12 h-12 rounded-md border border-dashed border-[#232230] flex items-center justify-center text-[#E1306C] text-lg cursor-pointer">
                        {enviandoFoto === l.id ? '…' : '+'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={enviandoFoto === l.id}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) enviarFotoLocal(l, f, 'galeria');
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="flex-1 min-w-[220px] space-y-2">
                    <input
                      type="text"
                      value={rascunhoConteudoItem.instagram}
                      onChange={(e) => setRascunhoConteudo((atual) => ({ ...atual, [l.id]: { ...rascunhoConteudoItem, instagram: e.target.value } }))}
                      placeholder="@instagram (sem o @, opcional)"
                      className="w-full bg-[#0B0B0E] border border-[#232230] rounded-lg text-xs px-3 py-2"
                    />
                    <input
                      type="text"
                      value={rascunhoConteudoItem.video_url}
                      onChange={(e) => setRascunhoConteudo((atual) => ({ ...atual, [l.id]: { ...rascunhoConteudoItem, video_url: e.target.value } }))}
                      placeholder="Link de vídeo (opcional)"
                      className="w-full bg-[#0B0B0E] border border-[#232230] rounded-lg text-xs px-3 py-2"
                    />
                    <input
                      type="text"
                      value={rascunhoConteudoItem.tags}
                      onChange={(e) => setRascunhoConteudo((atual) => ({ ...atual, [l.id]: { ...rascunhoConteudoItem, tags: e.target.value } }))}
                      placeholder="Tags separadas por vírgula"
                      className="w-full bg-[#0B0B0E] border border-[#232230] rounded-lg text-xs px-3 py-2"
                    />
                    <input
                      type="text"
                      value={rascunhoConteudoItem.bairro_exibicao}
                      onChange={(e) => setRascunhoConteudo((atual) => ({ ...atual, [l.id]: { ...rascunhoConteudoItem, bairro_exibicao: e.target.value } }))}
                      placeholder={`Bairro pra exibir (opcional — hoje mostra "${l.bairro || l.cidade}")`}
                      className="w-full bg-[#0B0B0E] border border-[#232230] rounded-lg text-xs px-3 py-2"
                    />
                    <div className="w-full">
                      <SeletorRelacaoComunidade
                        compacto
                        permiteDesmarcar
                        obrigatorio={false}
                        valor={rascunhoConteudoItem.classificacao_lgbt}
                        onChange={(v) => setRascunhoConteudo((atual) => ({ ...atual, [l.id]: { ...rascunhoConteudoItem, classificacao_lgbt: v } }))}
                      />
                    </div>
                  </div>
                </div>
                <textarea
                  value={rascunhoConteudoItem.descricao}
                  onChange={(e) => setRascunhoConteudo((atual) => ({ ...atual, [l.id]: { ...rascunhoConteudoItem, descricao: e.target.value } }))}
                  placeholder="Descrição do local (aparece na página dele no app)"
                  rows={2}
                  className="w-full bg-[#0B0B0E] border border-[#232230] rounded-lg text-xs px-3 py-2"
                />
                <button
                  onClick={() => salvarConteudoLocal(l)}
                  disabled={processando === l.id}
                  className="bg-[#232230] hover:bg-[#2C2A3A] text-[#D0D0E0] font-bold text-xs px-3 py-2 rounded-lg transition disabled:opacity-40"
                >
                  Salvar conteúdo
                </button>
              </div>
              </>
              )}
            </div>
            );
          })}
        </div>
        {locaisFiltrados.length > limiteLocais && (
          <button type="button" onClick={() => setLimiteLocais((l) => l + 25)} className="mt-3 text-xs font-bold text-[#E1306C]">
            Mostrar mais ({locaisFiltrados.length - limiteLocais} restantes)
          </button>
        )}
      </section>
      </div>
      </div>
      </>
      )}

      {aba === 'eventos' && (
      <>
      {/* Rodada 46 — pedido direto da Andrea: filtro "O que Fazer Hoje"
          vs "Todos os Eventos" dentro da aba própria de Eventos, mesma
          ideia que Locais já tinha (filtroPrincipal). */}
      {/* Rodada 143 — barra única no topo: busca + filtros; explicação recolhida num "?" (pedido da Andrea: menos texto solto). */}
      <div className="bg-[#161520] border border-[#232230] rounded-xl p-3 mb-4 space-y-2.5">
        <div className="flex items-center gap-2 flex-wrap">
          <Search size={14} className="text-[#626274]" />
          <input
            type="text"
            value={buscaEvento}
            onChange={(e) => setBuscaEvento(e.target.value)}
            placeholder="Buscar festa por nome..."
            className="flex-1 min-w-[180px] bg-[#0B0B0E] border border-[#232230] rounded-lg text-xs px-3 py-2"
          />
          <button
            onClick={() => setFiltroEventos('todos')}
            className={`text-[11px] font-bold px-3 py-1.5 rounded-full border transition ${filtroEventos === 'todos' ? 'bg-[#E1306C] border-[#E1306C] text-white' : 'bg-[#0B0B0E] border-[#232230] text-[#A0A0B2] hover:text-white'}`}
          >
            Próximas
          </button>
          <button
            onClick={() => setFiltroEventos('hoje')}
            className={`text-[11px] font-bold px-3 py-1.5 rounded-full border transition ${filtroEventos === 'hoje' ? 'bg-[#FFD54F] border-[#FFD54F] text-black' : 'bg-[#0B0B0E] border-[#232230] text-[#FFD54F] hover:text-white'}`}
          >
            Hoje
          </button>
          <button
            onClick={() => setFiltroEventos('encerradas')}
            className={`text-[11px] font-bold px-3 py-1.5 rounded-full border transition ${filtroEventos === 'encerradas' ? 'bg-[#A0A0B2] border-[#A0A0B2] text-black' : 'bg-[#0B0B0E] border-[#232230] text-[#A0A0B2] hover:text-white'}`}
          >
            Encerradas ({totalEncerradas})
          </button>
        </div>
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] text-[#8888A0]">
            <b className="text-[#D0D0E0]">{eventosFiltrados.length}</b> {eventosFiltrados.length === 1 ? 'festa' : 'festas'}
            {filtroEventos === 'encerradas' ? ' encerradas: troque a data para a próxima edição e ela volta ao app.' : filtroEventos === 'hoje' ? ' em O que fazer hoje.' : ' que ainda vão acontecer.'}
          </p>
          <details className="relative text-[11px] text-[#8888A0] shrink-0">
            <summary className="cursor-pointer font-bold text-[#A0A0B2] hover:text-white list-none">? Como aparecem no app</summary>
            <ul className="absolute right-0 z-20 mt-2 w-[360px] bg-[#0B0B0E] border border-[#232230] rounded-lg p-3 space-y-1.5 list-disc list-inside shadow-xl">
              <li><b className="text-[#D0D0E0]">Flier</b>: a foto da festa, no card &quot;Festas em destaque&quot; e na página da festa.</li>
              <li><b className="text-[#D0D0E0]">Tipo</b> decide o ícone na aba Eventos. <b className="text-[#D0D0E0]">Para quem</b> e <b className="text-[#D0D0E0]">estilo</b> viram filtros.</li>
              <li><b className="text-[#D0D0E0]">R$ 89</b>: entra em &quot;Festas em destaque&quot; 1 dia antes e no dia. <b className="text-[#D0D0E0]">Festa do plano</b> (Fundador/Premium): todo dia até a festa.</li>
              <li>Festa com data passada some do app. Também aparece na ficha da marca, em Locais e marcas.</li>
            </ul>
          </details>
        </div>
      </div>

      <section className="mb-10">
        <div className="space-y-2">
          {eventosFiltrados.length === 0 && (
            <p className="text-xs text-[#626274]">Nenhum evento aprovado encontrado com esse filtro/busca.</p>
          )}
          {eventosFiltrados.slice(0, limiteEventos).map((ev) => {
            // Rodada 48 — só o prazo ("até quando") ainda usa rascunho;
            // as seções (checkboxes) abaixo agora aplicam na hora, ver
            // alternarSecaoInstantaneaEvento.
            const rascunho = lerRascunhoFixacao(ev.id, ev.destaque_secoes, ev.destaque_ate);
            const expandidoEv = eventoExpandido[ev.id] ?? false;
            return (
            <div key={ev.id} id={`evento-${ev.id}`} className="scroll-mt-4 bg-[#161520] border border-[#232230] rounded-xl p-4 space-y-3">
              <div className="flex justify-between items-center gap-4">
                <div className="flex items-center gap-3">
                  {/* Rodada 48 — miniatura do flier, sempre visível (não
                      só quando expandido) pra Andrea reconhecer a festa
                      de longe numa lista com várias. */}
                  {ev.foto_capa_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={ev.foto_capa_url} alt={ev.titulo} className="w-12 h-12 rounded-lg object-cover border border-[#232230] shrink-0" />
                  ) : (
                    <div className="w-12 h-12 rounded-lg bg-[#0B0B0E] border border-dashed border-[#232230] flex items-center justify-center text-[8px] text-[#626274] text-center px-1 shrink-0">
                      sem flier
                    </div>
                  )}
                  <div>
                    <h3 className="font-bold text-sm">{ev.titulo}</h3>
                    <p className="text-xs text-[#626274] mt-1">
                      {new Date(ev.data_inicio).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                      {ev.data_fim ? ` até ${new Date(ev.data_fim).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : ''}
                    </p>
                    <p className="text-xs mt-1 font-bold">
                      <span className={ev.destaque_secoes.includes('patrocinado') ? 'text-[#4CAF7D]' : 'text-[#626274]'}>
                        {ev.destaque_secoes.includes('patrocinado') ? '✓ Divulgação paga (Festas em destaque)' : 'Sem divulgação paga'}
                      </span>
                      {ev.destaque_secoes.includes('plano_festa') ? <span className="text-[#E1306C]"> · festa do plano</span> : null}
                      {ev.destaque_secoes.includes('hoje') ? <span className="text-[#4CAF7D]"> · O que fazer hoje</span> : null}
                      {ev.destaque_secoes.includes('evento_destaque') ? <span className="text-[#4CAF7D]"> · primeira da lista</span> : null}
                      {!ev.foto_capa_url ? <span className="text-amber-300"> · sem flier</span> : null}
                    </p>
                    {festaEncerrada(ev) && (
                      <p className="text-xs text-[#E1306C] mt-1 font-bold">
                        ⚠ Encerrada: não aparece no app. Se vai ter outra edição, troque a data em &quot;Editar&quot;.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Rodada 48 — mesmo padrão de expandir/recolher que os
                  locais ganharam acima, pra aba Eventos não virar parede
                  de formulário também. */}
              <button
                onClick={() => setEventoExpandido((atual) => ({ ...atual, [ev.id]: !expandidoEv }))}
                className="flex items-center gap-1.5 text-xs font-bold text-[#A0A0B2] hover:text-white border-t border-[#232230] pt-3 w-full"
              >
                {expandidoEv ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                {expandidoEv ? 'Fechar' : 'Editar data, flier, tipo, público e divulgação'}
              </button>

              {expandidoEv && (
              <form
                key={`${ev.id}-${ev.data_inicio}-${ev.data_fim}`}
                className="flex items-center gap-3 flex-wrap border-b border-[#232230] pb-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  salvarDatasEvento(ev, String(f.get('inicio') || ''), String(f.get('fim') || ''));
                }}
              >
                <label className="text-xs font-bold text-[#D0D0E0]">Começa</label>
                <input name="inicio" type="datetime-local" defaultValue={paraCampoData(ev.data_inicio)} className="bg-[#0B0B0E] border border-[#232230] rounded-lg text-xs px-3 py-2" style={{ colorScheme: 'dark' }} />
                <label className="text-xs font-bold text-[#D0D0E0]">Termina</label>
                <input name="fim" type="datetime-local" defaultValue={paraCampoData(ev.data_fim)} className="bg-[#0B0B0E] border border-[#232230] rounded-lg text-xs px-3 py-2" style={{ colorScheme: 'dark' }} />
                <button type="submit" disabled={processando === ev.id} className="bg-[#E1306C] hover:bg-[#C2285C] text-white font-bold text-xs px-3 py-2 rounded-lg disabled:opacity-40">Salvar data</button>
                <span className="text-[10px] text-[#626274]">Festa paga entra em &quot;Festas em destaque&quot; 1 dia antes do início.</span>
              </form>
              )}

              {expandidoEv && (
              <div className="space-y-3 border-b border-[#232230] pb-3">
                <div className="flex items-center gap-3 flex-wrap">
                  <label className="text-xs font-bold text-[#D0D0E0]">Tipo</label>
                  <select
                    value={TIPOS_EVENTO_CADASTRO.find((t) => (ev.tags || []).includes(t.slug))?.slug || ''}
                    onChange={(e) => salvarEtiquetasEvento(ev, 'tipo', e.target.value)}
                    className="bg-[#0B0B0E] border border-[#232230] rounded-lg text-xs px-2.5 py-2"
                  >
                    <option value="">Escolha o tipo</option>
                    {TIPOS_EVENTO_CADASTRO.map((t) => <option key={t.slug} value={t.slug}>{t.rotulo}</option>)}
                  </select>
                  <label className="text-xs font-bold text-[#D0D0E0]">Para quem</label>
                  <select
                    value={PUBLICO_FESTA_CADASTRO.find((t) => (ev.tags || []).includes(t.slug))?.slug || ''}
                    onChange={(e) => salvarEtiquetasEvento(ev, 'publico', e.target.value)}
                    className="bg-[#0B0B0E] border border-[#232230] rounded-lg text-xs px-2.5 py-2"
                  >
                    <option value="">Escolha o público</option>
                    {PUBLICO_FESTA_CADASTRO.map((t) => <option key={t.slug} value={t.slug}>{t.rotulo}</option>)}
                  </select>
                </div>
                <div>
                  <p className="text-xs font-bold text-[#D0D0E0] mb-1.5">Estilo musical (até 3)</p>
                  <div className="flex flex-wrap gap-1.5">
                    {ESTILOS_FESTA.map((t) => {
                      const ligado = (ev.tags || []).includes(t.slug);
                      return (
                        <button
                          key={t.slug}
                          type="button"
                          onClick={() => salvarEtiquetasEvento(ev, 'estilo', t.slug, !ligado)}
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${ligado ? 'bg-[#E1306C] border-[#E1306C] text-white' : 'bg-[#161520] border-[#232230] text-[#A0A0B2]'}`}
                        >
                          {t.rotulo}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
              )}

              {expandidoEv && ev.local_id && (
                <DestaqueFestaPlano
                  evento={{ ...ev, status: 'aprovado' }}
                  modo="admin"
                  onMudou={(lig) => setEventosDestaque((a) => a.map((x) => (x.id === ev.id ? { ...x, destaque_secoes: lig ? [...x.destaque_secoes.filter((v) => v !== 'plano_festa'), 'plano_festa'] : x.destaque_secoes.filter((v) => v !== 'plano_festa') } : x)))}
                />
              )}

              {expandidoEv && (
              <div className="flex items-center gap-3 flex-wrap">
                {OPCOES_SECAO_EVENTO.map((o) => (
                  <label key={o.value} className="flex items-center gap-1.5 text-xs text-[#D0D0E0] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ev.destaque_secoes.includes(o.value)}
                      disabled={processando === ev.id}
                      onChange={(e) => alternarSecaoInstantaneaEvento(ev, o.value, e.target.checked)}
                      className="accent-[#E1306C]"
                    />
                    {o.label}
                  </label>
                ))}
                <input
                  type="date"
                  value={rascunho.ate}
                  onChange={(e) => setRascunhoFixacao((atual) => ({ ...atual, [ev.id]: { ...rascunho, ate: e.target.value } }))}
                  className="bg-[#0B0B0E] border border-[#232230] rounded-lg text-xs px-3 py-2"
                  style={{ colorScheme: 'dark' }}
                  title="Até quando (opcional — vazio = sem prazo)"
                />
                <button
                  onClick={() => fixarDestaqueEvento(ev.id, ev.destaque_secoes, rascunho.ate)}
                  disabled={processando === ev.id}
                  className="bg-[#232230] hover:bg-[#2C2A3A] text-[#D0D0E0] font-bold text-xs px-3 py-2 rounded-lg transition disabled:opacity-40"
                  title="As seções acima já aplicam na hora — esse botão só grava o prazo"
                >
                  Aplicar prazo
                </button>
                {ev.destaque_secoes.length > 0 && (
                  <span className="text-xs text-[#4CAF7D]">
                    ✓ {ev.destaque_secoes.map((v) => OPCOES_SECAO_EVENTO.find((o) => o.value === v)?.label || (v === 'plano_festa' ? 'Festa do plano' : v)).join(', ')}
                    {ev.destaque_ate ? ` até ${new Date(ev.destaque_ate).toLocaleDateString('pt-BR')}` : ''}
                  </span>
                )}

                <div className="w-full border-t border-[#232230] pt-3 flex items-center gap-3">
                  {ev.foto_capa_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={ev.foto_capa_url} alt={ev.titulo} className="w-16 h-16 rounded-lg object-cover border border-[#232230]" />
                  ) : (
                    <div className="w-16 h-16 rounded-lg bg-[#0B0B0E] border border-dashed border-[#232230] flex items-center justify-center text-[9px] text-[#626274] text-center px-1">
                      sem flier
                    </div>
                  )}
                  <label className="text-xs font-bold text-[#E1306C] cursor-pointer hover:underline">
                    {enviandoFlierId === ev.id ? 'Enviando...' : ev.foto_capa_url ? 'Trocar flier' : 'Subir flier'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={enviandoFlierId === ev.id}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) enviarFlierEvento(ev, f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>
              )}
            </div>
            );
          })}
        </div>
        {eventosFiltrados.length > limiteEventos && (
          <button type="button" onClick={() => setLimiteEventos((l) => l + 25)} className="mt-3 text-xs font-bold text-[#E1306C]">
            Mostrar mais ({eventosFiltrados.length - limiteEventos} restantes)
          </button>
        )}
      </section>
      </>
      )}

      {/* Rodada 57 (2ª rodada) — aba própria "Membro Fundador". Andrea:
          "não achei aonde subo a foto menor do membro fundador. Ideal no
          portal admin, podemos fazer uma aba do membro fundador, e ali
          conseguimos editar também essa foto." Consolida aqui o que antes
          estava espalhado: a arte do banner (bloco recolhido que ficava
          acima das abas), o upload de logo por local (que ficava dentro
          de Locais > cada local > "Conteúdo do local", junto de vários
          outros campos) e o toggle que ativa/desativa o selo (que já
          existia dentro de "Escolha pela experiência"). Nada de mecanismo
          novo — alternarFundador/enviarFotoLocal/enviarArteMarketing já
          existiam, só ganharam um lugar mais fácil de achar. */}
      {aba === 'destinos' && <PainelDestinos abrir={pedidoDestino} />}
      {aba === 'roteiros' && <PainelRoteiros abrir={pedidoRoteiro} />}
      {aba === 'push' && <PainelPush />}
      {aba === 'whatsapp' && <PainelWhatsappParceiros onAprovacoes={() => { setAba('aprovacoes'); setSubAprov('locais'); }} />}
      {aba === 'mapa' && <PainelMapaApp onIrPara={(a) => setAba(a as typeof aba)} />}
      {aba === 'banners' && <PainelBanners onIrPara={(a) => setAba(a as typeof aba)} />}
      {aba === 'vitrine' && <PainelVitrine />}
      {aba === 'categorias' && <PainelCategorias />}
      {posicaoLocalId && <PosicaoLocal localId={posicaoLocalId} onFechar={() => setPosicaoLocalId(null)} onSalvo={() => { carregarFilas(); }} />}
      {aba === 'rodizio' && (
        <>
          {/* Rodada 145 — organizado pelas caixas da Home; Em Alta mantém o rodízio; o bloco Destaques vira uma aba. */}
          <PainelCaixasHome extraDestaques={<PainelDestaqueHora />} />
        </>
      )}
      {aba === 'denuncias' && <PainelOcorrencias />}
      {aba === 'comunidade' && <PainelDenunciasComunidade />}
      {aba === 'publico' && <PainelRelatorioPublico />}
      {aba === 'relatorio' && <RelatorioLocais onAbrirLocal={abrirFichaLocal} />}
      {aba === 'acoes' && <PainelAcoesMarca />}
      {aba === 'instagram' && <PainelInstagramCasas />}

      {aba === 'fundador' && (
      <>
      {/* Rodada 137 — "Arte do banner" (app_config.membro_fundador_banner_url) não aparecia em lugar nenhum do app.
          No lugar: onde editar o banner de cada Fundador (frase + foto), com atalho para a ficha. */}
      <section className="mb-10">
        <h2 className="text-base font-bold mb-1">Banners dos Membros Fundadores</h2>
        <p className="text-xs text-[#A0A0B2] mb-3">
          Cada Fundador tem <b>um</b> banner (frase + foto opcional). Ele aparece no topo da Home (com o nome do local na
          etiqueta), no topo da categoria dele (sem etiqueta) e em Destaques. Para editar, toque em <b>Editar banner</b>:
          abre a ficha do local em Locais e marcas, no bloco &quot;Banners deste local&quot;.
        </p>
        <div className="space-y-2">
          {locaisDestaque.filter((l) => l.fundador).length === 0 && <p className="text-xs text-[#626274]">Nenhum Membro Fundador ativo.</p>}
          {locaisDestaque.filter((l) => l.fundador).map((l) => (
            <div key={l.id} className="flex items-center gap-3 bg-[#161520] border border-[#232230] rounded-xl px-4 py-3">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold truncate">{l.nome}</p>
                <p className="text-[11px] text-[#8888A0]">Home · {CATEGORIA_REAL_LABEL_ADMIN[l.categoria] || l.categoria} · Destaques</p>
              </div>
              <button
                type="button"
                onClick={() => abrirFichaLocal(l.id, l.nome)}
                className="bg-[#E1306C] hover:bg-[#C2285C] text-white font-bold text-xs px-3 py-2 rounded-lg"
              >
                Editar banner
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="mb-10">
        <h2 className="text-base font-bold mb-3">
          🏅 Locais — logo e selo ({locaisDestaque.filter((l) => l.fundador).length} com Membro Fundador ativo)
        </h2>
        <p className="text-xs text-[#626274] mb-3">
          O logo aqui é usado nos avatares redondos do banner &quot;Membro Fundador&quot; da
          Home (se o local não tiver logo próprio, usa a foto de capa dele como reserva). O
          selo &quot;Membro Fundador&quot; é o mesmo de sempre (12x R$349, ou R$3.490 à vista) — marcar/
          desmarcar aqui é idêntico a fazer isso em Locais &gt; Escolha pela Experiência.
        </p>
        <div className="flex items-center gap-2 mb-3">
          <Search size={14} className="text-[#626274]" />
          <input
            type="text"
            value={buscaFundador}
            onChange={(e) => setBuscaFundador(e.target.value)}
            placeholder="Buscar local por nome, bairro ou cidade..."
            className="flex-1 bg-[#161520] border border-[#232230] rounded-lg text-xs px-3 py-2"
          />
        </div>
        <div className="space-y-2">
          {locaisFundadorFiltrados.length === 0 && (
            <p className="text-xs text-[#626274]">Nenhum local encontrado com essa busca.</p>
          )}
          {locaisFundadorFiltrados.map((l) => (
            <div
              key={l.id}
              className={`flex items-center gap-3 bg-[#161520] border rounded-xl p-3 ${
                l.fundador ? 'border-[#FFD54F]/40' : 'border-[#232230]'
              }`}
            >
              <div className="shrink-0">
                {l.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={l.logo_url} alt={l.nome} className="w-12 h-12 rounded-full object-cover border border-[#232230]" />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-[#0B0B0E] border border-dashed border-[#232230] flex items-center justify-center text-[8px] text-[#626274] text-center px-1">
                    sem logo
                  </div>
                )}
              </div>
              <label className="text-[10px] font-bold text-[#E1306C] cursor-pointer hover:underline shrink-0">
                {enviandoFoto === l.id ? 'Enviando...' : l.logo_url ? 'Trocar logo' : 'Subir logo'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={enviandoFoto === l.id}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) enviarFotoLocal(l, f, 'logo');
                    e.target.value = '';
                  }}
                />
              </label>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-white truncate">{l.nome}</p>
                <p className="text-[11px] text-[#626274] truncate">
                  {l.bairro || l.cidade}
                  {l.fundador && (
                    <span className={`ml-2 font-bold ${l.plano_comercial === 'fundador' && l.plano_comercial_status === 'ativo' ? 'text-[#4CAF7D]' : l.plano_comercial === 'fundador' ? 'text-amber-400' : 'text-[#FFD54F]'}`}>
                      {l.plano_comercial === 'fundador' && l.plano_comercial_status === 'ativo'
                        ? '· Plano Fundador ativo (selo automático)'
                        : l.plano_comercial === 'fundador'
                        ? '· Plano Fundador não está ativo — revise o selo'
                        : '· Concedido por você (cortesia)'}
                    </span>
                  )}
                </p>
              </div>
              <label
                className="flex items-center gap-1.5 text-xs font-bold text-[#D0D0E0] cursor-pointer shrink-0"
                title={l.plano_comercial === 'fundador' && l.plano_comercial_status === 'ativo' ? 'Plano Fundador ativo: o selo é automático. Para tirar, encerre o plano antes.' : undefined}
              >
                <input
                  type="checkbox"
                  checked={l.fundador}
                  disabled={processando === l.id || (l.plano_comercial === 'fundador' && l.plano_comercial_status === 'ativo')}
                  onChange={(e) => alternarFundador(l.id, e.target.checked)}
                  className="accent-[#FFD54F]"
                />
                Membro Fundador
              </label>
            </div>
          ))}
        </div>
      </section>
      </>
      )}
      </main>
    </div>
  );
}
