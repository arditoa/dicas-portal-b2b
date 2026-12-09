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
export type Sede = { slug: string; cidade: string; estadio: string; jogos: number; guia?: string };
// Jogos por estádio (checados em 09/12/2026). Só SP tem guia por enquanto.
export const SEDES: Sede[] = [
  { slug: 'sao-paulo', cidade: 'São Paulo', estadio: 'Neo Química Arena', jogos: 10, guia: '/adm/brasil2027/guia-sao-paulo' },
  { slug: 'rio-de-janeiro', cidade: 'Rio de Janeiro', estadio: 'Maracanã', jogos: 9 },
  { slug: 'fortaleza', cidade: 'Fortaleza', estadio: 'Castelão', jogos: 9 },
  { slug: 'belo-horizonte', cidade: 'Belo Horizonte', estadio: 'Mineirão', jogos: 8 },
  { slug: 'brasilia', cidade: 'Brasília', estadio: 'Mané Garrincha', jogos: 7 },
  { slug: 'porto-alegre', cidade: 'Porto Alegre', estadio: 'Beira-Rio', jogos: 7 },
  { slug: 'recife', cidade: 'Recife', estadio: 'Arena de Pernambuco', jogos: 7 },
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
    id: 'bra-1', data: '2027-06-24', sede: 'rio-de-janeiro', estadio: 'Maracanã', bairro: 'Maracanã · Zona Norte',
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
