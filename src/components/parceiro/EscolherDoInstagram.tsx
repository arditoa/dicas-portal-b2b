// Migração 138 — "Puxar do Instagram": grade com os últimos posts da casa; tocar puxa a imagem para o flyer
// e devolve sugestões da legenda (nome, data, hora).
// 17/12/2026: fotos maiores (2 colunas), abre na hora com os últimos posts lidos, e tocar num carrossel mostra todas as fotos
// para a casa escolher qual vira o flyer.
import { Feather } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { conectarInstagram, diaDaFoto, fotosDoPost, importarDoInstagram, PostIg, postsDoInstagram, Sugestoes, ultimosPosts } from '../../lib/parceiro/instagram';
import FlyerGrande from './FlyerGrande';
import { CP } from './TelaParceiro';

const temCara = (p: PostIg) => (p.status || 'novo') === 'novo' && !p.passado && (!!p.semana || !!p.parece_festa);
const ordenar = (l: PostIg[]) => [...l.filter(temCara), ...l.filter((p) => !temCara(p))];

export default function EscolherDoInstagram({ visivel, localId, aoFechar, aoEscolher, aoSemana }: {
  visivel: boolean; localId: string; aoFechar: () => void; aoEscolher: (url: string, s: Sugestoes, post?: PostIg) => void;
  /** Só para quem tem Agenda do bar: post de agenda da semana pode subir inteiro. */
  aoSemana?: (post: PostIg) => void;
}) {
  const [posts, setPosts] = useState<PostIg[] | null>(null);
  const [usuario, setUsuario] = useState<string | null>(null);
  const [erro, setErro] = useState<{ txt: string; conectar: boolean } | null>(null);
  const [puxando, setPuxando] = useState<string | null>(null);
  const [aberto, setAberto] = useState<PostIg | null>(null); // carrossel aberto, com todas as fotos
  const [foto, setFoto] = useState<string | null>(null);
  const pedido = useRef(0);

  const ler = useCallback(() => {
    const n = ++pedido.current;
    const antes = ultimosPosts(localId);
    setErro(null);
    setPosts(antes ? ordenar(antes.posts) : null);
    setUsuario(antes?.username ?? null);
    postsDoInstagram(localId)
      .then((r) => { if (n === pedido.current) { setPosts(ordenar(r.posts)); setUsuario(r.username); } })
      .catch((e: any) => {
        if (n !== pedido.current || (antes && !e?.conectar)) return; // já tem posts na tela: segue com eles
        setErro({ txt: e?.message || 'Não deu.', conectar: !!e?.conectar }); setPosts([]);
      });
  }, [localId]);
  useEffect(() => { if (visivel) { setAberto(null); ler(); } else pedido.current += 1; }, [visivel, ler]);

  const escolher = async (p: PostIg, fotoId?: string | null) => {
    setPuxando(p.id);
    try {
      const r = await importarDoInstagram(localId, p.id, fotoId ? [fotoId] : []);
      const url = fotoId ? r.fotos?.[fotoId] : r.url;
      if (!url) throw new Error('Esta foto não baixou. Tente de novo ou escolha outra.');
      const dia = diaDaFoto(p, fotoId);
      const sg = dia ? { titulo: dia.titulo, descricao: dia.texto || r.sugestoes.descricao, data: dia.passado ? null : dia.data, hora: dia.hora } : r.sugestoes;
      const img = fotosDoPost(p).find((x) => x.id === fotoId)?.imagem;
      aoEscolher(url, sg, fotoId ? { ...p, imagem: img || p.imagem, fotoEscolhida: fotoId } : p);
      aoFechar();
    } catch (e: any) { Alert.alert('Instagram', e?.message || 'Não deu.'); }
    finally { setPuxando(null); }
  };
  const tocar = (p: PostIg) => {
    const fs = fotosDoPost(p);
    if (fs.length > 1 || (p.semana && aoSemana) || p.status === 'subido') { setFoto(p.fotos?.length ? fs[0].id : null); setAberto(p); return; }
    void escolher(p);
  };

  return (
    <Modal visible={visivel} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => (aberto ? setAberto(null) : aoFechar())}>
      <View style={s.tela}>
        <View style={s.topo}>
          {aberto ? (
            <TouchableOpacity style={s.voltar} onPress={() => setAberto(null)} disabled={!!puxando} accessibilityRole="button" accessibilityLabel="Voltar aos posts">
              <Feather name="chevron-left" size={22} color={CP.texto} /><Text style={s.tit}>Todos os posts</Text>
            </TouchableOpacity>
          ) : <Text style={s.tit}>{usuario ? `@${usuario}` : 'Seu Instagram'}</Text>}
          <TouchableOpacity onPress={aoFechar} accessibilityLabel="Fechar"><Feather name="x" size={22} color={CP.texto} /></TouchableOpacity>
        </View>
        {aberto ? (
          <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
            {aberto.status === 'subido' && (
              <View style={s.noApp}>
                <Feather name="check-circle" size={18} color="#30D158" />
                <Text style={s.noAppTxt}>{aberto.semana ? 'Esta semana já está na Agenda do bar. Subir de novo só atualiza os dias, sem repetir.' : 'Este post já está no app. Usar de novo cria outro item.'}</Text>
              </View>
            )}
            <FlyerGrande key={aberto.id} fotos={fotosDoPost(aberto)} corTexto={CP.texto} aoMudar={(x) => setFoto(x.id)} />
            {aberto.semana && aoSemana && (
              <TouchableOpacity style={s.botao} disabled={!!puxando} onPress={() => { aoSemana(aberto); aoFechar(); }} accessibilityRole="button" accessibilityLabel="Subir a semana toda">
                <Text style={s.botaoTxt}>Subir a semana toda</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={[s.botao, !!aberto.semana && !!aoSemana && s.botaoSec]} disabled={!!puxando} onPress={() => void escolher(aberto, foto)} accessibilityRole="button" accessibilityLabel="Usar esta foto">
              {puxando ? <ActivityIndicator color={CP.rosa} /> : <Text style={[s.botaoTxt, !!aberto.semana && !!aoSemana && { color: CP.texto }]}>Usar só esta foto</Text>}
            </TouchableOpacity>
          </ScrollView>
        ) : (
          <>
            <Text style={s.sub}>Toque no post do flyer. A imagem vem para a festa e a legenda ajuda a preencher.</Text>
            {posts === null ? <ActivityIndicator color={CP.rosa} style={{ marginTop: 40 }} /> : erro ? (
              <View style={{ padding: 20, gap: 12 }}>
                <Text style={s.sub}>{erro.txt}</Text>
                <TouchableOpacity style={s.botao} onPress={() => (erro.conectar ? void conectarInstagram(localId).catch((e) => Alert.alert('Instagram', e.message)) : ler())} accessibilityRole="button">
                  <Text style={s.botaoTxt}>{erro.conectar ? 'Conectar Instagram' : 'Tentar de novo'}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <FlatList
                data={posts} keyExtractor={(p) => p.id} numColumns={2} contentContainerStyle={{ padding: 10, paddingBottom: 40 }}
                ListEmptyComponent={<Text style={[s.sub, { padding: 20 }]}>Nenhum post com imagem.</Text>}
                renderItem={({ item }) => {
                  const n = item.fotos?.length || 0;
                  return (
                    <Pressable style={s.celula} onPress={() => tocar(item)} disabled={!!puxando} accessibilityRole="button" accessibilityLabel={`${item.legenda.slice(0, 60) || 'Post'}${n > 1 ? `, ${n} fotos` : ''}`}>
                      <Image source={{ uri: item.imagem }} style={s.img} />
                      {item.tipo !== 'IMAGE' && (
                        <View style={s.marca}>
                          <Feather name={item.tipo === 'VIDEO' ? 'film' : 'copy'} size={13} color="#FFF" />
                          {n > 1 && <Text style={s.marcaTxt}>{n}</Text>}
                        </View>
                      )}
                      {item.status === 'subido' ? <View style={[s.selo, s.seloNoApp]}><Feather name="check" size={12} color="#FFF" /><Text style={s.marcaTxt}>Já está no app</Text></View>
                        : temCara(item) && <View style={s.selo}><Text style={s.marcaTxt}>{item.semana ? 'Agenda da semana' : 'Parece festa'}</Text></View>}
                      {puxando === item.id && <View style={s.carregando}><ActivityIndicator color="#FFF" /></View>}
                    </Pressable>
                  );
                }}
              />
            )}
          </>
        )}
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CP.bg },
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 18 },
  voltar: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32 },
  tit: { color: CP.texto, fontSize: 18, fontWeight: '900' },
  sub: { color: CP.dim, fontSize: 13, lineHeight: 18, paddingHorizontal: 16, marginTop: 6, marginBottom: 10 },
  celula: { width: '50%', aspectRatio: 4 / 5, padding: 6 },
  img: { flex: 1, borderRadius: 14, backgroundColor: '#1D1C29' },
  marca: { position: 'absolute', top: 14, right: 14, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 },
  marcaTxt: { color: '#FFF', fontSize: 12, fontWeight: '800' },
  seloNoApp: { backgroundColor: '#248A3D', flexDirection: 'row', alignItems: 'center', gap: 4 },
  noApp: { flexDirection: 'row', gap: 10, alignItems: 'center', borderWidth: 1, borderColor: '#30D15866', borderRadius: 14, padding: 12 },
  noAppTxt: { color: CP.texto, fontSize: 13.5, lineHeight: 19, flex: 1 },
  selo: { position: 'absolute', left: 14, bottom: 14, backgroundColor: '#C13584', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  carregando: { position: 'absolute', top: 6, left: 6, right: 6, bottom: 6, borderRadius: 14, backgroundColor: '#00000088', alignItems: 'center', justifyContent: 'center' },
  botao: { backgroundColor: '#C13584', borderRadius: 999, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  botaoSec: { backgroundColor: 'transparent', borderWidth: 1, borderColor: CP.borda },
  botaoTxt: { color: '#FFF', fontSize: 15, fontWeight: '800' },
});
