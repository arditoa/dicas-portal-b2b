// Modo equipe · Aprovar (C3, dez/2026): casas, festas e ações de marca esperando a equipe.
// Regra da Andrea (08/12): casa com Instagram e nada ofensivo no nome ou na descrição já pode ser aprovada.
// Foto, mapa e categoria aparecem como aviso, sem travar. Festa: flyer e nada ofensivo.
// "Revisar as N prontas" abre uma por tela; Aprovar mostra "Aprovada · Desfazer" por 5 s e só então chama o portal.
// Ajuste manda uma resposta pronta pelo WhatsApp da casa (ou compartilhar, sem telefone).
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Modal, ScrollView, Share, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import TelaAdm, { CA, sa } from '../../../components/adm/TelaAdm';
import { chamarPortalAdmin } from '../../../lib/admin';
import { CATEGORIA_REAL_LABEL } from '../../../lib/categorias';
import { supabase } from '../../../lib/supabase';
import { URL_PORTAL } from '../../../lib/parceiroMenu';
import { Login, mandarLogin } from '../../../lib/adm/login';

type Casa = {
  id: string; nome: string; categoria: string | null; cidade: string | null; bairro: string | null; descricao: string | null;
  foto_capa_url: string | null; logo_url: string | null; instagram: string | null; lat: number | null; lng: number | null;
  contato_telefone: string | null; contato_nome: string | null; created_at: string;
};
type Festa = {
  id: string; titulo: string; descricao: string | null; data_inicio: string; foto_capa_url: string | null; contato_whatsapp: string | null;
  contato_nome: string | null; onde_nome: string | null; locais: { nome: string; instagram: string | null; contato_telefone: string | null } | null;
};
type Acao = { id: string; marca: string; nome: string; brinde: string | null; inicio: string; fim: string; mostrar_no_app: boolean; locais: { nome: string } | null };
type Aba = 'casas' | 'festas' | 'marcas';
type Item = {
  tipo: 'casa' | 'festa'; id: string; nome: string; linha: string; foto: string | null; telefone: string | null; contato: string | null;
  checks: { rotulo: string; ok: boolean; trava: boolean }[]; faltas: string[]; ofensivo: boolean; pronta: boolean;
};
type Acesso = Login;

const VERDE = '#34D399';
const LARANJA = '#F59E0B';
const VERMELHO = '#F87171';
const dia = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace('.', '');
const br = (d: string) => d.split('-').reverse().slice(0, 2).join('/');

// Palavras que pedem um olhar antes de aprovar (ódio e palavrão pesado). Não inclui termos que a comunidade usa
// com orgulho (bicha, sapatão, viado, travesti, fiofó...). O selo só pede conferência: quem decide é a equipe.
const TERMOS_OFENSIVOS = ['nazi', 'hitler', 'heil', 'kkk', 'supremacia', 'macaco', 'crioulo', 'retardado', 'aleijado', 'traveco', 'caralho', 'porra', 'buceta', 'foder', 'fuder', 'merda', 'arrombad', 'piranha', 'vagabund', 'golpe', 'pix gratis'];
const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const temOfensa = (...textos: (string | null | undefined)[]) => {
  const t = semAcento(textos.filter(Boolean).join(' '));
  return TERMOS_OFENSIVOS.some((p) => t.includes(p));
};
const temInsta = (i: string | null | undefined) => !!(i && i.replace(/[@\s]/g, '').length >= 2);
const soDigitos = (t: string | null | undefined) => (t || '').replace(/\D/g, '');
const foneWhats = (t: string | null | undefined) => {
  const d = soDigitos(t);
  if (d.length === 10 || d.length === 11) return `55${d}`;
  return d.length >= 12 ? d : null;
};

// Respostas prontas para o "Ajuste". {nome} vira o nome da casa ou da festa.
const RESPOSTAS: { id: string; titulo: string; texto: string; para: ('casa' | 'festa')[] }[] = [
  { id: 'instagram', titulo: 'Falta Instagram', para: ['casa'], texto: 'Oi! Recebemos o cadastro da {nome} no Dicas LGBT+ 🌈 Para aprovar, precisamos do @ do Instagram da casa. Pode mandar por aqui?' },
  { id: 'foto', titulo: 'Falta foto', para: ['casa'], texto: 'Oi! Recebemos o cadastro da {nome} no Dicas LGBT+ 🌈 Para a casa aparecer bonita no app, manda uma foto do ambiente ou da fachada, sem texto por cima?' },
  { id: 'mapa', titulo: 'Falta endereço no mapa', para: ['casa'], texto: 'Oi! Recebemos o cadastro da {nome} no Dicas LGBT+ 🌈 Falta o endereço completo para a casa aparecer no mapa. Pode mandar rua, número e bairro?' },
  { id: 'nome', titulo: 'Rever nome ou descrição', para: ['casa', 'festa'], texto: 'Oi! Recebemos o cadastro de {nome} no Dicas LGBT+ 🌈 Precisamos ajustar o nome ou a descrição antes de publicar, para seguir as regras do app. Podemos conversar?' },
  { id: 'flyer', titulo: 'Falta flyer', para: ['festa'], texto: 'Oi! Recebemos a festa {nome} no Dicas LGBT+ 🌈 Para aprovar, falta o flyer. Pode mandar em pé (formato de story ou 4:5)?' },
  { id: 'livre', titulo: 'Mensagem livre', para: ['casa', 'festa'], texto: 'Oi! Sobre {nome} no Dicas LGBT+ 🌈 ' },
];

function casaParaItem(c: Casa): Item {
  const foto = c.foto_capa_url || c.logo_url;
  const ofensivo = temOfensa(c.nome, c.descricao);
  const checks = [
    { rotulo: 'Instagram', ok: temInsta(c.instagram), trava: true },
    { rotulo: 'WhatsApp', ok: !!foneWhats(c.contato_telefone), trava: true }, // o login da casa é por este número
    { rotulo: 'Nome ok', ok: !ofensivo, trava: true },
    { rotulo: 'Foto', ok: !!foto, trava: false },
    { rotulo: 'Mapa', ok: c.lat != null && c.lng != null, trava: false },
    { rotulo: 'Categoria', ok: !!c.categoria, trava: false },
  ];
  return {
    tipo: 'casa', id: c.id, nome: c.nome,
    linha: [CATEGORIA_REAL_LABEL[c.categoria || ''] || c.categoria, [c.bairro, c.cidade].filter(Boolean).join(', ')].filter(Boolean).join(' · '),
    foto, telefone: foneWhats(c.contato_telefone), contato: c.contato_nome,
    checks, faltas: checks.filter((x) => !x.ok).map((x) => x.rotulo), ofensivo,
    pronta: checks.filter((x) => x.trava).every((x) => x.ok),
  };
}
function festaParaItem(f: Festa): Item {
  const ofensivo = temOfensa(f.titulo, f.descricao);
  const checks = [
    { rotulo: 'Flyer', ok: !!f.foto_capa_url, trava: true },
    { rotulo: 'Nome ok', ok: !ofensivo, trava: true },
    { rotulo: 'Instagram', ok: temInsta(f.locais?.instagram), trava: false },
  ];
  return {
    tipo: 'festa', id: f.id, nome: f.titulo,
    linha: [dia(f.data_inicio), f.locais?.nome || f.onde_nome].filter(Boolean).join(' · '),
    foto: f.foto_capa_url, telefone: foneWhats(f.contato_whatsapp || f.locais?.contato_telefone), contato: f.contato_nome,
    checks, faltas: checks.filter((x) => !x.ok).map((x) => x.rotulo), ofensivo,
    pronta: checks.filter((x) => x.trava).every((x) => x.ok),
  };
}

export default function AprovarAdm() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [casas, setCasas] = useState<Casa[] | null>(null);
  const [festas, setFestas] = useState<Festa[]>([]);
  const [acoes, setAcoes] = useState<Acao[]>([]);
  const [aba, setAba] = useState<Aba>('casas');
  const [atualizando, setAtualizando] = useState(false);
  const [fazendo, setFazendo] = useState<string | null>(null);

  // Revisão em sequência
  const [fila, setFila] = useState<Item[] | null>(null);
  const [pos, setPos] = useState(0);
  const [resumo, setResumo] = useState({ aprovadas: 0, ajuste: 0 });
  const [acessos, setAcessos] = useState<Acesso[]>([]);
  // Aprovação adiada (5 s para desfazer)
  const [pendente, setPendente] = useState<Item | null>(null);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const vivo = useRef(true);
  useEffect(() => () => { vivo.current = false; }, []);
  // Ajuste
  const [ajuste, setAjuste] = useState<Item | null>(null);
  const [texto, setTexto] = useState('');

  const carregar = useCallback(async () => {
    const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
    const [c, f, a] = await Promise.all([
      supabase.from('locais').select('id, nome, categoria, cidade, bairro, descricao, foto_capa_url, logo_url, instagram, lat, lng, contato_telefone, contato_nome, created_at').eq('status', 'pendente').order('created_at'),
      supabase.from('eventos').select('id, titulo, descricao, data_inicio, foto_capa_url, contato_whatsapp, contato_nome, onde_nome, locais(nome, instagram, contato_telefone)').eq('status', 'pendente').order('data_inicio'),
      supabase.from('acoes_marca').select('id, marca, nome, brinde, inicio, fim, mostrar_no_app, locais(nome)').eq('ativa', true).gte('fim', hoje).order('inicio'),
    ]);
    if (!vivo.current) return;
    setCasas((c.data as Casa[]) || []);
    setFestas((f.data as any[]) || []);
    setAcoes((a.data as any[]) || []);
  }, []);
  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));

  const itensCasas = useMemo(() => (casas || []).map(casaParaItem).sort((x, y) => Number(y.pronta) - Number(x.pronta)), [casas]);
  const itensFestas = useMemo(() => festas.map(festaParaItem).sort((x, y) => Number(y.pronta) - Number(x.pronta)), [festas]);
  const esperandoMarca = acoes.filter((a) => !a.mostrar_no_app);
  const noArMarca = acoes.filter((a) => a.mostrar_no_app);
  const lista = aba === 'casas' ? itensCasas : itensFestas;
  const prontas = lista.filter((i) => i.pronta && pendente?.id !== i.id);

  // Chama o portal de verdade (depois dos 5 s). Guarda o acesso criado para enviar no fim.
  async function confirmarAprovacao(it: Item) {
    delete timers.current[it.id];
    try {
      const r = it.tipo === 'casa'
        ? await chamarPortalAdmin('/api/aprovar-local', { local_id: it.id })
        : await chamarPortalAdmin('/api/aprovar-evento', { evento_id: it.id });
      if (r?.senha && r?.telefone && vivo.current) {
        setAcessos((l) => [...l, { nome: r.nomeLocal || it.nome, telefone: String(r.telefone), senha: String(r.senha), tipo: it.tipo }]);
      }
    } catch (e: any) {
      if (vivo.current) Alert.alert('Não deu para aprovar', `${it.nome}: ${e?.message || 'tente de novo.'}`);
    } finally {
      if (vivo.current) { setPendente((p) => (p?.id === it.id ? null : p)); void carregar(); }
    }
  }
  function aprovar(it: Item) {
    if (pendente && timers.current[pendente.id]) { clearTimeout(timers.current[pendente.id]); void confirmarAprovacao(pendente); }
    setPendente(it);
    timers.current[it.id] = setTimeout(() => { void confirmarAprovacao(it); }, 5000);
    setResumo((r) => ({ ...r, aprovadas: r.aprovadas + 1 }));
    avancar();
  }
  function desfazer() {
    if (!pendente) return;
    clearTimeout(timers.current[pendente.id]);
    delete timers.current[pendente.id];
    setResumo((r) => ({ ...r, aprovadas: Math.max(0, r.aprovadas - 1) }));
    // Volta para o item desfeito, se a revisão ainda estiver aberta.
    if (fila) { const i = fila.findIndex((x) => x.id === pendente.id); if (i >= 0) setPos(i); }
    setPendente(null);
  }
  function avancar() { setPos((p) => p + 1); }
  function abrirFila(itens: Item[]) {
    if (!itens.length) return;
    setFila(itens); setPos(0); setResumo({ aprovadas: 0, ajuste: 0 });
  }
  function fecharFila() { setFila(null); setPos(0); void carregar(); }

  function abrirAjuste(it: Item) {
    const sugestao = it.ofensivo ? 'nome' : it.tipo === 'festa' ? (it.faltas.includes('Flyer') ? 'flyer' : 'livre')
      : it.faltas.includes('Instagram') ? 'instagram' : it.faltas.includes('Foto') ? 'foto' : it.faltas.includes('Mapa') ? 'mapa' : 'livre';
    setTexto((RESPOSTAS.find((r) => r.id === sugestao)?.texto || '').replace('{nome}', it.nome));
    setAjuste(it);
  }
  async function enviarAjuste() {
    if (!ajuste) return;
    const msg = texto.trim();
    if (ajuste.telefone) await Linking.openURL(`https://wa.me/${ajuste.telefone}?text=${encodeURIComponent(msg)}`).catch(() => Share.share({ message: msg }));
    else await Share.share({ message: msg });
    setAjuste(null);
    if (fila) { setResumo((r) => ({ ...r, ajuste: r.ajuste + 1 })); avancar(); }
  }

  function recusar(it: Item) {
    Alert.alert('Recusar?', `"${it.nome}" não vai aparecer no app. Isto não dá para desfazer aqui.`, [
      { text: 'Voltar', style: 'cancel' },
      { text: 'Recusar', style: 'destructive', onPress: async () => {
        const { error } = await supabase.from(it.tipo === 'casa' ? 'locais' : 'eventos').update({ status: 'rejeitado' }).eq('id', it.id);
        if (error) return Alert.alert('Recusar', error.message);
        if (fila) avancar(); else setFila(null);
        void carregar();
      } },
    ]);
  }

  async function mostrarAcao(a: Acao, mostrar: boolean) {
    setFazendo(a.id);
    const { error } = await supabase.from('acoes_marca').update({ mostrar_no_app: mostrar }).eq('id', a.id);
    setFazendo(null);
    if (error) return Alert.alert('Ação de marca', error.message);
    void carregar();
  }
  async function linkMarca(a: Acao) {
    const { data, error } = await supabase.rpc('admin_link_marca', { p_acao: a.id, p_trocar: false });
    if (error) return Alert.alert('Link da marca', error.message.includes('admin_link_marca') ? 'Rode a migração 144 no Supabase.' : error.message);
    await Share.share({ message: `${a.marca} · resultados ao vivo da ação no Dicas LGBT+:\n${URL_PORTAL}/resultados/${data}` });
  }

  const Selo = ({ it }: { it: Item }) => (
    <View style={[sa.selo, { backgroundColor: it.pronta ? 'rgba(52,211,153,0.15)' : it.ofensivo ? 'rgba(248,113,113,0.15)' : 'rgba(245,158,11,0.15)', alignSelf: 'flex-start', marginTop: 5 }]}>
      <Text style={[sa.seloTxt, { color: it.pronta ? VERDE : it.ofensivo ? VERMELHO : LARANJA }]}>
        {it.pronta ? (it.faltas.length ? `Pronta · sem ${it.faltas.join(', ').toLowerCase()}` : 'Pronta') : it.ofensivo ? 'Conferir nome' : `Falta: ${it.faltas.filter((f) => f !== 'Nome ok').join(', ').toLowerCase()}`}
      </Text>
    </View>
  );

  const atual = fila && pos < fila.length ? fila[pos] : null;
  const contagem = { casas: itensCasas.length, festas: itensFestas.length, marcas: esperandoMarca.length };

  return (
    <>
      <TelaAdm titulo="Aprovar" subtitulo="Com Instagram e nada ofensivo, pode aprovar." atualizando={atualizando}
        aoAtualizar={async () => { setAtualizando(true); await carregar(); setAtualizando(false); }}>
        {/* Controle segmentado */}
        <View style={e.segmento}>
          {([['casas', 'Casas'], ['festas', 'Festas'], ['marcas', 'Marcas']] as const).map(([v, r]) => (
            <TouchableOpacity key={v} style={[e.segBtn, aba === v && e.segAtivo]} onPress={() => setAba(v)} accessibilityRole="tab" accessibilityState={{ selected: aba === v }}>
              <Text style={[e.segTxt, aba === v && e.segTxtAtivo]}>{r} · {contagem[v]}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {casas === null ? <ActivityIndicator color={CA.rosa} style={{ marginTop: 20 }} /> : aba === 'marcas' ? (
          <>
            <Text style={sa.secao}>PARA LIBERAR · {esperandoMarca.length}</Text>
            {esperandoMarca.length === 0 ? <Text style={sa.vazio}>Nenhuma ação de marca esperando.</Text> : esperandoMarca.map((a) => (
              <View key={a.id} style={sa.card}>
                <Text style={sa.tit}>{a.marca} · {a.nome}</Text>
                <Text style={sa.sub}>{a.locais?.nome || 'Várias casas'} · {br(a.inicio)} a {br(a.fim)}{a.brinde ? ` · ${a.brinde}` : ''}</Text>
                <TouchableOpacity style={[sa.botao, { marginTop: 10 }]} onPress={() => void mostrarAcao(a, true)} disabled={fazendo === a.id} accessibilityRole="button">
                  {fazendo === a.id ? <ActivityIndicator color="#FFF" /> : <><Feather name="eye" size={15} color="#FFF" /><Text style={sa.botaoTxt}>Liberar no app</Text></>}
                </TouchableOpacity>
              </View>
            ))}
            <Text style={sa.secao}>NO AR · {noArMarca.length}</Text>
            {noArMarca.map((a) => (
              <View key={a.id} style={[sa.card, { flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
                <View style={{ flex: 1 }}><Text style={sa.tit}>{a.marca} · {a.nome}</Text><Text style={sa.sub}>até {br(a.fim)}</Text></View>
                <TouchableOpacity onPress={() => void linkMarca(a)} accessibilityRole="button" accessibilityLabel="Link de resultados da marca" style={e.icone}><Feather name="link" size={16} color={CA.dim} /></TouchableOpacity>
                <TouchableOpacity onPress={() => void mostrarAcao(a, false)} accessibilityRole="button"><Text style={e.tirar}>Tirar do app</Text></TouchableOpacity>
              </View>
            ))}
            <TouchableOpacity style={sa.mais} onPress={() => router.push('/adm/acoes' as any)} accessibilityRole="button"><Text style={sa.maisTxt}>Todas as ações de marca</Text><Feather name="chevron-right" size={14} color={CA.rosa} /></TouchableOpacity>
          </>
        ) : (
          <>
            {prontas.length > 0 && (
              <TouchableOpacity style={[sa.botao, { marginTop: 14, backgroundColor: CA.roxo }]} onPress={() => abrirFila(prontas)} accessibilityRole="button">
                <Feather name="layers" size={16} color="#FFF" /><Text style={sa.botaoTxt}>Revisar as {prontas.length} prontas</Text>
              </TouchableOpacity>
            )}
            <Text style={sa.secao}>{aba === 'casas' ? 'CASAS NOVAS' : 'FESTAS'} · {lista.length}</Text>
            {lista.length === 0 ? (
              <View style={[sa.card, { alignItems: 'center', gap: 6, paddingVertical: 20 }]}><Feather name="check-circle" size={22} color={VERDE} /><Text style={sa.tit}>Tudo em dia</Text></View>
            ) : (
              <View style={sa.lista}>
                {lista.map((it, i) => (
                  <TouchableOpacity key={it.id} style={[sa.linha, i < lista.length - 1 && sa.borda, pendente?.id === it.id && { opacity: 0.4 }]} onPress={() => abrirFila([it])} accessibilityRole="button" accessibilityLabel={`${it.nome}, ${it.pronta ? 'pronta' : 'falta algo'}`}>
                    {it.foto ? <Image source={{ uri: it.foto }} style={e.mini} /> : <View style={[e.mini, e.semFoto]}><Feather name={it.tipo === 'casa' ? 'map-pin' : 'music'} size={16} color={CA.fraco} /></View>}
                    <View style={{ flex: 1 }}>
                      <Text style={[sa.tit, { fontSize: 14 }]} numberOfLines={1}>{it.nome}</Text>
                      <Text style={[sa.sub, { fontSize: 12 }]} numberOfLines={1}>{it.linha}</Text>
                      <Selo it={it} />
                    </View>
                    <Feather name="chevron-right" size={16} color={CA.fraco} />
                  </TouchableOpacity>
                ))}
              </View>
            )}
            {acessos.length > 0 && !fila && <LoginsParaEnviar acessos={acessos} aoEnviar={(i) => setAcessos((l) => l.filter((_, k) => k !== i))} />}
          </>
        )}
      </TelaAdm>

      {/* Desfazer (fora da revisão) */}
      {pendente && !fila && (
        <View style={[e.toast, { bottom: 16 + insets.bottom }]}>
          <Text style={e.toastTxt} numberOfLines={1}>Aprovada · {pendente.nome}</Text>
          <TouchableOpacity onPress={desfazer} accessibilityRole="button"><Text style={e.toastAcao}>Desfazer</Text></TouchableOpacity>
        </View>
      )}

      {/* Revisão em sequência: uma por tela */}
      <Modal visible={!!fila} animationType="slide" presentationStyle="fullScreen" onRequestClose={fecharFila}>
        <View style={[e.tela, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]}>
          <View style={e.revTopo}>
            <TouchableOpacity onPress={fecharFila} accessibilityRole="button" accessibilityLabel="Fechar revisão" style={e.icone}><Feather name="x" size={22} color={CA.texto} /></TouchableOpacity>
            <Text style={e.revConta}>{fila && atual ? `${pos + 1} de ${fila.length}` : 'Pronto'}</Text>
            <View style={{ width: 44 }} />
          </View>

          {atual ? (
            <>
              <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12 }}>
                {atual.foto
                  ? <Image source={{ uri: atual.foto }} style={[e.fotoGrande, atual.tipo === 'festa' && { aspectRatio: 4 / 5 }]} resizeMode={atual.tipo === 'festa' ? 'contain' : 'cover'} />
                  : <View style={[e.fotoGrande, e.semFoto]}><Feather name="image" size={32} color={CA.fraco} /><Text style={sa.vazio}>Sem foto</Text></View>}
                <Text style={e.revNome}>{atual.nome}</Text>
                <Text style={e.revLinha}>{atual.linha}{atual.contato ? ` · ${atual.contato}` : ''}</Text>
                <View style={e.checks}>
                  {atual.checks.map((c) => (
                    <View key={c.rotulo} style={[e.check, { borderColor: c.ok ? 'rgba(52,211,153,0.4)' : c.trava ? 'rgba(248,113,113,0.5)' : 'rgba(245,158,11,0.4)' }]}>
                      <Feather name={c.ok ? 'check' : c.trava ? 'x' : 'alert-circle'} size={13} color={c.ok ? VERDE : c.trava ? VERMELHO : LARANJA} />
                      <Text style={e.checkTxt}>{c.rotulo === 'Nome ok' ? (c.ok ? 'Nome ok' : 'Conferir nome') : c.rotulo}</Text>
                    </View>
                  ))}
                </View>
                {!atual.pronta && <Text style={e.aviso}>{atual.ofensivo ? 'O nome ou a descrição tem uma palavra que pede conferência.' : `Falta ${atual.faltas.filter((f) => f !== 'Nome ok').join(' e ').toLowerCase()} para aprovar.`} Você ainda pode aprovar se achar certo.</Text>}
                <View style={{ flexDirection: 'row', gap: 16, marginTop: 14 }}>
                  {atual.tipo === 'casa' && (
                    <TouchableOpacity style={sa.mais} onPress={() => { const id = atual.id; fecharFila(); router.push(`/adm/local/${id}` as any); }} accessibilityRole="button">
                      <Text style={sa.maisTxt}>Abrir a ficha</Text><Feather name="chevron-right" size={14} color={CA.rosa} />
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity style={sa.mais} onPress={() => recusar(atual)} accessibilityRole="button"><Text style={[sa.maisTxt, { color: VERMELHO }]}>Recusar</Text></TouchableOpacity>
                </View>
              </ScrollView>
              <View style={e.revBotoes}>
                <TouchableOpacity style={[e.revBtn, { backgroundColor: '#2A2838' }]} onPress={() => abrirAjuste(atual)} accessibilityRole="button">
                  <Feather name="message-circle" size={18} color={CA.texto} /><Text style={e.revBtnTxt}>Ajuste</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[e.revBtn, { backgroundColor: CA.roxo }]} onPress={() => aprovar(atual)} accessibilityRole="button">
                  <Feather name="check" size={18} color="#FFF" /><Text style={e.revBtnTxt}>Aprovar</Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, gap: 10 }}>
              <Feather name="check-circle" size={44} color={VERDE} />
              <Text style={e.revNome}>Revisão feita</Text>
              <Text style={e.revLinha}>{resumo.aprovadas} {resumo.aprovadas === 1 ? 'aprovada' : 'aprovadas'} · {resumo.ajuste} com ajuste</Text>
              {acessos.length > 0 && <View style={{ alignSelf: 'stretch' }}><LoginsParaEnviar acessos={acessos} aoEnviar={(i) => setAcessos((l) => l.filter((_, k) => k !== i))} /></View>}
              <TouchableOpacity style={[sa.botao, { alignSelf: 'stretch', marginTop: 10, backgroundColor: CA.roxo }]} onPress={fecharFila} accessibilityRole="button"><Text style={sa.botaoTxt}>Voltar para a lista</Text></TouchableOpacity>
            </View>
          )}

          {pendente && (
            <View style={[e.toast, { bottom: 96 + insets.bottom }]}>
              <Text style={e.toastTxt} numberOfLines={1}>Aprovada · {pendente.nome}</Text>
              <TouchableOpacity onPress={desfazer} accessibilityRole="button"><Text style={e.toastAcao}>Desfazer</Text></TouchableOpacity>
            </View>
          )}
        </View>

        {/* Ajuste: resposta pronta pelo WhatsApp */}
        <Modal visible={!!ajuste} transparent animationType="fade" onRequestClose={() => setAjuste(null)}>
          <View style={e.fundoFolha}>
            <View style={[e.folha, { paddingBottom: insets.bottom + 16 }]}>
              <Text style={e.revNome}>Pedir ajuste</Text>
              <Text style={e.revLinha}>{ajuste?.telefone ? 'Abre o WhatsApp da casa com a mensagem.' : 'Sem telefone no cadastro: a mensagem vai pelo compartilhar.'}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 10 }}>
                {RESPOSTAS.filter((r) => ajuste && r.para.includes(ajuste.tipo)).map((r) => (
                  <TouchableOpacity key={r.id} style={e.chip} onPress={() => setTexto(r.texto.replace('{nome}', ajuste?.nome || ''))} accessibilityRole="button">
                    <Text style={e.chipTxt}>{r.titulo}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <TextInput style={e.campo} value={texto} onChangeText={setTexto} multiline placeholderTextColor={CA.fraco} accessibilityLabel="Mensagem para a casa" />
              <View style={[e.revBotoes, { paddingHorizontal: 0, marginTop: 12 }]}>
                <TouchableOpacity style={[e.revBtn, { backgroundColor: '#2A2838' }]} onPress={() => setAjuste(null)} accessibilityRole="button"><Text style={e.revBtnTxt}>Cancelar</Text></TouchableOpacity>
                <TouchableOpacity style={[e.revBtn, { backgroundColor: '#25D366' }]} onPress={() => void enviarAjuste()} accessibilityRole="button">
                  <Feather name="send" size={16} color="#FFF" /><Text style={e.revBtnTxt}>Enviar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </Modal>
    </>
  );
}

// Logins criados na aprovação: a senha provisória só existe agora, então o envio fica bem à vista.
function LoginsParaEnviar({ acessos, aoEnviar }: { acessos: Acesso[]; aoEnviar: (i: number) => void }) {
  return (
    <>
      <Text style={sa.secao}>LOGINS PARA MANDAR · {acessos.length}</Text>
      <Text style={[sa.vazio, { marginTop: -2, marginBottom: 8 }]}>A casa entra em Conta › Entrar com o WhatsApp dela e esta senha provisória. Mande agora: a senha não fica guardada.</Text>
      {acessos.map((a, i) => (
        <View key={`${a.telefone}-${i}`} style={[sa.card, { gap: 8 }]}>
          <Text style={[sa.tit, { fontSize: 14 }]}>{a.nome}</Text>
          <Text style={[sa.sub, { fontSize: 12 }]}>WhatsApp {a.telefone} · senha {a.senha}</Text>
          <TouchableOpacity style={[sa.botao, { backgroundColor: '#25D366' }]} onPress={() => { void mandarLogin(a); aoEnviar(i); }} accessibilityRole="button">
            <Feather name="send" size={15} color="#FFF" /><Text style={sa.botaoTxt}>Mandar login no WhatsApp</Text>
          </TouchableOpacity>
        </View>
      ))}
    </>
  );
}

const e = StyleSheet.create({
  segmento: { flexDirection: 'row', backgroundColor: CA.card, borderWidth: 1, borderColor: CA.borda, borderRadius: 12, padding: 3, marginTop: 12 },
  segBtn: { flex: 1, minHeight: 36, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  segAtivo: { backgroundColor: '#2A2838' },
  segTxt: { color: CA.dim, fontSize: 13, fontWeight: '600' },
  segTxtAtivo: { color: CA.texto, fontWeight: '800' },
  mini: { width: 48, height: 48, borderRadius: 10, backgroundColor: '#1B1A26' },
  semFoto: { alignItems: 'center', justifyContent: 'center' },
  icone: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  tirar: { color: VERMELHO, fontSize: 12.5, fontWeight: '800' },
  toast: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#2A2838', borderRadius: 14, paddingHorizontal: 16, minHeight: 50 },
  toastTxt: { flex: 1, color: CA.texto, fontSize: 14, fontWeight: '600' },
  toastAcao: { color: '#C4B5FD', fontSize: 14, fontWeight: '800', paddingVertical: 12 },
  tela: { flex: 1, backgroundColor: CA.bg },
  revTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8 },
  revConta: { color: CA.dim, fontSize: 14, fontWeight: '700' },
  fotoGrande: { width: '100%', aspectRatio: 4 / 3, borderRadius: 16, backgroundColor: '#1B1A26', marginTop: 8 },
  revNome: { color: CA.texto, fontSize: 22, fontWeight: '800', marginTop: 14 },
  revLinha: { color: CA.dim, fontSize: 14, lineHeight: 19, marginTop: 4 },
  checks: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  checkTxt: { color: CA.texto, fontSize: 13, fontWeight: '600' },
  aviso: { color: LARANJA, fontSize: 13, lineHeight: 18, marginTop: 10 },
  revBotoes: { flexDirection: 'row', gap: 10, paddingHorizontal: 16 },
  revBtn: { flex: 1, minHeight: 54, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  revBtnTxt: { color: '#FFF', fontSize: 16, fontWeight: '800' },
  fundoFolha: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  folha: { backgroundColor: CA.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16 },
  chip: { borderWidth: 1, borderColor: CA.borda, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  chipTxt: { color: CA.texto, fontSize: 13, fontWeight: '600' },
  campo: { borderWidth: 1, borderColor: CA.borda, borderRadius: 12, color: CA.texto, padding: 12, minHeight: 110, fontSize: 15, textAlignVertical: 'top', backgroundColor: CA.bg },
});
