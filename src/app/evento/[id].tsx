// Rodada 66 — página de detalhes da festa/evento.
//
// Antes, tocar numa festa (no "O que fazer hoje" ou na aba Eventos) levava
// pra aba Eventos inteira ou abria direto o modal da Lista VIP. Agora abre
// esta página: flier grande, selo FESTA, data e horário, local (com link
// pra página do local e "Como chegar"), descrição, tags e a Lista VIP com o
// mesmo fluxo de antes (enviar nome, acompanhar status, cancelar, avaliar o local
// depois). Nov/2026: o check-in deixou de ser autodeclarado — o aprovado mostra um QR/código
// e a casa confirma a entrada no Modo porta do portal.
//
// A descrição cadastrada pelo portal traz no final "Contato: nome —
// WhatsApp" do organizador (uso interno da equipe) — essas linhas são
// removidas aqui pra não expor o telefone do organizador.
import ZoomImagem from '../../components/ZoomImagem';
import { useDenunciar } from '../../components/FolhaDenuncia';
import { tituloBonito } from '../../lib/nomeBonito';
import { TITULO_SECAO } from '../../constants/theme';
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Platform, ScrollView, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import SeloMarca from '../../components/SeloMarca';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import ComprarIngressos from '../../components/ComprarIngressos';
import { ALTURA_BOTAO_FIXO, BotaoFixoRodape } from '../../components/publico/BotaoFixoRodape';
import { ingressosDaFesta, IngressosDaFesta, reais } from '../../lib/ingressos';
import { marcaDoItem, textoRestam, useMarcasAtivas } from '../../lib/marcas';
import { EuVouCompleto } from '../../components/EuVou';
import FundoFesta, { coresDaFesta } from '../../components/FundoFesta';
import { registrarCliqueIngresso, registrarCliqueRota, registrarVisualizacaoFesta } from '../../lib/analytics';
import { useAuth } from '../../lib/authContext';
import { supabase } from '../../lib/supabase';
import { linkDaFesta } from '../../lib/linkFesta';
import { GRUPOS_EVENTO, LEGADO_EVENTO, rotuloTag, slugTag } from '../../lib/taxonomia';
import { useRastrearTela } from '../../lib/usoTelas';
import { BOTAO } from '../../components/ui/Botao';

// dez/2026 (B6) — cores do app do público (desenho "Página da festa").
const C = {
  bg: '#0F0A1A',
  card: '#1C1530',
  border: '#2E2545',
  text: '#FFFFFF',
  dim: '#B8B0C8',
  muted: '#7D7494',
  pink: '#FF4FA3',
  purple: '#A855F7',
  lilas: '#C4B5FD',
  green: '#34D399',
  gold: '#F5C451',
};
type FormaEntrada = 'lista' | 'app' | 'externo' | 'porta';
// 03/12/2026 (Andrea: "vale reduzir o cabeçalho?") — 380 → 300: o nome, a data e o "Eu vou" aparecem sem rolar.
// Tocar no flyer abre ele inteiro com zoom.
const ALTURA_FLYER = 300;

const STATUS_LABEL: Record<string, { texto: string; cor: string; icone: string }> = {
  solicitada: { texto: 'Nome enviado — esta lista confere cada nome antes', cor: C.gold, icone: 'clock' },
  aprovada: { texto: 'Você está na lista! Mostre o QR code na porta', cor: C.green, icone: 'check-circle' },
  rejeitada: { texto: 'Solicitação não aprovada', cor: C.pink, icone: 'x-circle' },
  cancelada: { texto: 'Solicitação cancelada', cor: C.dim, icone: 'slash' },
  check_in: { texto: 'Entrada confirmada na portaria. Boa festa!', cor: C.green, icone: 'check-circle' },
};

const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

type ListaVip = { id: string; titulo: string; vagas_limite: number | null; vagas_ocupadas: number; ativa: boolean };
type Evento = {
  id: string;
  titulo: string;
  descricao: string | null;
  data_inicio: string;
  data_fim: string | null;
  estilos_musicais: string[] | null;
  publico_tags: string[] | null;
  tags?: string[] | null;
  foto_capa_url: string | null;
  plano_destaque: string;
  destaque_secoes: string[] | null;
  destaque_ate: string | null;
  local_id: string | null;
  locais: { id: string; nome: string; bairro: string | null; bairro_exibicao?: string | null; cidade: string | null; endereco: string | null; lat: number | null; lng: number | null } | null;
  listas_vip: ListaVip[] | null;
  // Etapa 3 — o que o parceiro salva no Modo parceiro (migração 099). Sem a 099, ficam vazios.
  cor1?: string | null;
  cor2?: string | null;
  textura?: string | null;
  chamada?: string | null;
  destaques?: string[] | null;
  link_ingresso?: string | null;
  exigir_foto?: boolean | null;
  entrada_centavos?: number | null; // 151: valor na porta (0 = grátis)
};
const CAMPOS_VISUAL = 'cor1, cor2, textura, chamada, destaques, link_ingresso, exigir_foto';

const CAMPOS =
  'id, titulo, descricao, data_inicio, data_fim, estilos_musicais, publico_tags, foto_capa_url, plano_destaque, destaque_secoes, destaque_ate, local_id, locais(id, nome, bairro, bairro_exibicao, cidade, endereco, lat, lng), listas_vip(id, titulo, vagas_limite, vagas_ocupadas, ativa)';

function limparDescricao(texto: string | null): string | null {
  if (!texto) return null;
  const partes = texto
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p && !/^contato:/i.test(p) && !/^local:/i.test(p) && !/^cidade:/i.test(p));
  return partes.length ? partes.join('\n\n') : null;
}

function dataPorExtenso(iso: string): string {
  const d = new Date(iso);
  const hoje = new Date();
  const amanha = new Date();
  amanha.setDate(hoje.getDate() + 1);
  const mesmoDia = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (mesmoDia(d, hoje)) return 'Hoje';
  if (mesmoDia(d, amanha)) return 'Amanhã';
  const dia = DIAS[d.getDay()];
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1)}, ${d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' })}`;
}

const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

// Tags do evento agrupadas pela taxonomia oficial (+ equivalentes dos campos antigos)
function tagsAgrupadas(ev: Evento) {
  const slugs = new Set<string>(ev.tags || []);
  for (const [slug, legado] of Object.entries(LEGADO_EVENTO)) {
    if (legado.some((l) => ev.estilos_musicais?.includes(l) || ev.publico_tags?.includes(l))) slugs.add(slug);
  }
  slugs.delete('todos_os_publicos');
  slugs.delete('para_todes');
  // Rodada 136 — marcou gays e lésbicas juntos: mostra uma etiqueta só, "Gays e lésbicas".
  if (slugs.has('predominancia_gay') && slugs.has('predominancia_lesbica')) {
    slugs.delete('predominancia_gay');
    slugs.delete('predominancia_lesbica');
    slugs.add('gays_e_lesbicas');
  }
  return GRUPOS_EVENTO.map((g) => ({ titulo: g.titulo, tags: g.tags.map(slugTag).filter((t) => slugs.has(t)) })).filter((g) => g.tags.length > 0);
}

export default function EventoScreen() {
  useRastrearTela('evento');
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, session } = useAuth();

  const [flyerZoom, setFlyerZoom] = useState(false); // 03/12/2026
  const [carregando, setCarregando] = useState(true);
  const den = useDenunciar();
  const [ev, setEv] = useState<Evento | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [solicitacaoId, setSolicitacaoId] = useState<string | null>(null);
  const [acompanhantes, setAcompanhantes] = useState(0);
  const [enviando, setEnviando] = useState(false);
  // Etapa 3 — Lista VIP que pede foto de conferência (eventos.exigir_foto). A foto é privada
  // (bucket fotos-conferencia, "<user_id>/foto.jpg"): só a portaria da festa vê, na janela da festa.
  const [temFotoConferencia, setTemFotoConferencia] = useState<boolean | null>(null);
  const [enviandoFoto, setEnviandoFoto] = useState(false);

  const lista = ev?.listas_vip?.find((l) => l.ativa) || null;

  const carregar = useCallback(async () => {
    if (!id) return;
    setCarregando(true);
    try {
      // `tags` vem da migration 036; sem ela, segue com os campos antigos.
      // Etapa 3 — visual, ingresso e "exigir foto" vêm da 099; sem ela, cai para os campos de antes.
      let r: any = await supabase.from('eventos').select(`${CAMPOS}, tags, ${CAMPOS_VISUAL}, onde_nome, onde_endereco, onde_bairro, entrada_centavos`).eq('id', id).maybeSingle();
      if (r.error) r = await supabase.from('eventos').select(`${CAMPOS}, tags, ${CAMPOS_VISUAL}`).eq('id', id).maybeSingle();
      if (r.error) r = await supabase.from('eventos').select(`${CAMPOS}, tags`).eq('id', id).maybeSingle();
      if (r.error) r = await supabase.from('eventos').select(CAMPOS).eq('id', id).maybeSingle();
      const bruto = (r.data as any) || null;
      // Festa em outro lugar (151): mostra o lugar da festa; o mapa usa o endereço dele.
      const dado = (bruto && bruto.onde_nome
        ? { ...bruto, locais: { ...(bruto.locais || {}), nome: bruto.onde_nome, endereco: bruto.onde_endereco || null, bairro: bruto.onde_bairro || null, bairro_exibicao: null, lat: null, lng: null } }
        : bruto) as Evento | null;
      setEv(dado);
      if (dado) registrarVisualizacaoFesta(dado.local_id, dado.id);
      const listaAtiva = dado?.listas_vip?.find((l) => l.ativa);
      if (user?.id && listaAtiva) {
        const { data: minha } = await supabase
          .from('listas_vip_solicitacoes')
          .select('id, status')
          .eq('lista_vip_id', listaAtiva.id)
          .eq('user_id', user.id)
          .maybeSingle();
        setStatus((minha as any)?.status || null);
        setSolicitacaoId((minha as any)?.id || null);
      } else {
        setStatus(null);
        setSolicitacaoId(null);
      }
    } finally {
      setCarregando(false);
    }
  }, [id, user?.id]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const pedeFoto = !!ev?.exigir_foto;
  useEffect(() => {
    if (!pedeFoto || !user?.id) { setTemFotoConferencia(null); return; }
    let vivo = true;
    (async () => {
      const { data, error } = await supabase.from('profiles').select('foto_conferencia_path').eq('id', user.id).maybeSingle();
      if (vivo) setTemFotoConferencia(error ? null : !!(data as { foto_conferencia_path: string | null } | null)?.foto_conferencia_path);
    })();
    return () => { vivo = false; };
  }, [pedeFoto, user?.id]);

  const enviarFotoConferencia = async () => {
    if (!user) return exigirLogin();
    const escolher = async (origem: 'camera' | 'galeria') => {
      try {
        const perm = origem === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) return Alert.alert('Permissão', origem === 'camera' ? 'Libere a câmera nos Ajustes do celular para tirar a foto.' : 'Libere o acesso às fotos nos Ajustes do celular.');
        const opcoes: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.6, cameraType: ImagePicker.CameraType.front };
        const res = origem === 'camera' ? await ImagePicker.launchCameraAsync(opcoes) : await ImagePicker.launchImageLibraryAsync(opcoes);
        if (res.canceled || !res.assets?.[0]) return;
        setEnviandoFoto(true);
        const buf = await (await fetch(res.assets[0].uri)).arrayBuffer();
        if (buf.byteLength > 5 * 1024 * 1024) throw new Error('A foto passou de 5 MB. Tente de novo.');
        const caminho = `${user.id}/foto.jpg`;
        const up = await supabase.storage.from('fotos-conferencia').upload(caminho, buf, { contentType: 'image/jpeg', upsert: true });
        if (up.error) throw new Error('Não deu para enviar a foto agora. Tente de novo em instantes.');
        const { error } = await supabase.from('profiles').update({ foto_conferencia_path: caminho }).eq('id', user.id);
        if (error) throw new Error('A foto subiu, mas não foi salva no seu perfil. Tente de novo.');
        setTemFotoConferencia(true);
        Alert.alert('Foto enviada', 'Pronto! Agora você já pode colocar seu nome na lista.');
      } catch (e: any) {
        Alert.alert('Foto de conferência', e?.message || 'Não foi possível enviar a foto.');
      } finally {
        setEnviandoFoto(false);
      }
    };
    Alert.alert('Foto para a portaria', 'Uma foto do seu rosto, de frente e sem óculos escuros. Ela é privada: só a portaria desta festa vê, para conferir na entrada.', [
      { text: 'Tirar foto agora', onPress: () => void escolher('camera') },
      { text: 'Escolher da galeria', onPress: () => void escolher('galeria') },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };

  // Com o QR na tela, o app percebe sozinho quando a casa confirma a entrada (ou aprova o pedido):
  // consulta só o status a cada 10 s, sem recarregar a página toda.
  const listaIdAtiva = lista?.id;
  useEffect(() => {
    if (!listaIdAtiva || !user?.id || (status !== 'solicitada' && status !== 'aprovada')) return;
    const t = setInterval(async () => {
      const { data } = await supabase
        .from('listas_vip_solicitacoes')
        .select('status')
        .eq('lista_vip_id', listaIdAtiva)
        .eq('user_id', user.id)
        .maybeSingle();
      const novo = (data as any)?.status || null;
      if (novo && novo !== status) setStatus(novo);
    }, 10000);
    return () => clearInterval(t);
  }, [listaIdAtiva, user?.id, status]);

  // ---------- dez/2026 (B6): "Como entrar" (uma escolha), ingresso pelo app, ação de marca e botão fixo ----------
  const [ingApp, setIngApp] = useState<IngressosDaFesta | null>(null);
  useEffect(() => {
    if (!id) return;
    let vivo = true;
    ingressosDaFesta(String(id)).then((r) => { if (vivo) setIngApp(r); }).catch(() => {});
    return () => { vivo = false; };
  }, [id]);
  const [escolha, setEscolha] = useState<FormaEntrada | null>(null);
  const marcas = useMarcasAtivas();
  const rolagem = useRef<ScrollViewInstance>(null);
  const [yIngressos, setYIngressos] = useState(0);

  const exigirLogin = () => {
    Alert.alert('Entre na sua conta', 'Crie sua conta ou entre no app para colocar seu nome na lista VIP.', [
      { text: 'Agora não', style: 'cancel' },
      { text: 'Entrar / Criar conta', onPress: () => router.push('/(tabs)/profile') },
    ]);
  };

  const enviarNome = async () => {
    if (!lista) return;
    if (!session || !user) return exigirLogin();
    setEnviando(true);
    try {
      const { data: novo, error } = await supabase.from('listas_vip_solicitacoes').insert({ lista_vip_id: lista.id, acompanhantes }).select('status').maybeSingle();
      if (error && (error.hint === 'FOTO_CONFERENCIA' || /foto para confer/i.test(error.message || ''))) {
        setTemFotoConferencia(false);
        return Alert.alert('Falta a sua foto', 'Esta lista pede uma foto para conferência na portaria. Envie a sua foto e tente de novo.', [
          { text: 'Agora não', style: 'cancel' },
          { text: 'Enviar foto', onPress: () => void enviarFotoConferencia() },
        ]);
      }
      if (error && (error.hint === 'LISTA_CHEIA' || /cheia/i.test(error.message || ''))) {
        return Alert.alert('Lista cheia', 'As vagas da lista VIP acabaram.');
      }
      if (error && error.code !== '23505') throw error;
      await carregar();
      // Rodada 148 — o nome entra direto e o QR já fica pronto (também em Conta › Meus próximos programas).
      if ((novo as { status?: string } | null)?.status === 'solicitada') {
        Alert.alert('Nome enviado!', `Esta lista confere cada nome antes. Quando a casa aprovar, o QR code aparece aqui e em Conta › Meus próximos programas.`);
      } else {
        Alert.alert('Você está na lista!', `Seu QR code para ${ev?.titulo} já está pronto aqui e em Conta › Meus próximos programas. É só mostrar na porta.`);
      }
    } catch (err: any) {
      Alert.alert('Erro', err?.message || 'Não foi possível enviar seu nome. Tente novamente.');
    } finally {
      setEnviando(false);
    }
  };

  const cancelarNome = async () => {
    if (!lista || !user) return;
    setEnviando(true);
    try {
      const { error } = await supabase.from('listas_vip_solicitacoes').delete().eq('lista_vip_id', lista.id).eq('user_id', user.id);
      if (error) throw error;
      await carregar();
    } catch (err: any) {
      Alert.alert('Erro', err?.message || 'Não foi possível concluir. Tente novamente.');
    } finally {
      setEnviando(false);
    }
  };

  const comoChegar = () => {
    const l = ev?.locais;
    if (!l) return;
    const destino = l.lat != null && l.lng != null ? `${l.lat},${l.lng}` : encodeURIComponent([l.endereco || l.nome, l.cidade].filter(Boolean).join(', '));
    const url = Platform.OS === 'ios' ? `http://maps.apple.com/?daddr=${destino}` : `https://www.google.com/maps/dir/?api=1&destination=${destino}`;
    registrarCliqueRota(ev?.local_id, ev?.id);
    Linking.openURL(url);
  };

  const compartilhar = () => {
    if (!ev) return;
    Share.share({ message: `${tituloBonito(ev.titulo)} — ${dataPorExtenso(ev.data_inicio)}, ${hora(ev.data_inicio)}${ev.locais ? ` no ${ev.locais.nome}` : ''}.\n${linkDaFesta(ev.id)}` }).catch(() => {}); // 17/12: com o link, o WhatsApp mostra o flyer
  };

  if (carregando) {
    return (
      <View style={[styles.container, styles.centro]}>
        <ActivityIndicator color={C.pink} />
      </View>
    );
  }

  if (!ev) {
    return (
      <View style={[styles.container, styles.centro, { paddingTop: insets.top }]}>
        <Feather name="calendar" size={28} color={C.dim} />
        <Text style={[styles.dim, { marginTop: 10 }]}>Evento não encontrado ou já encerrado.</Text>
        <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 14 }}>
          <Text style={styles.link}>Voltar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const descricao = limparDescricao(ev.descricao);
  const grupos = tagsAgrupadas(ev);
  const vagas = lista?.vagas_limite != null ? Math.max(0, lista.vagas_limite - lista.vagas_ocupadas) : null;
  const st = status ? STATUS_LABEL[status] : null;
  const cores = coresDaFesta(ev.cor1, ev.cor2);
  const destaquesFesta = (ev.destaques || []).map((d) => d.trim()).filter(Boolean).slice(0, 6);
  const temVisual = !!(cores || ev.textura || ev.chamada?.trim() || destaquesFesta.length);
  const linkIngresso = ev.link_ingresso && /^https?:\/\//i.test(ev.link_ingresso) ? ev.link_ingresso : null;
  const faltaFoto = pedeFoto && temFotoConferencia === false;
  const comprarIngresso = () => {
    if (!linkIngresso) return;
    registrarCliqueIngresso(ev.local_id, ev.id);
    Linking.openURL(linkIngresso).catch(() => Alert.alert('Ingresso', 'Não foi possível abrir o link agora.'));
  };
  const acabou = new Date(ev.data_fim || new Date(ev.data_inicio).getTime() + 8 * 3600e3).getTime() <= Date.now();

  // Pílula do topo: "HOJE · 23h às 5h" (ou "SÁB 06/12 · 23h")
  const hH = (iso: string) => { const d = new Date(iso); return `${d.getHours()}h${d.getMinutes() ? String(d.getMinutes()).padStart(2, '0') : ''}`; };
  const quando = (() => {
    const d = new Date(ev.data_inicio);
    const rotulo = dataPorExtenso(ev.data_inicio);
    const dia = rotulo === 'Hoje' || rotulo === 'Amanhã' ? rotulo.toUpperCase() : `${['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'][d.getDay()]} ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
    // 02/12/2026: temporada (fim mais de 24h depois) mostra só o horário de início; antes saía "20h30 às 19h30".
    const curta = !!ev.data_fim && new Date(ev.data_fim).getTime() - d.getTime() > 0 && new Date(ev.data_fim).getTime() - d.getTime() <= 24 * 3600000;
    return `${dia} · ${hH(ev.data_inicio)}${curta ? ` às ${hH(ev.data_fim as string)}` : ''}`;
  })();

  // Formas de entrar que existem nesta festa (uma escolha só).
  const precoApp = (() => {
    if (!ingApp?.ativos || !ingApp.lotes.length) return null;
    const pagos = ingApp.lotes.some((l) => l.preco_centavos > 0);
    if (pagos && !ingApp.casa_conectada) return null; // mesma regra do ComprarIngressos
    const abertos = ingApp.lotes.filter((l) => l.disponivel && !l.em_breve && !l.encerrado && !l.bloqueado_virada);
    const l = (abertos.length ? abertos : ingApp.lotes).slice().sort((a, b) => a.preco_centavos - b.preco_centavos)[0];
    return { lote: l.nome, preco: l.preco_centavos === 0 ? 'Grátis' : `${abertos.length > 1 ? 'a partir de ' : ''}${reais(l.preco_centavos)}`, aberto: abertos.length > 0 };
  })();
  const entrada = ev.entrada_centavos;
  const opcoes: { k: FormaEntrada; t: string; s: string; preco: string; verde?: boolean }[] = acabou ? [] : [
    ...(lista ? [{ k: 'lista' as const, t: lista.titulo && lista.titulo !== 'Lista VIP' ? `Lista VIP · ${lista.titulo}` : 'Lista VIP', s: `${vagas != null ? (vagas > 0 ? `${vagas} vagas · ` : 'Lista lotada · ') : ''}a casa confere os nomes`, preco: entrada === 0 ? 'Grátis' : '', verde: true }] : []),
    ...(precoApp ? [{ k: 'app' as const, t: 'Ingresso pelo app', s: `${precoApp.lote} · QR na porta, sem fila`, preco: precoApp.preco }] : []),
    ...(linkIngresso ? [{ k: 'externo' as const, t: 'Ingresso externo', s: 'No site da festa', preco: '' }] : []),
  ];
  if (!acabou && (entrada != null || opcoes.length === 0)) {
    opcoes.push({ k: 'porta', t: 'Na porta', s: entrada === 0 ? 'Entrada grátis' : 'Pague na entrada', preco: entrada == null ? '' : entrada === 0 ? 'Grátis' : reais(entrada), verde: entrada === 0 });
  }
  const escolhida: FormaEntrada | null = escolha && opcoes.some((o) => o.k === escolha) ? escolha : status && lista ? 'lista' : opcoes[0]?.k ?? null;

  // Botão fixo do rodapé: muda com a escolha.
  const rodape = (() => {
    if (acabou) return null;
    if (escolhida === 'lista') {
      if (!status) return faltaFoto
        ? { titulo: 'Enviar minha foto', icone: 'camera' as const, acao: () => void enviarFotoConferencia(), ocupado: enviandoFoto }
        : { titulo: 'Entrar na Lista VIP', icone: 'user-plus' as const, acao: () => void enviarNome(), ocupado: enviando };
      return { titulo: 'Como chegar', icone: 'navigation' as const, acao: comoChegar, ocupado: false };
    }
    if (escolhida === 'app') return { titulo: 'Comprar ingresso', icone: 'credit-card' as const, acao: () => rolagem.current?.scrollTo({ y: Math.max(0, ALTURA_FLYER - 16 + yIngressos - 80), animated: true }), ocupado: false };
    if (escolhida === 'externo') return { titulo: 'Comprar ingresso', icone: 'external-link' as const, acao: comprarIngresso, ocupado: false };
    return ev.locais ? { titulo: 'Como chegar', icone: 'navigation' as const, acao: comoChegar, ocupado: false } : null;
  })();

  // Ação de marca no ar nesta festa (ou na casa dela): "Prove grátis nesta festa".
  const acao = marcaDoItem(marcas, 'festa', ev.id) || marcas.find((m) => !!ev.local_id && (m.local_ids || []).includes(ev.local_id)) || null;

  return (
    <View style={styles.container}>
      <ScrollView ref={rolagem} contentContainerStyle={{ paddingBottom: (rodape ? ALTURA_BOTAO_FIXO : 0) + insets.bottom + 32 }}>
        {/* Flyer */}
        <View style={styles.flierBox}>
          {ev.foto_capa_url ? (
            <>
              <Image source={{ uri: ev.foto_capa_url }} style={StyleSheet.absoluteFill} resizeMode="cover" blurRadius={30} />
              <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(15,10,26,0.55)' }]} />
              {/* Etapa 3 — cores e textura da festa por trás do flyer */}
              <FundoFesta id={`topo-${ev.id}`} cores={cores} textura={ev.textura} opacidade={0.55} />
              <TouchableOpacity style={styles.flier} onPress={() => setFlyerZoom(true)} activeOpacity={0.95} accessibilityRole="imagebutton" accessibilityLabel={`Flyer da festa ${ev.titulo}. Toque para ampliar`}>
                <Image source={{ uri: ev.foto_capa_url }} style={StyleSheet.absoluteFill} resizeMode="contain" />
              </TouchableOpacity>
              <ZoomImagem uri={flyerZoom ? ev.foto_capa_url : null} aoFechar={() => setFlyerZoom(false)} />
            </>
          ) : (
            <View style={[StyleSheet.absoluteFill, styles.centro, { backgroundColor: '#3B1C6B' }]}>
              <FundoFesta id={`topo-${ev.id}`} cores={cores} textura={ev.textura} />
              <Feather name="music" size={42} color="#FFFFFF" />
            </View>
          )}
          <View style={[styles.topoBotoes, { top: insets.top + 8 }]}>
            <TouchableOpacity onPress={() => router.back()} style={styles.botaoRedondo} hitSlop={4} accessibilityRole="button" accessibilityLabel="Voltar">
              <Feather name="chevron-left" size={22} color="#FFF" />
            </TouchableOpacity>
            {/* 03/12/2026 (Apple 1.2) — compartilhar e, ao lado, ⋯ com "Denunciar evento". */}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                onPress={() => den.abrir({ tipo: 'evento', id: ev.id, titulo: 'Denunciar evento' })}
                style={styles.botaoRedondo}
                hitSlop={4}
                accessibilityRole="button"
                accessibilityLabel="Denunciar evento"
              >
                <Feather name="flag" size={16} color="#FFF" />
              </TouchableOpacity>
              <TouchableOpacity onPress={compartilhar} style={styles.botaoRedondo} hitSlop={4} accessibilityRole="button" accessibilityLabel="Compartilhar">
                <Feather name="share-2" size={18} color="#FFF" />
              </TouchableOpacity>
            </View>
          </View>
          {den.folha}
        </View>

        <View style={styles.corpo}>
          {/* Rodada 139 — etiqueta "Patrocinado" oculta (pedido da Andrea): continua sem aparecer. */}
          <View style={styles.pilula}><Text style={styles.pilulaTxt}>{quando}</Text></View>
          <Text style={styles.titulo} accessibilityRole="header">{tituloBonito(ev.titulo)}</Text>
          <SeloMarca tipo="festa" id={ev.id} />

          {/* Casa (toque abre a casa) e Como chegar */}
          {ev.locais && (
            <View style={styles.casaLinha}>
              <TouchableOpacity
                style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}
                disabled={!ev.local_id}
                onPress={() => ev.local_id && router.push(`/business/${ev.local_id}` as any)}
                accessibilityRole={ev.local_id ? 'button' : undefined}
                accessibilityLabel={`${ev.locais.nome}${ev.local_id ? '. Abrir a casa' : ''}`}
              >
                <View style={styles.casaIni}><Feather name="map-pin" size={15} color="#FF4FA3" /></View>
                <Text style={styles.casaTxt} numberOfLines={1}>
                  {/* 02/12/2026: sem repetir o nome quando a casa tem o mesmo nome da festa */}
                  {[ev.locais.nome.trim().toLowerCase() === ev.titulo.trim().toLowerCase() ? null : ev.locais.nome, ev.locais.bairro_exibicao || ev.locais.bairro || ev.locais.cidade].filter(Boolean).join(' · ')}
                </Text>
                {!!ev.local_id && <Feather name="chevron-right" size={16} color="#8E86A3" />}
              </TouchableOpacity>
              <TouchableOpacity onPress={comoChegar} style={styles.chegar} accessibilityRole="button" accessibilityLabel="Como chegar">
                <Feather name="navigation" size={16} color="#FFF" />
              </TouchableOpacity>
            </View>
          )}

          {/* Comunidade — "Eu vou" (migração 113). Some quando a festa acaba. */}
          {!acabou && <View style={{ marginTop: 12 }}><EuVouCompleto alvo={{ evento: ev.id }} /></View>}

          {/* Como entrar — uma escolha entre as formas que existem */}
          {opcoes.length > 0 && (
            <>
              <View style={styles.secaoCab}>
                <Text style={styles.secao}>Como entrar</Text>
                {opcoes.length > 1 && <Text style={styles.dim}>escolha uma</Text>}
              </View>
              <View style={{ gap: 8 }} accessibilityRole="radiogroup">
                {opcoes.map((o) => {
                  const on = escolhida === o.k;
                  return (
                    <TouchableOpacity
                      key={o.k}
                      style={[styles.opcao, on && styles.opcaoOn]}
                      onPress={() => setEscolha(o.k)}
                      activeOpacity={0.85}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={`${o.t}. ${o.s}${o.preco ? `. ${o.preco}` : ''}`}
                    >
                      <View style={[styles.radio, on && { borderColor: C.pink }]}>{on && <View style={styles.radioPonto} />}</View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.opcaoTit}>{o.t}</Text>
                        <Text style={styles.opcaoSub}>{o.s}</Text>
                      </View>
                      {!!o.preco && <Text style={[styles.opcaoPreco, o.verde && o.preco === 'Grátis' && { color: C.green }]}>{o.preco}</Text>}
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Lista VIP escolhida: status, QR, foto de conferência e acompanhantes (mesmo fluxo de antes) */}
              {escolhida === 'lista' && lista && (
                <View style={styles.vipCard}>
                  {st ? (
                    <View style={{ gap: 10 }}>
                      <View style={styles.statusLinha}>
                        <Feather name={st.icone as any} size={16} color={st.cor} />
                        <Text style={[styles.statusTxt, { color: st.cor }]}>{st.texto}</Text>
                      </View>
                      {status === 'aprovada' && !!solicitacaoId && (
                        <View style={styles.qrCaixa}>
                          <View style={styles.qrFundo}>
                            <QRCode value={`dicasvip:${solicitacaoId}`} size={176} backgroundColor="#FFFFFF" color="#000000" />
                          </View>
                          <Text style={styles.qrCodigo}>{solicitacaoId.replace(/-/g, '').slice(0, 6).toUpperCase()}</Text>
                          <Text style={styles.qrDica}>Mostre este QR (ou o código) na portaria, junto com um documento com foto.</Text>
                        </View>
                      )}
                      {status === 'check_in' && ev.local_id && (
                        <TouchableOpacity style={styles.btnPrincipal} onPress={() => router.push(`/business/${ev.local_id}` as any)} accessibilityRole="button">
                          <Text style={styles.btnPrincipalTxt}>Avaliar {ev.locais?.nome || 'o local'}</Text>
                        </TouchableOpacity>
                      )}
                      {(status === 'solicitada' || status === 'aprovada') && (
                        <TouchableOpacity style={styles.btnSecundario} onPress={cancelarNome} disabled={enviando} accessibilityRole="button">
                          <Text style={styles.btnSecundarioTxt}>{enviando ? 'Cancelando...' : 'Cancelar meu nome'}</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  ) : faltaFoto ? (
                    <View style={{ gap: 6 }}>
                      <View style={styles.statusLinha}>
                        <Feather name="camera" size={16} color={C.gold} />
                        <Text style={[styles.statusTxt, { color: C.gold }]}>Esta lista pede uma foto sua para conferência na portaria.</Text>
                      </View>
                      <Text style={[styles.dim, { fontSize: 12 }]}>A foto é privada: não aparece no app, só a portaria desta festa vê, perto do horário.</Text>
                    </View>
                  ) : (
                    <View style={{ gap: 8 }}>
                      <View style={styles.acompRow}>
                        <Text style={styles.infoTitulo}>Acompanhantes</Text>
                        <View style={styles.stepper}>
                          <TouchableOpacity onPress={() => setAcompanhantes((n) => Math.max(0, n - 1))} style={styles.stepBtn} accessibilityRole="button" accessibilityLabel="Menos acompanhantes">
                            <Feather name="minus" size={16} color="#FFF" />
                          </TouchableOpacity>
                          <Text style={styles.stepValor} accessibilityLabel={`${acompanhantes} acompanhantes`}>{acompanhantes}</Text>
                          <TouchableOpacity onPress={() => setAcompanhantes((n) => Math.min(5, n + 1))} style={styles.stepBtn} accessibilityRole="button" accessibilityLabel="Mais acompanhantes">
                            <Feather name="plus" size={16} color="#FFF" />
                          </TouchableOpacity>
                        </View>
                      </View>
                      <Text style={[styles.dim, { fontSize: 12 }]}>Usamos o nome do seu perfil. Leve um documento com foto na portaria.</Text>
                    </View>
                  )}
                </View>
              )}

              {/* Ingresso pelo app (Mercado Pago, migração 131): o fluxo de compra fica aqui; o botão fixo traz até ele. */}
              {escolhida === 'app' && (
                <View onLayout={(e) => setYIngressos(e.nativeEvent.layout.y)} style={{ marginTop: 10 }}>
                  <ComprarIngressos eventoId={ev.id} />
                </View>
              )}
            </>
          )}

          {/* Prove grátis nesta festa (ação de marca) */}
          {!!acao && (
            <TouchableOpacity style={styles.prove} onPress={() => router.push(`/marca/${acao.id}` as any)} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={`Prove grátis nesta festa, ${acao.marca}. Ver`}>
              <View style={styles.proveLogo}>
                {acao.logo_url ? <Image source={{ uri: acao.logo_url }} style={{ width: 30, height: 30 }} resizeMode="contain" /> : <Feather name="gift" size={18} color="#1C1530" />}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.opcaoTit}>Prove grátis nesta festa</Text>
                <Text style={styles.opcaoSub} numberOfLines={1}>{[acao.marca, textoRestam(acao)?.toLowerCase()].filter(Boolean).join(' · ')}</Text>
              </View>
              <Text style={styles.link}>Ver</Text>
            </TouchableOpacity>
          )}

          {/* Cheguei bem */}
          {!acabou && (
            <TouchableOpacity style={styles.chegueiBem} onPress={() => router.push('/seguranca' as any)} activeOpacity={0.85} accessibilityRole="button">
              <Feather name="shield" size={20} color={C.green} />
              <Text style={styles.chegueiBemTxt}>Vai voltar tarde? Ative o <Text style={{ color: C.green, fontWeight: '800' }}>Cheguei bem</Text> na saída.</Text>
            </TouchableOpacity>
          )}

          {/* Sobre e etiquetas */}
          {(temVisual || !!descricao) && <Text style={[styles.secao, { marginTop: 24 }]}>Sobre</Text>}
          {/* Etapa 3 — chamada e destaques da festa (com as cores e a textura escolhidas) */}
          {temVisual && (
            <View style={[styles.visual, !cores && { backgroundColor: C.card }]}>
              <FundoFesta id={`faixa-${ev.id}`} cores={cores} textura={ev.textura} />
              {!!ev.chamada?.trim() && <Text style={styles.chamada}>{ev.chamada.trim()}</Text>}
              {destaquesFesta.length > 0 && (
                <View style={styles.destaquesLinha}>
                  {destaquesFesta.map((d) => (
                    <View key={d} style={styles.destaqueChip}><Text style={styles.destaqueChipTxt}>{d}</Text></View>
                  ))}
                </View>
              )}
            </View>
          )}
          {!!descricao && <Text style={styles.descricao}>{descricao}</Text>}
          {grupos.map((g) => (
            <View key={g.titulo} style={{ marginTop: 14 }}>
              <Text style={styles.secaoPeq}>{g.titulo}</Text>
              <View style={styles.chips}>
                {g.tags.map((t) => (
                  <View key={t} style={styles.chip}><Text style={styles.chipTxt}>{rotuloTag(t)}</Text></View>
                ))}
              </View>
            </View>
          ))}

          <TouchableOpacity onPress={() => router.push('/(tabs)/events')} style={styles.verAgenda} accessibilityRole="link">
            <Text style={styles.link}>Ver a agenda completa</Text>
            <Feather name="arrow-right" size={16} color={C.pink} />
          </TouchableOpacity>
        </View>
      </ScrollView>

      {rodape && (
        <BotaoFixoRodape titulo={rodape.titulo} icone={rodape.icone} onPress={rodape.acao} carregando={rodape.ocupado} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  centro: { alignItems: 'center', justifyContent: 'center' },
  flierBox: { height: ALTURA_FLYER, backgroundColor: '#1C1530', overflow: 'hidden' },
  flier: { position: 'absolute', top: 54, bottom: 24, left: 56, right: 56 },
  topoBotoes: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' },
  botaoRedondo: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  corpo: { paddingHorizontal: 16, marginTop: -16 },
  pilula: { alignSelf: 'flex-start', height: 26, paddingHorizontal: 11, borderRadius: 999, backgroundColor: C.pink, justifyContent: 'center' },
  pilulaTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '800', letterSpacing: 0.3 },
  titulo: { color: C.text, fontSize: 24, lineHeight: 29, fontWeight: '800', marginTop: 10, marginBottom: 4 },
  casaLinha: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  casaIni: { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(225,48,108,0.14)', alignItems: 'center', justifyContent: 'center' },
  casaIniTxt: { color: '#1C1530', fontSize: 9, fontWeight: '800' },
  casaTxt: { color: '#DCD5E8', fontSize: 14, fontWeight: '600', flexShrink: 1 },
  chegar: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  secaoCab: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22, marginBottom: 10 },
  secao: { ...TITULO_SECAO, color: '#FFFFFF', marginBottom: 2 }, // 02/12/2026: título discreto, igual ao resto do app
  opcao: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, borderWidth: 1.5, borderColor: 'transparent', backgroundColor: '#1C1530', minHeight: 60 },
  opcaoOn: { borderColor: C.pink },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#4A3F63', alignItems: 'center', justifyContent: 'center' },
  radioPonto: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.pink },
  opcaoTit: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  opcaoSub: { color: C.dim, fontSize: 13, marginTop: 2 },
  opcaoPreco: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  prove: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16, padding: 14, borderRadius: 18, backgroundColor: '#1C1530', minHeight: 60 },
  proveLogo: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  chegueiBem: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10, padding: 14, borderRadius: 16, backgroundColor: 'rgba(52,211,153,0.10)', minHeight: 52 },
  chegueiBemTxt: { flex: 1, color: '#BFE9D6', fontSize: 14, lineHeight: 19 },
  infoTitulo: { color: C.text, fontSize: 14, fontWeight: '800' },
  dim: { color: C.dim, fontSize: 13, lineHeight: 18 },
  link: { color: C.pink, fontSize: 14, fontWeight: '800' },
  vipCard: { backgroundColor: '#1C1530', borderRadius: 18, padding: 16, marginTop: 10 },
  statusLinha: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  statusTxt: { fontSize: 13, fontWeight: '700', flex: 1, lineHeight: 18 },
  acompRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#2E2545', alignItems: 'center', justifyContent: 'center' },
  stepValor: { color: C.text, fontSize: 16, fontWeight: '800', minWidth: 16, textAlign: 'center' },
  btnPrincipal: { flexDirection: 'row', gap: 8, height: 48, borderRadius: BOTAO.raio, backgroundColor: BOTAO.fundo, borderWidth: 1, borderColor: BOTAO.borda, alignItems: 'center', justifyContent: 'center' },
  qrCaixa: { alignItems: 'center', gap: 8, paddingVertical: 4 },
  qrFundo: { backgroundColor: '#FFFFFF', padding: 12, borderRadius: 16 },
  qrCodigo: { color: C.text, fontSize: 26, fontWeight: '900', letterSpacing: 6 },
  qrDica: { color: C.dim, fontSize: 12, textAlign: 'center', lineHeight: 17, paddingHorizontal: 12 },
  btnPrincipalTxt: { color: '#FFF', fontSize: 15, fontWeight: '600' },
  btnSecundario: { height: 44, borderRadius: BOTAO.raio, borderWidth: 1.5, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  btnSecundarioTxt: { color: C.dim, fontSize: 14, fontWeight: '600' },
  secaoPeq: { color: C.dim, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 },
  descricao: { color: '#DCD5E8', fontSize: 15, lineHeight: 22 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { backgroundColor: C.card, borderRadius: 14, paddingHorizontal: 12, height: 28, justifyContent: 'center' },
  chipTxt: { color: '#FFFFFF', fontSize: 13 },
  visual: { borderRadius: 16, overflow: 'hidden', padding: 16, gap: 10, marginBottom: 12 },
  chamada: { color: '#FFFFFF', fontSize: 17, fontWeight: '900', lineHeight: 23 },
  destaquesLinha: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  destaqueChip: { backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 },
  destaqueChipTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  verAgenda: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 28, minHeight: 44 },
});
