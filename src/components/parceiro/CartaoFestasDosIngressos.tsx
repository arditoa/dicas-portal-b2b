// 14/12/2026 — Início do parceiro: "Achamos esta festa no Shotgun/Sympla". Só aparece se a casa conectou uma dessas fontes.
// Mesma ideia do cartão do Instagram: flyer, nome, data e hora já vêm da plataforma, e a casa só toca em "Publicar" (abre a festa
// preenchida, com o link do ingresso, para conferir e salvar). Nada é publicado sem o toque. Cria uma festa; não mexe na plataforma.
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { candidatosDeFonte, eventosDasFontesDaCasa, importarDaFonte, mesmoEvento, ONDE, NOME_PLATAFORMA, Plataforma } from '../../lib/parceiro/fontesIngresso';
import { candidatosDeFesta, fotosDoPost, marcarPostIg, PostIg, ultimosPosts } from '../../lib/parceiro/instagram';
import FlyerGrande from './FlyerGrande';
import { CoresParceiro, TIPO } from './tema';

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const quando = (data?: string | null, hora?: string | null) => {
  if (!data) return 'Falta a data';
  const [a, m, d] = data.split('-').map(Number);
  return `${DIAS[new Date(a, m - 1, d).getDay()]} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}${hora ? ` · ${hora.replace(':00', 'h').replace(':', 'h')}` : ''}`;
};
const plataformaDe = (id: string): Plataforma => (id.startsWith('sympla:') ? 'sympla' : 'shotgun');

export default function CartaoFestasDosIngressos({ localId, c, recarregar }: { localId?: string; c: CoresParceiro; recarregar?: number }) {
  const router = useRouter();
  const [posts, setPosts] = useState<PostIg[] | null>(null);
  const [trabalhando, setTrabalhando] = useState<string | null>(null);
  const [todos, setTodos] = useState(false); // mostra um cartão grande por vez
  const vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);

  const carregar = useCallback(async () => {
    if (!localId) return;
    try {
      const r = await eventosDasFontesDaCasa(localId);
      if (vivo.current) setPosts(r.posts);
    } catch { if (vivo.current) setPosts([]); }
  }, [localId]);
  useEffect(() => { void carregar(); }, [carregar, recarregar]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (e) => { if (e === 'active') void carregar(); });
    return () => sub.remove();
  }, [carregar]);

  if (!localId || !posts) return null;
  const lista = candidatosDeFonte(posts);
  if (!lista.length) return null;

  // 17/12/2026: o mesmo evento em outro lugar (Sympla/Shotgun ou Instagram) sai junto, para não subir duas vezes.
  const iguais = (p: PostIg) => [
    ...posts.filter((x) => x.id !== p.id && (x.status || 'novo') === 'novo' && mesmoEvento(x, p)),
    ...candidatosDeFesta(ultimosPosts(localId)?.posts || []).filter((x) => mesmoEvento(x, p)),
  ];
  const tirar = (id: string, status: 'subido' | 'ignorado') => {
    const p = posts.find((x) => x.id === id);
    const junto = status === 'subido' && p ? iguais(p).map((x) => x.id) : [];
    setPosts((ant) => (ant || []).map((x) => (x.id === id || junto.includes(x.id) ? { ...x, status } : x)));
    for (const x of [id, ...junto]) void marcarPostIg(localId, x, status, status === 'subido' ? 'festa' : null, null).catch(() => {});
  };
  const publicar = async (p: PostIg) => {
    setTrabalhando(p.id);
    try {
      const imp = await importarDaFonte(localId, p.id);
      for (const x of iguais(p)) void marcarPostIg(localId, x.id, 'subido', 'festa', null).catch(() => {});
      router.push({ pathname: '/parceiro/festa-editar', params: { igFoto: imp.url, igTitulo: imp.sugestoes.titulo || p.sugestoes?.titulo || '', igDesc: imp.sugestoes.descricao || '', igData: imp.sugestoes.data || '', igHora: imp.sugestoes.hora || '', igPost: p.id, igLink: imp.link || p.link || '' } } as any);
    } catch (e: any) { Alert.alert('Ingressos', e?.message || 'Não deu agora. Tente de novo.'); }
    finally { if (vivo.current) setTrabalhando(null); }
  };

  const plataformas = Array.from(new Set(lista.map((p) => NOME_PLATAFORMA[plataformaDe(p.id)])));
  return (
    <View style={{ marginBottom: 12 }}>
      <View style={s.cab}>
        <Feather name="tag" size={16} color="#C13584" />
        <Text style={[TIPO.textoForte, { color: c.texto, flex: 1 }]}>
          {lista.length === 1 ? 'Achamos esta festa' : `Achamos ${lista.length} festas`} no {plataformas.join(' e ')}
        </Text>
      </View>
      <View style={{ gap: 12 }}>
        {(todos ? lista.slice(0, 5) : lista.slice(0, 1)).map((p) => (
          <View key={p.id} style={[s.cartao, { backgroundColor: c.bloco, borderColor: c.separador }]}>
            {p.imagem ? <FlyerGrande fotos={fotosDoPost(p)} corTexto={c.texto} /> : <View style={[s.semImg, { backgroundColor: c.separador }]}><Feather name="image" size={26} color={c.secundario} /></View>}
            <View style={{ gap: 3 }}>
              <Text style={[TIPO.textoForte, { color: c.texto }]} numberOfLines={2}>{p.sugestoes?.titulo || 'Evento'}</Text>
              <Text style={[TIPO.detalhe, { color: p.sugestoes?.data ? c.verde : '#A86A00', fontWeight: '700' }]}>{quando(p.sugestoes?.data, p.sugestoes?.hora)}</Text>
              <Text style={[TIPO.legenda, { color: c.secundario }]}>{NOME_PLATAFORMA[plataformaDe(p.id)]}. Você confere antes de publicar.</Text>
              {iguais(p).length > 0 && (
                <Text style={[TIPO.legenda, { color: c.texto }]}>Também está no {Array.from(new Set(iguais(p).map((x) => ONDE(x.id)))).join(' e ')}. Sobe uma vez só, com o link do ingresso.</Text>
              )}
            </View>
            <TouchableOpacity style={s.botao} disabled={!!trabalhando} onPress={() => void publicar(p)} accessibilityRole="button" accessibilityLabel={`Publicar ${p.sugestoes?.titulo || 'evento'}`}>
              {trabalhando === p.id ? <ActivityIndicator color="#FFF" /> : <Text style={s.botaoTxt}>Publicar</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={s.mais} disabled={!!trabalhando} onPress={() => tirar(p.id, 'ignorado')} accessibilityRole="button" accessibilityLabel="Não é para o app">
              <Text style={[TIPO.detalhe, { color: c.secundario }]}>Não é festa</Text>
            </TouchableOpacity>
          </View>
        ))}
        {!todos && lista.length > 1 && (
          <TouchableOpacity onPress={() => setTodos(true)} style={s.mais} accessibilityRole="button">
            <Text style={[TIPO.textoForte, { color: '#C13584' }]}>Mostrar mais {Math.min(lista.length, 5) - 1}</Text>
          </TouchableOpacity>
        )}
        {todos && lista.length > 5 ? <Text style={[TIPO.legenda, { color: c.secundario }]}>Mais {lista.length - 5} depois que você resolver estas.</Text> : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  cab: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  cartao: { borderWidth: 1, borderRadius: 20, padding: 12, gap: 12 },
  semImg: { width: '100%', aspectRatio: 16 / 9, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  mais: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  botao: { minHeight: 48, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: '#C13584' },
  botaoTxt: { color: '#FFF', fontWeight: '800', fontSize: 13.5 },
});
