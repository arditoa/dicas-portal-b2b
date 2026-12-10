// Brasil 2027 · futebol feminino (24/06 a 25/07/2027) — PROTÓTIPO, só equipe (rota /adm/brasil2027).
// Doc: claude/brasil-2027-modulo-gringos-e-banner-carnaval-09-12.md (projeto Dicas LGBT+).
//
// Regras:
//  • "Copa do Mundo" é marca da FIFA: no app, sempre "Brasil 2027 · futebol feminino".
//  • Não citar a campanha da Embratur ("Brasil Além do Jogo") sem autorização.
//  • Ingresso só pelo site oficial da FIFA, com alerta contra revenda.
//  • Adversárias e horários: só depois do sorteio dos grupos (11/12/2026, MAM Rio). Até lá, "a definir".
// Os textos ficam aqui em PT/EN/ES (o i18n geral só cobre parte do app). Quando o módulo for para o banco,
// esta lista vira o padrão, como em lib/destinos.ts.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Idioma } from './i18n';

export type L = Record<Idioma, string>;
export const tx = (l: L, i: Idioma) => l[i] ?? l.pt;

export const URL_INGRESSOS_FIFA = 'https://www.fifa.com/tickets';
export const DATA_SORTEIO = '2026-12-11';

// ---------- Preferência da entrada (idioma + seleção) ----------
export type Selecao = 'brasil' | 'outra' | 'nenhuma';
export type PrefBrasil2027 = { selecao: Selecao };
const CHAVE_PREF = 'brasil2027_pref_v1';

export async function lerPref(): Promise<PrefBrasil2027 | null> {
  try {
    const v = await AsyncStorage.getItem(CHAVE_PREF);
    return v ? (JSON.parse(v) as PrefBrasil2027) : null;
  } catch { return null; }
}
export async function salvarPref(p: PrefBrasil2027) {
  try { await AsyncStorage.setItem(CHAVE_PREF, JSON.stringify(p)); } catch {}
}
export async function apagarPref() {
  try { await AsyncStorage.removeItem(CHAVE_PREF); } catch {}
}

// ---------- Datas ----------
const MESES: Record<Idioma, string[]> = {
  pt: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
};
const DIAS: Record<Idioma, string[]> = {
  pt: ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  es: ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'],
};
export function dataCurta(iso: string, i: Idioma) {
  const [a, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d, 12));
  const sem = DIAS[i][dt.getUTCDay()];
  return i === 'en' ? `${sem}, ${MESES[i][m - 1]} ${d}` : `${sem}, ${d} ${MESES[i][m - 1]}`;
}
export function diasAte(iso: string) {
  const [a, m, d] = iso.split('-').map(Number);
  const alvo = Date.UTC(a, m - 1, d);
  const h = new Date();
  const hoje = Date.UTC(h.getFullYear(), h.getMonth(), h.getDate());
  return Math.max(0, Math.round((alvo - hoje) / 86400000));
}

// ---------- Textos da interface ----------
export const T = {
  nomeModulo: { pt: 'Brasil 2027 · futebol feminino', en: 'Brazil 2027 · women’s football', es: 'Brasil 2027 · fútbol femenino' },
  prototipo: { pt: 'PROTÓTIPO · SÓ EQUIPE', en: 'PROTOTYPE · TEAM ONLY', es: 'PROTOTIPO · SOLO EQUIPO' },
  periodo: { pt: '24 jun – 25 jul 2027 · 8 cidades-sede', en: 'Jun 24 – Jul 25, 2027 · 8 host cities', es: '24 jun – 25 jul 2027 · 8 sedes' },
  // Entrada
  bemVinda: { pt: 'Boas-vindas ao Brasil', en: 'Welcome to Brazil', es: 'Bienvenidas a Brasil' },
  escolhaIdioma: { pt: 'Em que idioma você quer o guia?', en: 'Which language do you want your guide in?', es: '¿En qué idioma quieres la guía?' },
  continuar: { pt: 'Continuar', en: 'Continue', es: 'Continuar' },
  qualSelecao: { pt: 'Para qual seleção você torce?', en: 'Which team are you supporting?', es: '¿Qué selección apoyas?' },
  qualSelecaoSub: {
    pt: 'A gente monta a sua viagem pelos jogos dela: datas, cidades e o guia de cada lugar.',
    en: 'We build your trip around their matches: dates, cities and a guide to each place.',
    es: 'Armamos tu viaje según sus partidos: fechas, ciudades y la guía de cada lugar.',
  },
  selBrasil: { pt: 'Brasil', en: 'Brazil', es: 'Brasil' },
  selBrasilSub: { pt: 'Anfitriã · 3 jogos já marcados', en: 'Host nation · 3 matches already set', es: 'Anfitriona · 3 partidos ya definidos' },
  selOutra: { pt: 'Outra seleção', en: 'Another team', es: 'Otra selección' },
  selOutraSub: {
    pt: 'A lista completa entra depois do sorteio dos grupos, em 11/12',
    en: 'The full list arrives after the group draw on Dec 11',
    es: 'La lista completa llega después del sorteo de grupos, el 11/12',
  },
  selNenhuma: { pt: 'Só quero curtir o Brasil', en: 'I just want to enjoy Brazil', es: 'Solo quiero disfrutar Brasil' },
  selNenhumaSub: { pt: 'Guias das cidades, sem seleção', en: 'City guides, no team', es: 'Guías de ciudades, sin selección' },
  emBreveSorteio: {
    pt: 'Ainda não dá para escolher: as seleções saem no sorteio de 11/12. Por enquanto, mostramos os jogos do Brasil.',
    en: 'Not available yet: teams are drawn on Dec 11. For now, we show Brazil’s matches.',
    es: 'Todavía no: las selecciones salen en el sorteo del 11/12. Por ahora, mostramos los partidos de Brasil.',
  },
  // Home do módulo
  torcendoPor: { pt: 'Torcendo por', en: 'Supporting', es: 'Apoyando a' },
  trocar: { pt: 'Trocar', en: 'Change', es: 'Cambiar' },
  faltam: { pt: 'Faltam {n} dias para a abertura', en: '{n} days to kick-off', es: 'Faltan {n} días para la inauguración' },
  jogosBrasil: { pt: 'Os jogos do Brasil', en: 'Brazil’s matches', es: 'Los partidos de Brasil' },
  jogosBrasilSub: { pt: 'Fase de grupos · horários e adversárias depois do sorteio', en: 'Group stage · kick-off times and opponents after the draw', es: 'Fase de grupos · horarios y rivales después del sorteo' },
  adversariaDefinir: { pt: 'Adversária: sai no sorteio de 11/12', en: 'Opponent: set at the Dec 11 draw', es: 'Rival: sale en el sorteo del 11/12' },
  horarioDefinir: { pt: 'Horário a definir', en: 'Kick-off time TBC', es: 'Horario por definir' },
  guiasCidades: { pt: 'Guias das cidades', en: 'City guides', es: 'Guías de las ciudades' },
  guiasCidadesSub: { pt: 'Chegar, ficar, sair à noite e se cuidar', en: 'Getting there, where to stay, nightlife and staying safe', es: 'Llegar, alojarse, salir de noche y cuidarse' },
  guiaCompleto: { pt: 'Guia completo', en: 'Full guide', es: 'Guía completa' },
  emBreve: { pt: 'Em breve', en: 'Coming soon', es: 'Próximamente' },
  jogosNaCidade: { pt: '{n} jogos', en: '{n} matches', es: '{n} partidos' },
  ingressoTit: { pt: 'Ingresso só no site oficial', en: 'Tickets only on the official site', es: 'Entradas solo en el sitio oficial' },
  ingressoTxt: {
    pt: 'Os ingressos são vendidos só pela FIFA, com cadastro (FIFA ID). Não compre de revendedor, perfil em rede social ou na porta do estádio: o ingresso pode ser cancelado.',
    en: 'Tickets are sold only by FIFA, with a FIFA ID account. Don’t buy from resellers, social media profiles or outside the stadium: the ticket may be cancelled.',
    es: 'Las entradas se venden solo en la FIFA, con cuenta FIFA ID. No compres a revendedores, perfiles en redes sociales ni en la puerta del estadio: la entrada puede ser cancelada.',
  },
  abrirFifa: { pt: 'Abrir site oficial da FIFA', en: 'Open the official FIFA site', es: 'Abrir el sitio oficial de la FIFA' },
  // Jogo
  comoChegar: { pt: 'Como chegar', en: 'Getting there', es: 'Cómo llegar' },
  portoes: { pt: 'Portões e entrada', en: 'Gates and entry', es: 'Puertas y acceso' },
  oQueLevar: { pt: 'O que pode levar', en: 'What you can bring', es: 'Qué puedes llevar' },
  ondeAssistir: { pt: 'Sem ingresso? Onde assistir', en: 'No ticket? Where to watch', es: '¿Sin entrada? Dónde verlo' },
  verBares: { pt: 'Ver bares parceiros', en: 'See partner bars', es: 'Ver bares aliados' },
  guiaDaCidade: { pt: 'Guia de {c}', en: '{c} guide', es: 'Guía de {c}' },
  aConfirmar: { pt: 'A confirmar perto do torneio', en: 'To be confirmed closer to the tournament', es: 'Por confirmar cerca del torneo' },
  // 09/12/2026 — redesenho no padrão do app
  previa: { pt: 'PRÉVIA · SÓ EQUIPE', en: 'PREVIEW · TEAM ONLY', es: 'VISTA PREVIA · SOLO EQUIPO' },
  pular: { pt: 'Pular por agora', en: 'Skip for now', es: 'Saltar por ahora' },
  proximoJogo: { pt: 'Seu próximo jogo', en: 'Your next match', es: 'Tu próximo partido' },
  aDefinir: { pt: 'A definir', en: 'TBC', es: 'Por definir' },
  emDias: { pt: 'em {n} dias', en: 'in {n} days', es: 'en {n} días' },
  dias: { pt: 'dias', en: 'days', es: 'días' },
  atJogos: { pt: 'Jogos', en: 'Matches', es: 'Partidos' },
  atCidades: { pt: 'Cidades', en: 'Cities', es: 'Ciudades' },
  atSeguranca: { pt: 'Segurança', en: 'Safety', es: 'Seguridad' },
  atMinhaCopa: { pt: 'Minha Copa', en: 'My Cup', es: 'Mi Copa' },
  atAssistir: { pt: 'Onde assistir', en: 'Where to watch', es: 'Dónde ver' },
  checkinTit: { pt: 'Chegou no Brasil?', en: 'Just landed in Brazil?', es: '¿Llegaste a Brasil?' },
  checkinSub: { pt: 'Faça o check-in e ganhe seu primeiro carimbo', en: 'Check in and get your first stamp', es: 'Haz el check-in y gana tu primer sello' },
  checkinBtn: { pt: 'FAZER CHECK-IN', en: 'CHECK IN', es: 'HACER CHECK-IN' },
  guiaEmProducao: { pt: 'Guia em produção', en: 'Guide in progress', es: 'Guía en producción' },
  emProducaoTxt: {
    pt: 'A equipe visita {c} antes da Copa para verificar tudo e gravar o conteúdo. O guia entra no app antes da abertura.',
    en: 'Our team visits {c} before the tournament to check everything and film the content. The guide goes live before kick-off.',
    es: 'El equipo visita {c} antes del torneo para verificar todo y grabar el contenido. La guía entra en la app antes de la inauguración.',
  },
  emConstrucao: { pt: 'Em construção', en: 'Coming soon', es: 'En construcción' },
  minhaCopaTxt: {
    pt: 'Passaporte digital: um carimbo a cada check-in em estádio ou Espaço Seguro. Com 3 carimbos, você libera um benefício de parceiro.',
    en: 'Digital passport: a stamp for every check-in at a stadium or Safe Space. With 3 stamps you unlock a partner perk.',
    es: 'Pasaporte digital: un sello en cada check-in en estadio o Espacio Seguro. Con 3 sellos, desbloqueas un beneficio de aliados.',
  },
  checkinTxt: {
    pt: 'O check-in "Cheguei no Brasil" abre em junho de 2027, no aeroporto: país, cidade de entrada e dias de estadia.',
    en: 'The "I’m in Brazil" check-in opens in June 2027 at the airport: country, arrival city and length of stay.',
    es: 'El check-in "Llegué a Brasil" abre en junio de 2027, en el aeropuerto: país, ciudad de entrada y días de estadía.',
  },
  ingressosFifa: { pt: 'Ingressos no site da FIFA', en: 'Tickets on the FIFA site', es: 'Entradas en el sitio de la FIFA' },
  aeroporto: { pt: 'Aeroporto', en: 'Airport', es: 'Aeropuerto' },
  estadio: { pt: 'Estádio', en: 'Stadium', es: 'Estadio' },
  jogosRot: { pt: 'Jogos', en: 'Matches', es: 'Partidos' },
  // 09/12/2026 (tarde) — primeira tela espelha a proposta comercial: cada módulo com a sua porta de entrada
  antesViagem: { pt: 'Antes de viajar', en: 'Before you travel', es: 'Antes de viajar' },
  brasilChegaTit: { pt: 'Brasil para quem chega', en: 'Brazil for first-timers', es: 'Brasil para quien llega' },
  brasilChegaSub: { pt: 'Pix e cartão, chip, transporte, gorjeta, clima e frases úteis', en: 'Pix and cards, SIM, transport, tipping, weather and handy phrases', es: 'Pix y tarjeta, chip, transporte, propina, clima y frases útiles' },
  tabelaCompleta: { pt: 'Ver os 64 jogos', en: 'See all 64 matches', es: 'Ver los 64 partidos' },
  tabelaTxt: {
    pt: 'A tabela completa, com todas as seleções e horários, entra no app logo depois do sorteio de 11/12.',
    en: 'The full schedule, with every team and kick-off time, goes live right after the Dec 11 draw.',
    es: 'La tabla completa, con todas las selecciones y horarios, entra en la app justo después del sorteo del 11/12.',
  },
  experiencias: { pt: 'Experiências Brasil', en: 'Brazil experiences', es: 'Experiencias Brasil' },
  experienciasSub: { pt: 'Em São Paulo, nos dias sem jogo · junho e julho', en: 'In São Paulo, on non-match days · June and July', es: 'En São Paulo, los días sin partido · junio y julio' },
  experienciaTxt: {
    pt: 'Inscrição pelo app a partir de maio, com vagas limitadas. Cada experiência vale um carimbo no seu passaporte.',
    en: 'Sign up in the app from May, limited spots. Each experience earns a stamp in your passport.',
    es: 'Inscripción en la app desde mayo, cupos limitados. Cada experiencia vale un sello en tu pasaporte.',
  },
  emBreveMaio: { pt: 'Inscrições em maio', en: 'Sign-ups in May', es: 'Inscripciones en mayo' },
  tendaTit: { pt: 'Tenda Dicas + Embratur', en: 'Dicas + Embratur tent', es: 'Carpa Dicas + Embratur' },
  tendaSub: {
    pt: 'Nos dias de jogo, perto dos estádios: ajuda com o caminho e a segurança, brinde e foto para levar de lembrança.',
    en: 'On match days, near the stadiums: help with directions and safety, a gift and a souvenir photo.',
    es: 'En días de partido, cerca de los estadios: ayuda con el camino y la seguridad, regalo y foto de recuerdo.',
  },
  tendaLocal: { pt: 'Todos os jogos em São Paulo · 4 dias em cada outra sede', en: 'Every match in São Paulo · 4 days in each other host city', es: 'Todos los partidos en São Paulo · 4 días en cada otra sede' },
  torcidaSegura: { pt: 'Torcida segura', en: 'Safe fans', es: 'Hinchada segura' },
  torcidaSeguraSub: { pt: 'Equipe de plantão das 10h às 22h durante toda a Copa', en: 'Team on duty 10am–10pm throughout the tournament', es: 'Equipo de guardia de 10 a 22 h durante todo el torneo' },
  emergencia: { pt: 'Emergência', en: 'Emergency', es: 'Emergencia' },
  chegueiBem: { pt: 'Cheguei bem', en: 'I got home safe', es: 'Llegué bien' },
  denunciar: { pt: 'Denunciar', en: 'Report', es: 'Denunciar' },
  passaporteTit: { pt: 'Seu passaporte Minha Copa', en: 'Your My Cup passport', es: 'Tu pasaporte Mi Copa' },
  passaporteSub: { pt: '{n} de 3 carimbos para liberar um benefício de parceiro', en: '{n} of 3 stamps to unlock a partner perk', es: '{n} de 3 sellos para desbloquear un beneficio de aliados' },
  paraEquipe: { pt: 'Para a equipe', en: 'For the team', es: 'Para el equipo' },
  painelTit: { pt: 'Painel de dados Embratur', en: 'Embratur data dashboard', es: 'Panel de datos Embratur' },
  painelSub: { pt: 'Países, cidades, gasto declarado e satisfação, só em números agregados', en: 'Countries, cities, reported spending and satisfaction, aggregated only', es: 'Países, ciudades, gasto declarado y satisfacción, solo agregados' },
  painelTxt: {
    pt: 'O painel da Embratur fica no portal do Dicas e é atualizado durante a Copa, com relatório semanal. Nenhum dado identifica uma pessoa.',
    en: 'Embratur’s dashboard lives in the Dicas portal and updates during the tournament, with a weekly report. No data identifies a person.',
    es: 'El panel de Embratur está en el portal de Dicas y se actualiza durante el torneo, con informe semanal. Ningún dato identifica a una persona.',
  },
  expBannerKicker: { pt: 'EXPERIÊNCIAS NO BRASIL', en: 'BRAZIL EXPERIENCES', es: 'EXPERIENCIAS EN BRASIL' },
  expBannerTit: { pt: 'Viva o Brasil além do estádio', en: 'Live Brazil beyond the stadium', es: 'Vive Brasil más allá del estadio' },
  descubra: { pt: 'Descubra', en: 'Discover', es: 'Descubre' },
  parceirosTit: { pt: 'Eleve sua viagem com os parceiros oficiais do Dicas', en: 'Upgrade your trip with Dicas official partners', es: 'Mejora tu viaje con los aliados oficiales de Dicas' },
  parceirosSub: { pt: 'Hotéis, bares e Espaços Seguros verificados pela equipe', en: 'Hotels, bars and Safe Spaces checked by our team', es: 'Hoteles, bares y Espacios Seguros verificados por el equipo' },
  verParceiros: { pt: 'Ver parceiros', en: 'See partners', es: 'Ver aliados' },
  abaChegar: { pt: 'Como chegar', en: 'Getting there', es: 'Cómo llegar' },
  abaEntrada: { pt: 'Entrada', en: 'Entry', es: 'Acceso' },
  abaLevar: { pt: 'O que levar', en: 'What to bring', es: 'Qué llevar' },
  abaAssistir: { pt: 'Assistir', en: 'Watch', es: 'Ver' },
  semIngresso: { pt: 'Sem ingresso?', en: 'No ticket?', es: '¿Sin entrada?' },
  semIngressoTxt: { pt: 'Assista com a torcida nos bares parceiros e Espaços Seguros da cidade.', en: 'Watch with other fans at partner bars and Safe Spaces in the city.', es: 'Míralo con la hinchada en bares aliados y Espacios Seguros de la ciudad.' },
  tituloCurto: { pt: 'Brasil 2027', en: 'Brazil 2027', es: 'Brasil 2027' },
  subtituloModulo: { pt: 'Futebol feminino · 24 jun a 25 jul · 8 cidades-sede', en: 'Women’s football · Jun 24 – Jul 25 · 8 host cities', es: 'Fútbol femenino · 24 jun al 25 jul · 8 sedes' },
  buscarEm: { pt: 'Buscar em Brasil 2027', en: 'Search Brazil 2027', es: 'Buscar en Brasil 2027' },
  semResultado: { pt: 'Nada encontrado. Tente o nome de uma cidade, estádio ou experiência.', en: 'Nothing found. Try a city, stadium or experience.', es: 'Sin resultados. Prueba una ciudad, estadio o experiencia.' },
  agendaTit: { pt: 'Agenda dos jogos', en: 'Match schedule', es: 'Agenda de partidos' },
  agendaSub: { pt: 'Os 64 jogos, escolha pela cidade', en: 'All 64 matches, pick a city', es: 'Los 64 partidos, elige la ciudad' },
  todas: { pt: 'Todas', en: 'All', es: 'Todas' },
  todasSelecoes: { pt: 'Todas as seleções', en: 'All teams', es: 'Todas las selecciones' },
  outrasSelecoes: { pt: 'As outras seleções entram no filtro depois do sorteio de 11/12.', en: 'Other teams join the filter after the Dec 11 draw.', es: 'Las demás selecciones entran en el filtro después del sorteo del 11/12.' },
  jogoN: { pt: 'Jogo {n}', en: 'Match {n}', es: 'Partido {n}' },
  nJogos: { pt: '{n} jogos', en: '{n} matches', es: '{n} partidos' },
  detalheAposSorteio: { pt: 'O guia completo deste jogo (como chegar, portões e onde assistir) entra no app depois do sorteio de 11/12.', en: 'The full guide to this match (getting there, gates and where to watch) goes live after the Dec 11 draw.', es: 'La guía completa de este partido (cómo llegar, puertas y dónde verlo) entra en la app después del sorteo del 11/12.' },
  atExperiencias: { pt: 'Experiências', en: 'Experiences', es: 'Experiencias' },
  atParceiros: { pt: 'Parceiros', en: 'Partners', es: 'Aliados' },
  bnAntesTag: { pt: 'ANTES DE VIAJAR', en: 'BEFORE YOU TRAVEL', es: 'ANTES DE VIAJAR' },
  bnVerDicas: { pt: 'VER DICAS', en: 'SEE TIPS', es: 'VER CONSEJOS' },
  bnTendaTag: { pt: 'NOS DIAS DE JOGO', en: 'ON MATCH DAYS', es: 'EN DÍAS DE PARTIDO' },
  bnTendaTit: { pt: 'Tenda Dicas + Embratur: ajuda, brinde e foto', en: 'Dicas + Embratur tent: help, gifts and photos', es: 'Carpa Dicas + Embratur: ayuda, regalo y foto' },
  bnSaibaMais: { pt: 'SAIBA MAIS', en: 'LEARN MORE', es: 'MÁS INFO' },
  bnSeguroTit: { pt: 'Plantão de denúncias das 10h às 22h', en: 'Report line open 10am–10pm', es: 'Guardia de denuncias de 10 a 22 h' },
  bnAbrir: { pt: 'ABRIR', en: 'OPEN', es: 'ABRIR' },
  bnDescubra: { pt: 'DESCUBRA', en: 'DISCOVER', es: 'DESCUBRE' },
  bnParcTag: { pt: 'PARCEIROS OFICIAIS', en: 'OFFICIAL PARTNERS', es: 'ALIADOS OFICIALES' },
  bnParcTit: { pt: 'Hotéis, bares e Espaços Seguros verificados', en: 'Checked hotels, bars and Safe Spaces', es: 'Hoteles, bares y Espacios Seguros verificados' },
  bnVerParc: { pt: 'VER PARCEIROS', en: 'SEE PARTNERS', es: 'VER ALIADOS' },
  qdAgenda: { pt: 'Agenda dos jogos', en: 'Match schedule', es: 'Agenda de partidos' },
  qdCheckin: { pt: 'Cheguei no Brasil', en: 'I’m in Brazil', es: 'Llegué a Brasil' },
  qdIngresso: { pt: 'Ingresso oficial', en: 'Official tickets', es: 'Entradas oficiales' },
  atEventos: { pt: 'Eventos', en: 'Events', es: 'Eventos' },
  bnTorcidaTag: { pt: 'FUTEBOL FEMININO', en: 'WOMEN’S FOOTBALL', es: 'FÚTBOL FEMENINO' },
  bnTorcidaTit: { pt: 'Vem torcer com a gente!', en: 'Come cheer with us!', es: '¡Ven a alentar con nosotras!' },
  bnTorcidaSub: { pt: 'Faltam {n} dias · 24 jun', en: '{n} days to go · Jun 24', es: 'Faltan {n} días · 24 jun' },
  atTenda: { pt: 'Tenda Dicas', en: 'Dicas tent', es: 'Carpa Dicas' },
  atAjuda: { pt: 'Ajuda', en: 'Help', es: 'Ayuda' },
  atAntes: { pt: 'Antes de viajar', en: 'Before you go', es: 'Antes de viajar' },
  letJogos: { pt: '64 JOGOS EM 8 CIDADES|FINAL 25 JUL · MARACANÃ|HORÁRIOS APÓS O SORTEIO DE 11/12', en: '64 MATCHES IN 8 CITIES|FINAL JUL 25 · MARACANÃ|KICK-OFF TIMES AFTER THE DEC 11 DRAW', es: '64 PARTIDOS EN 8 CIUDADES|FINAL 25 JUL · MARACANÃ|HORARIOS DESPUÉS DEL SORTEO DEL 11/12' },
  // Guia
  sumario: { pt: 'Neste guia', en: 'In this guide', es: 'En esta guía' },
  abrirNoApp: { pt: 'Abrir no app', en: 'Open in the app', es: 'Abrir en la app' },
} satisfies Record<string, L>;

export const txv = (l: L, i: Idioma, vars: Record<string, string | number>) => {
  let s = tx(l, i);
  for (const k of Object.keys(vars)) s = s.replace(`{${k}}`, String(vars[k]));
  return s;
};

// ---------- Cidades-sede ----------
export type Sede = { slug: string; cidade: string; estadio: string; curto?: string; jogos: number; guia?: string };
// Jogos por estádio (checados em 09/12/2026). Só SP tem guia por enquanto.
export const SEDES: Sede[] = [
  { slug: 'sao-paulo', cidade: 'São Paulo', estadio: 'Neo Química Arena', curto: 'Neo Química', jogos: 10, guia: '/adm/brasil2027/guia-sao-paulo' },
  { slug: 'rio-de-janeiro', cidade: 'Rio de Janeiro', estadio: 'Maracanã', jogos: 9 },
  { slug: 'fortaleza', cidade: 'Fortaleza', estadio: 'Castelão', jogos: 9 },
  { slug: 'belo-horizonte', cidade: 'Belo Horizonte', estadio: 'Mineirão', jogos: 8 },
  { slug: 'brasilia', cidade: 'Brasília', estadio: 'Mané Garrincha', jogos: 7 },
  { slug: 'porto-alegre', cidade: 'Porto Alegre', estadio: 'Beira-Rio', jogos: 7 },
  { slug: 'recife', cidade: 'Recife', estadio: 'Arena de Pernambuco', curto: 'Arena PE', jogos: 7 },
  { slug: 'salvador', cidade: 'Salvador', estadio: 'Fonte Nova', jogos: 7 },
];

// ---------- Os 3 jogos do Brasil (fase de grupos) ----------
export type Jogo = {
  id: string;
  data: string; // AAAA-MM-DD
  rotulo: L;
  sede: string; // slug em SEDES
  estadio: string;
  bairro: string;
  adversaria: string | null; // depois do sorteio
  horario: string | null;
  chegar: Record<Idioma, string[]>;
  bares?: string; // rota da lista de bares parceiros na cidade
};

const PORTOES: Record<Idioma, string[]> = {
  pt: [
    'Chegue cedo: a revista e as filas levam tempo em jogo grande. O horário de abertura dos portões vem no ingresso.',
    'O ingresso é digital, no app oficial da FIFA. Deixe o celular carregado e o brilho da tela alto na catraca.',
    'Combine um ponto de encontro fora do estádio: o sinal do celular costuma cair com o estádio cheio.',
  ],
  en: [
    'Arrive early: security checks and queues take time on big match days. Gate opening time is on your ticket.',
    'Tickets are digital, in the official FIFA app. Keep your phone charged and screen brightness up at the turnstile.',
    'Agree on a meeting point outside the stadium: mobile signal often drops when it’s full.',
  ],
  es: [
    'Llega temprano: la revisión y las filas toman tiempo en partidos grandes. El horario de apertura de puertas viene en la entrada.',
    'La entrada es digital, en la app oficial de la FIFA. Lleva el celular cargado y el brillo alto en el torniquete.',
    'Acuerden un punto de encuentro fuera del estadio: la señal suele caerse con el estadio lleno.',
  ],
};
const LEVAR: Record<Idioma, string[]> = {
  pt: [
    'Em geral: documento com foto, ingresso no celular, bolsa pequena, protetor solar e casaco leve (jogo à noite no inverno esfria).',
    'Costuma ser proibido: garrafa, lata, guarda-chuva grande, bastão de bandeira, sinalizador e objetos cortantes.',
    'A lista oficial de itens permitidos sai perto do torneio. A gente atualiza aqui.',
  ],
  en: [
    'Usually: photo ID, ticket on your phone, a small bag, sunscreen and a light jacket (winter evenings get chilly).',
    'Usually not allowed: bottles, cans, large umbrellas, flag poles, flares and sharp objects.',
    'The official list of permitted items comes out closer to the tournament. We’ll update it here.',
  ],
  es: [
    'En general: documento con foto, entrada en el celular, bolso pequeño, protector solar y abrigo liviano (de noche en invierno refresca).',
    'Suele estar prohibido: botellas, latas, paraguas grandes, palos de bandera, bengalas y objetos cortantes.',
    'La lista oficial de objetos permitidos sale cerca del torneo. La actualizamos aquí.',
  ],
};
export const JOGO_COMUM = { portoes: PORTOES, levar: LEVAR };

export const JOGOS_BRASIL: Jogo[] = [
  {
    id: 'bra-1', data: '2027-06-24', sede: 'rio-de-janeiro', estadio: 'Maracanã', bairro: 'Zona Norte',
    rotulo: { pt: 'Jogo de abertura', en: 'Opening match', es: 'Partido inaugural' },
    adversaria: null, horario: null,
    chegar: {
      pt: [
        'Metrô Linha 2 (verde), estação Maracanã: uma passarela leva direto ao estádio.',
        'Trem da SuperVia, também na estação Maracanã.',
        'Evite ir de carro: o entorno fecha em dia de jogo. Na volta, as estações lotam; espere a primeira onda passar.',
      ],
      en: [
        'Metro Line 2 (green), Maracanã station: a footbridge leads straight to the stadium.',
        'SuperVia commuter train, also at Maracanã station.',
        'Don’t drive: streets around the stadium close on match day. After the game stations get packed; let the first wave go.',
      ],
      es: [
        'Metro Línea 2 (verde), estación Maracanã: una pasarela lleva directo al estadio.',
        'Tren de SuperVia, también en la estación Maracanã.',
        'Evita ir en auto: el entorno se cierra en día de partido. Al salir, las estaciones se llenan; espera que pase la primera ola.',
      ],
    },
  },
  {
    id: 'bra-2', data: '2027-06-29', sede: 'sao-paulo', estadio: 'Neo Química Arena', bairro: 'Itaquera · Zona Leste',
    rotulo: { pt: '2º jogo · fase de grupos', en: 'Match 2 · group stage', es: '2.º partido · fase de grupos' },
    adversaria: null, horario: null, bares: '/category/bares',
    chegar: {
      pt: [
        'Metrô Linha 3 (vermelha) ou trem CPTM Linha 11 (coral), estação Corinthians-Itaquera. Do centro (Sé ou República), cerca de 30 a 40 minutos.',
        'Da estação ao estádio são uns 10 minutos a pé, por caminho sinalizado.',
        'Itaquera fica longe da região dos hotéis e da noite LGBT+. Vá e volte de metrô; app de transporte na saída do jogo demora e fica caro.',
      ],
      en: [
        'Metro Line 3 (red) or CPTM train Line 11 (coral), Corinthians-Itaquera station. From downtown (Sé or República), about 30 to 40 minutes.',
        'From the station it’s about a 10-minute signposted walk to the stadium.',
        'Itaquera is far from the hotel areas and the LGBTQ+ nightlife. Take the metro both ways; ride-hailing after the match is slow and pricey.',
      ],
      es: [
        'Metro Línea 3 (roja) o tren CPTM Línea 11 (coral), estación Corinthians-Itaquera. Desde el centro (Sé o República), unos 30 a 40 minutos.',
        'De la estación al estadio son unos 10 minutos a pie, con señalización.',
        'Itaquera queda lejos de la zona de hoteles y de la noche LGBT+. Ve y vuelve en metro; el auto por app a la salida demora y sale caro.',
      ],
    },
  },
  {
    id: 'bra-3', data: '2027-07-04', sede: 'brasilia', estadio: 'Estádio Mané Garrincha', bairro: 'Eixo Monumental',
    rotulo: { pt: '3º jogo · fase de grupos', en: 'Match 3 · group stage', es: '3.er partido · fase de grupos' },
    adversaria: null, horario: null,
    chegar: {
      pt: [
        'O estádio fica no Eixo Monumental, perto da Torre de TV, a poucos minutos do Setor Hoteleiro.',
        'Do Setor Hoteleiro dá para ir a pé ou de app de transporte. Brasília é feita para carro: calçadas longas e pouca sombra.',
        'O plano de transporte dos dias de jogo sai mais perto do torneio. A gente atualiza aqui.',
      ],
      en: [
        'The stadium sits on the Eixo Monumental, near the TV Tower, a few minutes from the Hotel Sector.',
        'From the Hotel Sector you can walk or take a ride-hailing app. Brasília is built for cars: long walks and little shade.',
        'The match-day transport plan comes out closer to the tournament. We’ll update it here.',
      ],
      es: [
        'El estadio está en el Eixo Monumental, cerca de la Torre de TV, a pocos minutos del Sector Hotelero.',
        'Desde el Sector Hotelero puedes ir a pie o en auto por app. Brasília está hecha para el auto: tramos largos y poca sombra.',
        'El plan de transporte de los días de partido sale cerca del torneo. Lo actualizamos aquí.',
      ],
    },
  },
];

// ---------- Guia completo de São Paulo ----------
export type ItemGuia = { titulo?: L; texto: L };
export type SecaoGuia = {
  id: string;
  icone: string;
  titulo: L;
  itens: ItemGuia[];
  botao?: { rotulo: L; rota: string };
};

const t3 = (pt: string, en: string, es: string): L => ({ pt, en, es });

export const GUIA_SP = {
  cidade: 'São Paulo',
  resumo: t3(
    'A maior cidade da América do Sul e casa da maior Parada LGBT+ do mundo. Recebe 10 jogos, incluindo o 2º jogo do Brasil (29/06), uma semifinal (21/07) e a disputa do 3º lugar (24/07).',
    'South America’s largest city and home to the world’s biggest Pride parade. It hosts 10 matches, including Brazil’s 2nd match (Jun 29), a semi-final (Jul 21) and the 3rd-place match (Jul 24).',
    'La ciudad más grande de Sudamérica y sede de la mayor Marcha LGBT+ del mundo. Recibe 10 partidos, entre ellos el 2.º de Brasil (29/06), una semifinal (21/07) y el partido por el 3.er puesto (24/07).',
  ),
  secoes: [
    {
      id: 'aeroporto', icone: 'navigation', titulo: t3('Chegar do aeroporto', 'Getting in from the airport', 'Llegar desde el aeropuerto'),
      itens: [
        { titulo: t3('Guarulhos (GRU) · voos internacionais', 'Guarulhos (GRU) · international flights', 'Guarulhos (GRU) · vuelos internacionales'),
          texto: t3(
            'Trem da CPTM Linha 13 (jade), estação Aeroporto-Guarulhos. Um ônibus gratuito leva dos terminais até a estação. Táxi oficial ou app de transporte: de 45 minutos a mais de 1h30, conforme o trânsito.',
            'CPTM train Line 13 (jade), Aeroporto-Guarulhos station. A free shuttle bus runs from the terminals to the station. Official taxi or ride-hailing: 45 minutes to over 1h30 depending on traffic.',
            'Tren CPTM Línea 13 (jade), estación Aeroporto-Guarulhos. Un bus gratuito lleva de las terminales a la estación. Taxi oficial o auto por app: de 45 minutos a más de 1h30, según el tráfico.',
          ) },
        { titulo: t3('Congonhas (CGH) · voos nacionais', 'Congonhas (CGH) · domestic flights', 'Congonhas (CGH) · vuelos nacionales'),
          texto: t3(
            'Fica dentro da cidade. Do Rio ou de Brasília, é o jeito mais rápido de chegar. App de transporte até a Paulista leva uns 20 a 40 minutos.',
            'It’s inside the city. From Rio or Brasília, it’s the quickest way in. A ride to Avenida Paulista takes about 20 to 40 minutes.',
            'Está dentro de la ciudad. Desde Río o Brasília es la forma más rápida de llegar. Un auto por app hasta la Paulista tarda unos 20 a 40 minutos.',
          ) },
        { texto: t3(
            'No táxi, use só o do ponto oficial do aeroporto. Não aceite carona oferecida no saguão.',
            'For taxis, use only the airport’s official rank. Don’t accept rides offered in the arrivals hall.',
            'En taxi, usa solo la parada oficial del aeropuerto. No aceptes viajes ofrecidos en el hall.',
          ) },
      ],
    },
    {
      id: 'ficar', icone: 'home', titulo: t3('Onde ficar', 'Where to stay', 'Dónde alojarse'),
      itens: [
        { texto: t3(
            'O estádio fica em Itaquera, bairro residencial e longe de tudo. Melhor ficar no centro expandido e ir de metrô no dia do jogo (Linha 3 vermelha, direto).',
            'The stadium is in Itaquera, a residential area far from everything. Better to stay centrally and take the metro on match day (Line 3 red, direct).',
            'El estadio está en Itaquera, barrio residencial y lejos de todo. Mejor alojarse en el centro ampliado e ir en metro el día del partido (Línea 3 roja, directo).',
          ) },
        { titulo: t3('Paulista, Consolação e Jardins', 'Paulista, Consolação and Jardins', 'Paulista, Consolação y Jardins'),
          texto: t3('Perto da Rua Frei Caneca e da Augusta, coração da noite LGBT+. Metrô na porta.', 'Close to Rua Frei Caneca and Augusta, the heart of LGBTQ+ nightlife. Metro on the doorstep.', 'Cerca de la Rua Frei Caneca y la Augusta, corazón de la noche LGBT+. Metro en la puerta.') },
        { titulo: t3('República e Centro', 'República and Downtown', 'República y Centro'),
          texto: t3('Mais barato, perto do Museu da Diversidade Sexual e do Largo do Arouche. À noite, ande em ruas movimentadas.', 'Cheaper, near the Museum of Sexual Diversity and Largo do Arouche. At night, stick to busy streets.', 'Más barato, cerca del Museo de la Diversidad Sexual y el Largo do Arouche. De noche, camina por calles con movimiento.') },
        { titulo: t3('Pinheiros e Vila Madalena', 'Pinheiros and Vila Madalena', 'Pinheiros y Vila Madalena'),
          texto: t3('Bares, arte de rua e restaurantes. Metrô Linha 4 (amarela) e Linha 2 (verde).', 'Bars, street art and restaurants. Metro Line 4 (yellow) and Line 2 (green).', 'Bares, arte urbano y restaurantes. Metro Línea 4 (amarilla) y Línea 2 (verde).') },
      ],
      botao: { rotulo: t3('Hospedagens acolhedoras no app', 'LGBTQ+-friendly stays in the app', 'Alojamientos acogedores en la app'), rota: '/destino/sao-paulo' },
    },
    {
      id: 'roteiro1', icone: 'sun', titulo: t3('Roteiro de 1 dia', '1-day itinerary', 'Itinerario de 1 día'),
      itens: [
        { titulo: t3('Manhã', 'Morning', 'Mañana'), texto: t3('Avenida Paulista e o MASP. Aos domingos a avenida fecha para carros e vira passeio.', 'Avenida Paulista and MASP. On Sundays the avenue closes to cars and becomes a promenade.', 'Avenida Paulista y el MASP. Los domingos la avenida se cierra a los autos y se vuelve paseo.') },
        { titulo: t3('Tarde', 'Afternoon', 'Tarde'), texto: t3('Museu da Diversidade Sexual (estação República) e almoço no centro.', 'Museum of Sexual Diversity (República station) and lunch downtown.', 'Museo de la Diversidad Sexual (estación República) y almuerzo en el centro.') },
        { titulo: t3('Noite', 'Evening', 'Noche'), texto: t3('Frei Caneca e Augusta: bares, karaokês e festas. Veja o que tem hoje no app.', 'Frei Caneca and Augusta: bars, karaoke and parties. Check what’s on tonight in the app.', 'Frei Caneca y Augusta: bares, karaokes y fiestas. Mira qué hay hoy en la app.') },
      ],
    },
    {
      id: 'roteiro3', icone: 'calendar', titulo: t3('Roteiro de 3 dias', '3-day itinerary', 'Itinerario de 3 días'),
      itens: [
        { titulo: t3('Dia 1 · Centro e Paulista', 'Day 1 · Downtown and Paulista', 'Día 1 · Centro y Paulista'), texto: t3('Mercado Municipal, Theatro Municipal, Museu da Diversidade Sexual, fim de tarde na Paulista e noite na Frei Caneca.', 'Municipal Market, Municipal Theatre, Museum of Sexual Diversity, sunset on Paulista and a night on Frei Caneca.', 'Mercado Municipal, Theatro Municipal, Museo de la Diversidad Sexual, atardecer en la Paulista y noche en la Frei Caneca.') },
        { titulo: t3('Dia 2 · Parques e bairros', 'Day 2 · Parks and neighbourhoods', 'Día 2 · Parques y barrios'), texto: t3('Parque Ibirapuera e seus museus pela manhã; à tarde, Beco do Batman e Vila Madalena; jantar em Pinheiros.', 'Ibirapuera Park and its museums in the morning; in the afternoon, Beco do Batman and Vila Madalena; dinner in Pinheiros.', 'Parque Ibirapuera y sus museos por la mañana; por la tarde, Beco do Batman y Vila Madalena; cena en Pinheiros.') },
        { titulo: t3('Dia 3 · Dia de jogo', 'Day 3 · Match day', 'Día 3 · Día de partido'), texto: t3('Liberdade (bairro japonês) de manhã, metrô até Itaquera com folga, e depois do jogo de volta ao centro para comemorar.', 'Liberdade (Japanese district) in the morning, metro to Itaquera with time to spare, then back downtown to celebrate.', 'Liberdade (barrio japonés) por la mañana, metro a Itaquera con tiempo, y después del partido de vuelta al centro a festejar.') },
      ],
      botao: { rotulo: t3('Roteiros do Dicas em SP', 'Dicas itineraries in SP', 'Itinerarios de Dicas en SP'), rota: '/roteiros' },
    },
    {
      id: 'noite', icone: 'moon', titulo: t3('Noite LGBT+', 'LGBTQ+ nightlife', 'Noche LGBT+'),
      itens: [
        { texto: t3('Os polos são a Rua Frei Caneca, a Rua Augusta, o Largo do Arouche e a região da República. Tem de bar tranquilo a festa até de manhã.', 'The hubs are Rua Frei Caneca, Rua Augusta, Largo do Arouche and the República area. From quiet bars to parties until sunrise.', 'Los polos son la Rua Frei Caneca, la Rua Augusta, el Largo do Arouche y la zona de República. Desde bares tranquilos hasta fiestas hasta el amanecer.') },
        { texto: t3('No dia de jogo, os bares parceiros do Dicas passam a partida. Procure o selo Espaço Seguro.', 'On match days, Dicas partner bars show the game. Look for the Safe Space seal.', 'En día de partido, los bares aliados de Dicas pasan el juego. Busca el sello Espacio Seguro.') },
      ],
      botao: { rotulo: t3('Festas e bares de hoje', 'Tonight’s parties and bars', 'Fiestas y bares de hoy'), rota: '/(tabs)/events' },
    },
    {
      id: 'comer', icone: 'coffee', titulo: t3('Comer', 'Eating', 'Comer'),
      itens: [
        { texto: t3('Sanduíche de mortadela no Mercado Municipal, pizza (a cidade é famosa por ela), comida japonesa na Liberdade e boteco com petisco e cerveja gelada.', 'Mortadella sandwich at the Municipal Market, pizza (the city is famous for it), Japanese food in Liberdade and a classic boteco with snacks and cold beer.', 'Sándwich de mortadela en el Mercado Municipal, pizza (la ciudad es famosa por ella), comida japonesa en Liberdade y un boteco con picoteo y cerveza helada.') },
        { texto: t3('Em restaurante, os 10% de serviço costumam vir na conta e são opcionais.', 'At restaurants, a 10% service charge is usually added to the bill and is optional.', 'En restaurantes, el 10% de servicio suele venir en la cuenta y es opcional.') },
      ],
      botao: { rotulo: t3('Gastronomia no app', 'Food in the app', 'Gastronomía en la app'), rota: '/category/gastronomia' },
    },
    {
      id: 'seguranca', icone: 'shield', titulo: t3('Segurança e direitos', 'Safety and rights', 'Seguridad y derechos'),
      itens: [
        { texto: t3('Emergência: 190 (polícia), 192 (ambulância), 193 (bombeiros). Disque 100 para denunciar LGBTfobia; 180 é a Central de Atendimento à Mulher. Todas as ligações são gratuitas.', 'Emergency: 190 (police), 192 (ambulance), 193 (fire). Dial 100 to report LGBTQ+phobia; 180 is the women’s helpline. All calls are free.', 'Emergencia: 190 (policía), 192 (ambulancia), 193 (bomberos). Disque 100 para denunciar LGBTfobia; 180 es la línea de atención a la mujer. Todas las llamadas son gratuitas.') },
        { texto: t3('No Brasil, o casamento entre pessoas do mesmo gênero é garantido e a LGBTfobia é crime (STF, 2019).', 'In Brazil, same-sex marriage is guaranteed and LGBTQ+phobia is a crime (Supreme Court, 2019).', 'En Brasil, el matrimonio entre personas del mismo género está garantizado y la LGBTfobia es delito (STF, 2019).') },
        { texto: t3('Celular guardado na rua e no metrô cheio. À noite, prefira app de transporte a caminhar por rua vazia. Use o "Cheguei bem" para avisar alguém quando chegar.', 'Keep your phone away on the street and in a crowded metro. At night, take a ride rather than walking empty streets. Use “I got home” to let someone know you arrived.', 'Guarda el celular en la calle y en el metro lleno. De noche, prefiere el auto por app a caminar por calles vacías. Usa “Llegué bien” para avisarle a alguien.') },
      ],
      botao: { rotulo: t3('Cheguei bem e contatos', 'I got home & contacts', 'Llegué bien y contactos'), rota: '/seguranca' },
    },
    {
      id: 'praticas', icone: 'info', titulo: t3('Dicas práticas', 'Practical tips', 'Consejos prácticos'),
      itens: [
        { titulo: t3('Clima', 'Weather', 'Clima'), texto: t3('Junho e julho são inverno: dias secos, de uns 12 °C de manhã a 23 °C à tarde. Leve casaco para a noite.', 'June and July are winter: dry days, from about 12 °C in the morning to 23 °C in the afternoon. Bring a jacket for the evening.', 'Junio y julio son invierno: días secos, de unos 12 °C a la mañana a 23 °C a la tarde. Lleva abrigo para la noche.') },
        { titulo: t3('Pagamentos', 'Payments', 'Pagos'), texto: t3('Cartão de crédito e por aproximação é aceito quase em todo lugar. Pix é o pagamento instantâneo do Brasil; alguns apps já deixam estrangeiro usar.', 'Credit and contactless cards are accepted almost everywhere. Pix is Brazil’s instant payment; some apps already let foreigners use it.', 'La tarjeta de crédito y sin contacto se acepta en casi todos lados. Pix es el pago instantáneo de Brasil; algunas apps ya permiten usarlo a extranjeros.') },
        { titulo: t3('Celular e transporte', 'Phone and transport', 'Celular y transporte'), texto: t3('eSIM ou chip pré-pago com documento. Uber e 99 funcionam bem. No metrô, dá para pagar a catraca com cartão por aproximação.', 'eSIM or a prepaid SIM with ID. Uber and 99 work well. In the metro you can tap a contactless card at the turnstile.', 'eSIM o chip prepago con documento. Uber y 99 funcionan bien. En el metro puedes pagar con tarjeta sin contacto en el torniquete.') },
        { titulo: t3('Tomada', 'Plugs', 'Enchufes'), texto: t3('Padrão brasileiro de 3 pinos redondos (tipo N). Em São Paulo a voltagem é 127 V na maioria dos lugares; confira no hotel.', 'Brazilian 3-round-pin standard (type N). In São Paulo most outlets are 127 V; check at your hotel.', 'Norma brasileña de 3 patas redondas (tipo N). En São Paulo la mayoría es 127 V; confírmalo en el hotel.') },
      ],
      botao: { rotulo: t3('Dicas sobre o Brasil', 'Brazil tips', 'Consejos sobre Brasil'), rota: '/dicas-brasil' },
    },
  ] as SecaoGuia[],
};


// ---------- Experiências Brasil (São Paulo, dias sem jogo) ----------
export const EXPERIENCIAS: { id: string; icone: string; cores: [string, string]; titulo: L; sub: L }[] = [
  { id: 'drag', icone: 'star', cores: ['#DB2777', '#6D28D9'], titulo: { pt: 'Vista-se de drag', en: 'Drag makeover', es: 'Vístete de drag' }, sub: { pt: 'Maquiagem e figurino com drag queens de SP', en: 'Make-up and styling with São Paulo drag queens', es: 'Maquillaje y vestuario con drag queens de SP' } },
  { id: 'samba', icone: 'music', cores: ['#B45309', '#DB2777'], titulo: { pt: 'Samba no pé', en: 'Samba lesson', es: 'Clase de samba' }, sub: { pt: 'Aula para iniciantes e roda de samba', en: 'Beginners’ class and live samba circle', es: 'Clase para principiantes y rueda de samba' } },
  { id: 'percussao', icone: 'disc', cores: ['#15803D', '#0E7490'], titulo: { pt: 'Oficina de percussão', en: 'Percussion workshop', es: 'Taller de percusión' }, sub: { pt: 'Com os blocos LGBT+ do Carnaval', en: 'With São Paulo’s LGBTQ+ Carnival bands', es: 'Con los bloques LGBT+ del Carnaval' } },
  { id: 'forro', icone: 'heart', cores: ['#0EA5E9', '#4338CA'], titulo: { pt: 'Forró para iniciantes', en: 'Forró for beginners', es: 'Forró para principiantes' }, sub: { pt: 'O Brasil do interior, dançado em dupla', en: 'Brazil’s countryside dance, in pairs', es: 'El Brasil del interior, bailado en pareja' } },
  { id: 'caipirinha', icone: 'coffee', cores: ['#65A30D', '#15803D'], titulo: { pt: 'Caipirinha e boteco', en: 'Caipirinha & bar food', es: 'Caipiriña y botequín' }, sub: { pt: 'Aula de drink e petiscos · 18+', en: 'Cocktail class and snacks · 18+', es: 'Clase de trago y picadas · 18+' } },
  { id: 'historia', icone: 'book-open', cores: ['#6D28D9', '#1E3A8A'], titulo: { pt: 'História LGBT+ do centro', en: 'LGBTQ+ history walk', es: 'Historia LGBT+ del centro' }, sub: { pt: 'Roteiro a pé até o Museu da Diversidade', en: 'Walking tour to the Diversity Museum', es: 'Recorrido a pie hasta el Museo de la Diversidad' } },
];

// ---------- Agenda: os 64 jogos (tabela da planilha do orçamento, 09/12/2026) ----------
// Adversárias e horários saem no sorteio de 11/12. Jogos de 28/06: confirmar o dia na tabela oficial.
export type JogoAgenda = { n: number; data: string; sede: string; fase: string; jogo: string; brasil?: string };
export const AGENDA: JogoAgenda[] = [
  { n: 1, data: '2027-06-24', sede: 'rio-de-janeiro', fase: 'Grupo A', jogo: 'Brasil × a definir (abertura)', brasil: 'bra-1' },
  { n: 2, data: '2027-06-25', sede: 'salvador', fase: 'Grupo A', jogo: 'A definir' },
  { n: 3, data: '2027-06-25', sede: 'brasilia', fase: 'Grupo B', jogo: 'A definir' },
  { n: 4, data: '2027-06-25', sede: 'sao-paulo', fase: 'Grupo B', jogo: 'A definir' },
  { n: 5, data: '2027-06-26', sede: 'belo-horizonte', fase: 'Grupo C', jogo: 'A definir' },
  { n: 6, data: '2027-06-26', sede: 'porto-alegre', fase: 'Grupo C', jogo: 'A definir' },
  { n: 7, data: '2027-06-26', sede: 'fortaleza', fase: 'Grupo D', jogo: 'A definir' },
  { n: 8, data: '2027-06-26', sede: 'rio-de-janeiro', fase: 'Grupo D', jogo: 'A definir' },
  { n: 9, data: '2027-06-27', sede: 'brasilia', fase: 'Grupo E', jogo: 'A definir' },
  { n: 10, data: '2027-06-27', sede: 'recife', fase: 'Grupo E', jogo: 'A definir' },
  { n: 11, data: '2027-06-27', sede: 'salvador', fase: 'Grupo F', jogo: 'A definir' },
  { n: 12, data: '2027-06-27', sede: 'sao-paulo', fase: 'Grupo F', jogo: 'A definir' },
  { n: 13, data: '2027-06-28', sede: 'belo-horizonte', fase: 'Grupo G', jogo: 'A definir' },
  { n: 14, data: '2027-06-28', sede: 'fortaleza', fase: 'Grupo G', jogo: 'A definir' },
  { n: 15, data: '2027-06-28', sede: 'porto-alegre', fase: 'Grupo H', jogo: 'A definir' },
  { n: 16, data: '2027-06-29', sede: 'salvador', fase: 'Grupo H', jogo: 'A definir' },
  { n: 17, data: '2027-06-29', sede: 'recife', fase: 'Grupo A', jogo: 'A definir' },
  { n: 18, data: '2027-06-29', sede: 'sao-paulo', fase: 'Grupo A', jogo: 'Brasil × a definir', brasil: 'bra-2' },
  { n: 19, data: '2027-06-30', sede: 'belo-horizonte', fase: 'Grupo B', jogo: 'A definir' },
  { n: 20, data: '2027-06-30', sede: 'porto-alegre', fase: 'Grupo B', jogo: 'A definir' },
  { n: 21, data: '2027-06-30', sede: 'rio-de-janeiro', fase: 'Grupo C', jogo: 'A definir' },
  { n: 22, data: '2027-07-01', sede: 'brasilia', fase: 'Grupo C', jogo: 'A definir' },
  { n: 23, data: '2027-07-01', sede: 'recife', fase: 'Grupo D', jogo: 'A definir' },
  { n: 24, data: '2027-07-01', sede: 'sao-paulo', fase: 'Grupo D', jogo: 'A definir' },
  { n: 25, data: '2027-07-02', sede: 'fortaleza', fase: 'Grupo E', jogo: 'A definir' },
  { n: 26, data: '2027-07-02', sede: 'salvador', fase: 'Grupo E', jogo: 'A definir' },
  { n: 27, data: '2027-07-02', sede: 'belo-horizonte', fase: 'Grupo F', jogo: 'A definir' },
  { n: 28, data: '2027-07-03', sede: 'porto-alegre', fase: 'Grupo F', jogo: 'A definir' },
  { n: 29, data: '2027-07-03', sede: 'recife', fase: 'Grupo G', jogo: 'A definir' },
  { n: 30, data: '2027-07-03', sede: 'rio-de-janeiro', fase: 'Grupo G', jogo: 'A definir' },
  { n: 31, data: '2027-07-04', sede: 'fortaleza', fase: 'Grupo H', jogo: 'A definir' },
  { n: 32, data: '2027-07-04', sede: 'sao-paulo', fase: 'Grupo H', jogo: 'A definir' },
  { n: 33, data: '2027-07-04', sede: 'brasilia', fase: 'Grupo A', jogo: 'Brasil × a definir', brasil: 'bra-3' },
  { n: 34, data: '2027-07-04', sede: 'salvador', fase: 'Grupo A', jogo: 'A definir' },
  { n: 35, data: '2027-07-05', sede: 'recife', fase: 'Grupo B', jogo: 'A definir' },
  { n: 36, data: '2027-07-05', sede: 'rio-de-janeiro', fase: 'Grupo B', jogo: 'A definir' },
  { n: 37, data: '2027-07-05', sede: 'belo-horizonte', fase: 'Grupo C', jogo: 'A definir' },
  { n: 38, data: '2027-07-05', sede: 'porto-alegre', fase: 'Grupo C', jogo: 'A definir' },
  { n: 39, data: '2027-07-06', sede: 'brasilia', fase: 'Grupo D', jogo: 'A definir' },
  { n: 40, data: '2027-07-06', sede: 'fortaleza', fase: 'Grupo D', jogo: 'A definir' },
  { n: 41, data: '2027-07-07', sede: 'recife', fase: 'Grupo E', jogo: 'A definir' },
  { n: 42, data: '2027-07-07', sede: 'belo-horizonte', fase: 'Grupo E', jogo: 'A definir' },
  { n: 43, data: '2027-07-07', sede: 'rio-de-janeiro', fase: 'Grupo F', jogo: 'A definir' },
  { n: 44, data: '2027-07-07', sede: 'salvador', fase: 'Grupo F', jogo: 'A definir' },
  { n: 45, data: '2027-07-08', sede: 'fortaleza', fase: 'Grupo G', jogo: 'A definir' },
  { n: 46, data: '2027-07-08', sede: 'sao-paulo', fase: 'Grupo G', jogo: 'A definir' },
  { n: 47, data: '2027-07-08', sede: 'brasilia', fase: 'Grupo H', jogo: 'A definir' },
  { n: 48, data: '2027-07-08', sede: 'porto-alegre', fase: 'Grupo H', jogo: 'A definir' },
  { n: 49, data: '2027-07-10', sede: 'fortaleza', fase: 'Oitavas', jogo: '1º A × 2º B' },
  { n: 50, data: '2027-07-10', sede: 'recife', fase: 'Oitavas', jogo: '1º C × 2º D' },
  { n: 51, data: '2027-07-11', sede: 'belo-horizonte', fase: 'Oitavas', jogo: '1º B × 2º A' },
  { n: 52, data: '2027-07-11', sede: 'sao-paulo', fase: 'Oitavas', jogo: '1º D × 2º C' },
  { n: 53, data: '2027-07-12', sede: 'porto-alegre', fase: 'Oitavas', jogo: '1º E × 2º F' },
  { n: 54, data: '2027-07-12', sede: 'salvador', fase: 'Oitavas', jogo: '1º G × 2º H' },
  { n: 55, data: '2027-07-13', sede: 'fortaleza', fase: 'Oitavas', jogo: '1º F × 2º E' },
  { n: 56, data: '2027-07-13', sede: 'brasilia', fase: 'Oitavas', jogo: '1º H × 2º G' },
  { n: 57, data: '2027-07-16', sede: 'belo-horizonte', fase: 'Quartas', jogo: 'Venc. 49 × Venc. 50' },
  { n: 58, data: '2027-07-16', sede: 'rio-de-janeiro', fase: 'Quartas', jogo: 'Venc. 53 × Venc. 54' },
  { n: 59, data: '2027-07-17', sede: 'fortaleza', fase: 'Quartas', jogo: 'Venc. 51 × Venc. 52' },
  { n: 60, data: '2027-07-17', sede: 'sao-paulo', fase: 'Quartas', jogo: 'Venc. 55 × Venc. 56' },
  { n: 61, data: '2027-07-20', sede: 'sao-paulo', fase: 'Semifinal', jogo: 'Venc. 57 × Venc. 58' },
  { n: 62, data: '2027-07-21', sede: 'rio-de-janeiro', fase: 'Semifinal', jogo: 'Venc. 59 × Venc. 60' },
  { n: 63, data: '2027-07-24', sede: 'sao-paulo', fase: '3º lugar', jogo: 'Perd. 61 × Perd. 62' },
  { n: 64, data: '2027-07-25', sede: 'rio-de-janeiro', fase: 'Final', jogo: 'Venc. 61 × Venc. 62' },
];

// Letreiro dos jogos do Brasil (banner ilustrado da Home, da Trip e do módulo)
export function letreiroJogos(i: Idioma): string[] {
  const meses: Record<Idioma, string[]> = { pt: ['JUN', 'JUL'], en: ['JUN', 'JUL'], es: ['JUN', 'JUL'] };
  const jogos = JOGOS_BRASIL.map((j) => {
    const [, m, d] = j.data.split('-');
    const sede = SEDES.find((x) => x.slug === j.sede)!;
    return `${Number(d)} ${meses[i][m === '06' ? 0 : 1]} · BRASIL × ${j.adversaria ? j.adversaria.toUpperCase() : '?'} · ${(sede.curto || j.estadio.replace('Estádio ', '')).toUpperCase()}`;
  });
  return [...jogos, ...tx(T.letJogos, i).split('|')];
}
