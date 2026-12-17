// 12/12/2026 — Início do app parceiro: "Achamos no seu Instagram".
// Com o Instagram conectado, o app já escolhe os posts com "cara de festa" (data, hora, palavras de festa, imagem) e mostra o flyer
// com nome, data e hora lidos da legenda. A casa só toca em "Publicar".
//   • Casa de bar/lugar → vai para a Agenda do bar (agenda_semanal, só naquele dia). Pode virar Destaque do plano.
//   • Casa de eventos (ou quem trocar para Festa) → abre a festa já preenchida (flyer, nome, descrição, data e hora) para conferir.
// Nada é publicado sem o toque da casa. O app só lê o Instagram; nunca publica nele.
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Image, Modal, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { useIntegracaoLigada } from '../../lib/integracoes';
import { destacar, destaquesUsadosNoMes, PUBLICOS_AGENDA, temDestaqueNoPlano } from '../../lib/parceiro/agenda';
import { Chips } from './form';
import {
  AvisoEquipe, avisosDaEquipe, avisosDaEquipeVistos, candidatosDeFesta, candidatosDeSemana, diaDaFoto, fotosDoPost, importarDoInstagram, marcarPostIg, PostIg, postsDoInstagram, subirComoAgenda, useStatusInstagram,
} from '../../lib/parceiro/instagram';
import { eventosDasFontesDaCasa, mesmoEvento } from '../../lib/parceiro/fontesIngresso';
import { recursosDaCategoria } from '../../lib/modoParceiro';
import { chaveData, CampoData } from './form/CampoData';
import { CampoHora } from './form/CampoHora';
import { Campo } from './form/Campo';
import EscolherDoInstagram from './EscolherDoInstagram';
import FlyerGrande from './FlyerGrande';
import FolhaSemanaInstagram from './FolhaSemanaInstagram';
import { CP, ESP } from './TelaParceiro';
import { CoresParceiro, TIPO } from './tema';

type Destino = 'agenda' | 'festa';
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const quando = (data: string | null | undefined, hora: string | null | undefined) => {
  if (!data) return 'Falta a data';
  const [a, m, d] = data.split('-').map(Number);
  const dt = new Date(a, m - 1, d);
  return `${DIAS[dt.getDay()]} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}${hora ? ` · ${hora.replace(':00', 'h').replace(':', 'h')}` : ''}`;
};

// Cache curto: a fila não precisa bater no Instagram a cada vez que o Início aparece.
const cache = new Map<string, { t: number; posts: PostIg[] }>();
const TTL = 3 * 60 * 1000;

export default function CartaoPostsInstagram({ localId, categoria, c }: { localId?: string; categoria: string; c: CoresParceiro }) {
  const router = useRouter();
  const ligado = useIntegracaoLigada('ig');
  const { st } = useStatusInstagram(localId);
  const r = recursosDaCategoria(categoria);
  const destinoPadrao: Destino | null = r.agenda ? 'agenda' : r.eventos ? 'festa' : null;
  const [posts, setPosts] = useState<PostIg[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [trabalhando, setTrabalhando] = useState<string | null>(null);
  const [folha, setFolha] = useState<PostIg | null>(null);
  const [folhaSemana, setFolhaSemana] = useState<PostIg | null>(null); // "Subir a semana" (agenda da semana lida da legenda)
  const [escolher, setEscolher] = useState(false);
  const [avisos, setAvisos] = useState<AvisoEquipe[]>([]);
  const [todos, setTodos] = useState(false); // mostra um cartão grande por vez
  const [doIngresso, setDoIngresso] = useState<PostIg[]>([]); // eventos do Shotgun/Sympla: o mesmo evento não aparece duas vezes
  const [fotoDe, setFotoDe] = useState<Record<string, string>>({}); // foto do carrossel que está na tela, por post
  const vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);

  const carregar = useCallback(async (forcar = false) => {
    if (!localId) return;
    const k = cache.get(localId);
    if (!forcar && k && Date.now() - k.t < TTL) { setPosts(k.posts); return; }
    try {
      const j = await postsDoInstagram(localId);
      cache.set(localId, { t: Date.now(), posts: j.posts });
      if (vivo.current) { setPosts(j.posts); setErro(null); }
    } catch (e: any) { if (vivo.current) { setErro(e?.message || 'O Instagram não respondeu.'); setPosts([]); } }
  }, [localId]);

  const conectado = !!st?.conectado && !st.vencido;
  useEffect(() => { if (conectado && localId) void eventosDasFontesDaCasa(localId).then((r) => { if (vivo.current) setDoIngresso(r.posts.filter((p) => p.status !== 'ignorado')); }).catch(() => {}); }, [conectado, localId]);
  useEffect(() => { if (conectado) void carregar(); }, [conectado, carregar]);
  // 189: o que a equipe Dicas subiu por esta casa e ela ainda não viu.
  useEffect(() => { if (conectado && localId) void avisosDaEquipe(localId).then((a) => { if (vivo.current) setAvisos(a); }); }, [conectado, localId]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (e) => { if (e === 'active' && conectado) void carregar(); });
    return () => sub.remove();
  }, [conectado, carregar]);

  if (!localId || ligado === false || !conectado || !destinoPadrao) return null;
  if (posts === null) return null; // carregando: sem barulho
  // Erro do Instagram: uma linha discreta com o motivo e "Tentar de novo" (antes sumia, e ninguém sabia por quê).
  if (erro) return (
    <TouchableOpacity style={[s.vazio, { backgroundColor: c.bloco, borderColor: c.separador, marginBottom: 12 }]} onPress={() => void carregar(true)} accessibilityRole="button" accessibilityLabel="Tentar ler o Instagram de novo">
      <Feather name="alert-circle" size={18} color="#A86A00" />
      <View style={{ flex: 1 }}>
        <Text style={[TIPO.textoForte, { color: c.texto }]}>Não deu para ler seus posts agora</Text>
        <Text style={[TIPO.legenda, { color: c.secundario }]} numberOfLines={3}>{erro}</Text>
      </View>
      <Text style={[TIPO.legenda, { color: '#C13584', fontWeight: '700' }]}>Tentar de novo</Text>
    </TouchableOpacity>
  );

  // 17/12/2026: post que é o mesmo evento do Shotgun/Sympla fica com o cartão do ingresso (tem o link de compra).
  const candidatos = candidatosDeFesta(posts).filter((p) => !doIngresso.some((x) => mesmoEvento(x, p)));
  // Agenda da semana (post com um bloco por dia): só para quem tem Agenda do bar.
  const semanas = r.agenda ? candidatosDeSemana(posts) : [];
  const total = candidatos.length + semanas.length;
  const fila = [...semanas.slice(0, 2), ...candidatos.slice(0, 5)];
  // Leva para a publicação a foto que está na tela (a 1ª do carrossel é a capa).
  const comFoto = (p: PostIg): PostIg => {
    const x = p.fotos?.find((f) => f.id === fotoDe[p.id]);
    return x ? { ...p, imagem: x.imagem, fotoEscolhida: x.id } : p;
  };
  const tirar = (id: string, status: 'subido' | 'ignorado', destino?: Destino | 'semana', ref?: string) => {
    const novos = posts.map((p) => (p.id === id ? { ...p, status } : p));
    cache.set(localId, { t: Date.now(), posts: novos });
    setPosts(novos);
    void marcarPostIg(localId, id, status, destino ?? null, ref ?? null).catch(() => {});
  };

  // Sobe de verdade (agenda) ou abre a festa preenchida.
  const publicar = async (p: PostIg, d: { destino: Destino; titulo: string; data: string | null; hora: string | null; destaque?: boolean; publico?: string }) => {
    setTrabalhando(p.id);
    try {
      const imp = await importarDoInstagram(localId, p.id, p.fotoEscolhida ? [p.fotoEscolhida] : []);
      const foto = p.fotoEscolhida ? imp.fotos?.[p.fotoEscolhida] : imp.url;
      if (!foto) throw new Error('Esta foto não baixou. Tente de novo ou escolha outra.');
      // Só um dia de uma agenda da semana: usa o texto daquele dia e deixa o post na fila, para os outros dias.
      const soUmDia = !!p.semana;
      const descricao = diaDaFoto(p, p.fotoEscolhida)?.texto || imp.sugestoes.descricao;
      if (d.destino === 'festa') {
        router.push({ pathname: '/parceiro/festa-editar', params: { igFoto: foto, igTitulo: d.titulo, igDesc: descricao || '', igData: d.data || '', igHora: d.hora || '', igPost: soUmDia ? '' : p.id } } as any);
        return;
      }
      if (!d.data) { Alert.alert('Falta a data', 'Escolha o dia da programação.'); return; }
      const id = await subirComoAgenda(localId, { data: d.data, titulo: d.titulo, horario: d.hora, descricao, foto_url: foto, link: p.link, publico: d.publico || null });
      let extra = '';
      if (d.destaque) {
        try { const x = await destacar(id, d.data, true); extra = `\nEm destaque (${x.usadas} de ${x.limite} do mês).`; }
        catch (e: any) { extra = `\nNão deu para destacar: ${e?.message || 'tente em Agenda da semana.'}`; }
      }
      if (!soUmDia) tirar(p.id, 'subido', 'agenda', id);
      setFolha(null);
      Alert.alert('Está no ar', `${d.titulo.trim() || 'Programação do dia'} · ${quando(d.data, d.hora)} na Agenda do bar.${extra}`);
    } catch (e: any) { Alert.alert('Instagram', e?.message || 'Não deu agora. Tente de novo.'); }
    finally { if (vivo.current) setTrabalhando(null); }
  };

  const publicarRapido = (p: PostIg) => {
    const sg = p.sugestoes;
    // 1 toque só quando é agenda e a data veio da legenda; senão abre a folha para completar.
    if (destinoPadrao === 'agenda' && sg?.data) return void publicar(p, { destino: 'agenda', titulo: sg.titulo || '', data: sg.data, hora: sg.hora });
    setFolha(p);
  };

  const rotuloDestino = destinoPadrao === 'agenda' ? 'Agenda do bar' : 'Festa (você confere antes)';

  const entendi = () => { setAvisos([]); void avisosDaEquipeVistos(localId).catch(() => {}); };
  const verAviso = (a: AvisoEquipe) => {
    entendi();
    if (a.destino === 'festa' && a.ref_id) router.push({ pathname: '/parceiro/festa-editar', params: { id: a.ref_id } } as any);
    else router.push('/parceiro/agenda' as any);
  };

  return (
    <View style={{ marginBottom: 12 }}>
      {avisos.length > 0 && (
        <View style={[s.aviso, { backgroundColor: c.bloco, borderColor: '#C1358466' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Feather name="users" size={16} color="#C13584" />
            <Text style={[TIPO.textoForte, { color: c.texto, flex: 1 }]}>
              A equipe Dicas subiu {avisos.length === 1 ? '1 post' : `${avisos.length} posts`} do seu Instagram
            </Text>
          </View>
          {avisos.slice(0, 3).map((a) => (
            <TouchableOpacity key={a.post_id} onPress={() => verAviso(a)} style={s.avisoLinha} accessibilityRole="button" accessibilityLabel={`Ver ${a.titulo || 'post'}`}>
              {a.imagem ? <Image source={{ uri: a.imagem }} style={s.avisoImg} /> : null}
              <View style={{ flex: 1 }}>
                <Text style={[TIPO.detalhe, { color: c.texto, fontWeight: '700' }]} numberOfLines={1}>{a.titulo || 'Post do Instagram'}</Text>
                <Text style={[TIPO.legenda, { color: c.secundario }]}>{quando(a.data, null)} · {a.destino === 'festa' ? 'Festa em Eventos' : 'Agenda do bar'}</Text>
              </View>
              <Feather name="chevron-right" size={16} color={c.seta} />
            </TouchableOpacity>
          ))}
          <Text style={[TIPO.legenda, { color: c.secundario }]}>Você esqueceu e a gente subiu, porque você deixou. Toque para conferir, editar ou apagar.</Text>
          <TouchableOpacity onPress={entendi} style={s.avisoOk} accessibilityRole="button" accessibilityLabel="Entendi">
            <Text style={[TIPO.textoForte, { color: '#C13584' }]}>Entendi</Text>
          </TouchableOpacity>
        </View>
      )}
      {total > 0 ? (
        <>
          <View style={s.cab}>
            <Feather name="instagram" size={16} color="#C13584" />
            <Text style={[TIPO.textoForte, { color: c.texto, flex: 1 }]}>
              {candidatos.length === 0 ? (semanas.length === 1 ? 'Achamos a agenda da semana no seu Instagram' : `Achamos ${semanas.length} agendas da semana no seu Instagram`) : semanas.length === 0 ? (candidatos.length === 1 ? 'Achamos esta festa no seu Instagram' : `Achamos ${candidatos.length} festas no seu Instagram`) : `Achamos ${total} posts prontos no seu Instagram`}
            </Text>
            <TouchableOpacity onPress={() => setEscolher(true)} accessibilityRole="button" accessibilityLabel="Ver todos os posts">
              <Text style={[TIPO.legenda, { color: '#C13584', fontWeight: '700' }]}>Ver posts</Text>
            </TouchableOpacity>
          </View>
          <View style={{ gap: 12 }}>
            {(todos ? fila : fila.slice(0, 1)).map((p) => {
              const ocupado = trabalhando === p.id;
              const dias = (p.semana?.dias || []).filter((d) => !d.passado);
              const fotos = fotosDoPost(p);
              const ehSemana = !!p.semana;
              return (
                <View key={p.id} style={[s.cartao, { backgroundColor: c.bloco, borderColor: ehSemana ? '#C1358466' : c.separador }]}>
                  <FlyerGrande fotos={fotos} corTexto={c.texto} aoMudar={ehSemana ? undefined : (x) => setFotoDe((m) => ({ ...m, [p.id]: x.id }))} />
                  {ehSemana ? (
                    <View style={{ gap: 3 }}>
                      <Text style={[TIPO.textoForte, { color: c.texto }]}>Agenda da semana</Text>
                      <Text style={[TIPO.detalhe, { color: c.verde, fontWeight: '700' }]}>{dias.length} {dias.length === 1 ? 'dia' : 'dias'} · {quando(dias[0]?.data, null)}{dias.length > 1 ? ` a ${quando(dias[dias.length - 1].data, null)}` : ''}</Text>
                      <Text style={[TIPO.legenda, { color: c.secundario }]}>Cada dia vai para a Agenda do bar, Eventos e a Home no dia.</Text>
                    </View>
                  ) : (
                    <View style={{ gap: 3 }}>
                      <Text style={[TIPO.textoForte, { color: c.texto }]} numberOfLines={2}>{p.sugestoes?.titulo || 'Post do Instagram'}</Text>
                      <Text style={[TIPO.detalhe, { color: p.sugestoes?.data ? c.verde : '#A86A00', fontWeight: '700' }]}>{quando(p.sugestoes?.data, p.sugestoes?.hora)}</Text>
                      <Text style={[TIPO.legenda, { color: c.secundario }]}>Vai para: {rotuloDestino}{fotos.length > 1 ? '. A foto que está na tela vira o flyer.' : ''}</Text>
                    </View>
                  )}
                  <TouchableOpacity style={[s.botao, { backgroundColor: '#C13584' }]} onPress={() => (ehSemana ? setFolhaSemana(p) : publicarRapido(comFoto(p)))} disabled={ocupado} accessibilityRole="button" accessibilityLabel={ehSemana ? 'Revisar e subir a semana' : `Publicar ${p.sugestoes?.titulo || 'post'}`}>
                    {ocupado ? <ActivityIndicator color="#FFF" /> : <Text style={s.botaoTxt}>{ehSemana ? 'Revisar e subir a semana' : destinoPadrao === 'agenda' && p.sugestoes?.data ? 'Publicar' : 'Continuar'}</Text>}
                  </TouchableOpacity>
                  <View style={s.botoes}>
                    {!ehSemana && (
                      <TouchableOpacity onPress={() => setFolha(comFoto(p))} disabled={ocupado} style={s.naoFesta} accessibilityRole="button" accessibilityLabel="Ajustar antes de publicar">
                        <Text style={[TIPO.detalhe, { color: c.texto, fontWeight: '700' }]}>Ajustar</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity onPress={() => tirar(p.id, 'ignorado')} disabled={ocupado} style={s.naoFesta} accessibilityRole="button" accessibilityLabel={ehSemana ? 'Não é agenda' : 'Não é festa'}>
                      <Text style={[TIPO.detalhe, { color: c.secundario }]}>{ehSemana ? 'Não é agenda' : 'Não é festa'}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
            {!todos && fila.length > 1 && (
              <TouchableOpacity onPress={() => setTodos(true)} style={s.mais} accessibilityRole="button">
                <Text style={[TIPO.textoForte, { color: '#C13584' }]}>Mostrar {fila.length === 2 ? 'mais 1' : `mais ${fila.length - 1}`}</Text>
              </TouchableOpacity>
            )}
          </View>
        </>
      ) : (
        <TouchableOpacity style={[s.vazio, { backgroundColor: c.bloco, borderColor: c.separador }]} onPress={() => setEscolher(true)} accessibilityRole="button" accessibilityLabel="Escolher um post do Instagram">
          <Feather name="instagram" size={18} color="#C13584" />
          <View style={{ flex: 1 }}>
            <Text style={[TIPO.textoForte, { color: c.texto }]}>Nenhum post novo com cara de festa</Text>
            <Text style={[TIPO.legenda, { color: c.secundario }]}>Toque para escolher outro post do seu Instagram.</Text>
          </View>
          <Feather name="chevron-right" size={18} color={c.seta} />
        </TouchableOpacity>
      )}

      <EscolherDoInstagram
        visivel={escolher} localId={localId} aoFechar={() => setEscolher(false)}
        aoSemana={r.agenda ? (post) => setTimeout(() => setFolhaSemana(post), 400) : undefined}
        aoEscolher={(url, sg, post) => {
          // Já puxou o flyer: sobe pelo mesmo caminho do cartão, mas com tudo editável na folha.
          if (post) setTimeout(() => setFolha({ ...post, sugestoes: { titulo: sg.titulo, data: sg.data, hora: sg.hora } }), 400);
        }}
      />
      <FolhaSemanaInstagram post={folhaSemana} localId={localId} aoFechar={() => setFolhaSemana(null)} aoSubiu={(id) => tirar(id, 'subido', 'semana')} />
      <FolhaSubir post={folha} destinoPadrao={destinoPadrao} r={r} localId={localId} trabalhando={!!trabalhando} aoFechar={() => setFolha(null)} aoPublicar={publicar} />
    </View>
  );
}

function FolhaSubir({ post, destinoPadrao, r, localId, trabalhando, aoFechar, aoPublicar }: {
  post: PostIg | null; destinoPadrao: Destino; r: ReturnType<typeof recursosDaCategoria>; localId: string; trabalhando: boolean;
  aoFechar: () => void; aoPublicar: (p: PostIg, d: { destino: Destino; titulo: string; data: string | null; hora: string | null; destaque?: boolean; publico?: string }) => Promise<void>;
}) {
  const [destino, setDestino] = useState<Destino>(destinoPadrao);
  const [titulo, setTitulo] = useState('');
  const [data, setData] = useState<string | null>(null);
  const [hora, setHora] = useState<string | null>(null);
  const [destaque, setDestaque] = useState(false);
  const [publico, setPublico] = useState('');
  const [temPlano, setTemPlano] = useState(false);
  const [usados, setUsados] = useState<number | null>(null);

  useEffect(() => {
    if (!post) return;
    setDestino(destinoPadrao); setTitulo(post.sugestoes?.titulo || ''); setData(post.sugestoes?.data || null); setHora(post.sugestoes?.hora || null); setDestaque(false); setPublico('');
    void temDestaqueNoPlano(localId).then(setTemPlano).catch(() => setTemPlano(false));
  }, [post, destinoPadrao, localId]);
  useEffect(() => {
    if (post && data && temPlano) void destaquesUsadosNoMes(localId, data).then(setUsados).catch(() => setUsados(null));
  }, [post, data, temPlano, localId]);

  if (!post) return null;
  const hoje = chaveData(new Date());
  const rotuloBotao = destino === 'agenda' ? 'Publicar na Agenda do bar' : 'Continuar na festa';
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={aoFechar}>
      <View style={f.tela}>
        <View style={f.topo}>
          <Text style={f.tit}>Subir do Instagram</Text>
          <TouchableOpacity onPress={aoFechar} accessibilityLabel="Fechar"><Feather name="x" size={22} color={CP.texto} /></TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={{ padding: ESP.m, gap: ESP.m }} keyboardShouldPersistTaps="handled">
          <FlyerGrande fotos={[{ id: post.id, imagem: post.imagem }]} corTexto={CP.texto} />
          {r.agenda && r.eventos && (
            <View style={f.chips}>
              {([['agenda', 'Agenda do bar'], ['festa', 'Festa']] as [Destino, string][]).map(([v, rot]) => (
                <TouchableOpacity key={v} style={[f.chip, destino === v && f.chipOn]} onPress={() => setDestino(v)} accessibilityRole="button" accessibilityState={{ selected: destino === v }}>
                  <Text style={[f.chipTxt, destino === v && { color: '#FFF' }]}>{rot}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          <Text style={f.dica}>
            {destino === 'agenda' ? 'Aparece na Agenda do bar naquele dia, em "Hoje" e na semana.' : 'Abre a festa já preenchida. Você confere e envia (festa nova pode passar pela análise da equipe).'}
          </Text>
          <Campo rotulo="Nome" valor={titulo} aoMudar={setTitulo} max={90} exemplo="Ex.: Sexta Aurora" />
          <CampoData rotulo="Dia" valor={data} aoMudar={setData} min={hoje} />
          <CampoHora rotulo="Horário" valor={hora} aoMudar={setHora} limpar exemplo="--:--" />
          {destino === 'agenda' && (
            <Chips rotulo="Público da noite (opcional)" opcoes={PUBLICOS_AGENDA} valor={publico} aoMudar={(v) => setPublico(v === publico ? '' : v)}
              ajuda={publico ? 'Aparece na Agenda do app e entra no filtro "Público".' : 'Sem escolher, vale o público do cadastro do bar.'} />
          )}
          {destino === 'agenda' && temPlano && (
            <View style={f.destaque}>
              <View style={{ flex: 1 }}>
                <Text style={f.destaqueTit}>Destacar este dia</Text>
                <Text style={f.dica}>Vira "Em destaque" em Eventos. Usa 1 vaga do seu plano{usados !== null ? ` (você já usou ${usados} neste mês)` : ''}.</Text>
              </View>
              <Switch value={destaque} onValueChange={setDestaque} trackColor={{ true: '#C13584' }} />
            </View>
          )}
          <TouchableOpacity
            style={[f.botao, (trabalhando || (destino === 'agenda' && !data) || !titulo.trim()) && { opacity: 0.5 }]}
            disabled={trabalhando || (destino === 'agenda' && !data) || !titulo.trim()}
            onPress={() => void aoPublicar(post, { destino, titulo: titulo.trim(), data, hora, destaque: destino === 'agenda' && destaque, publico: destino === 'agenda' ? publico : '' })}
            accessibilityRole="button" accessibilityLabel={rotuloBotao}
          >
            {trabalhando ? <ActivityIndicator color="#FFF" /> : <Text style={f.botaoTxt}>{rotuloBotao}</Text>}
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  aviso: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 8, marginBottom: 12 },
  avisoLinha: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  avisoImg: { width: 36, height: 44, borderRadius: 6, backgroundColor: '#EEE' },
  avisoOk: { alignSelf: 'flex-end', minHeight: 36, justifyContent: 'center', paddingHorizontal: 6 },
  cab: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  cartao: { borderWidth: 1, borderRadius: 20, padding: 12, gap: 12 },
  botoes: { flexDirection: 'row', justifyContent: 'center', gap: 28 },
  mais: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  botao: { minHeight: 48, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  botaoTxt: { color: '#FFF', fontSize: 14, fontWeight: '800' },
  naoFesta: { alignSelf: 'center', minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' },
  vazio: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 16, padding: 12 },
});
const f = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CP.bg },
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 18 },
  tit: { color: CP.texto, fontSize: 18, fontWeight: '900' },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, minHeight: 44, borderRadius: 999, borderWidth: 1, borderColor: CP.borda, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: '#C13584', borderColor: '#C13584' },
  chipTxt: { color: CP.texto, fontSize: 14, fontWeight: '800' },
  dica: { color: CP.dim, fontSize: 12.5, lineHeight: 17 },
  destaque: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: CP.borda, borderRadius: 14, padding: 12 },
  destaqueTit: { color: CP.texto, fontSize: 14.5, fontWeight: '800' },
  botao: { backgroundColor: '#C13584', borderRadius: 999, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  botaoTxt: { color: '#FFF', fontSize: 15, fontWeight: '800' },
});
