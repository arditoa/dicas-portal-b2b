// 14/12/2026 — Início do parceiro: "Achamos esta festa no Shotgun/Sympla". Só aparece se a casa conectou uma dessas fontes.
// Mesma ideia do cartão do Instagram: flyer, nome, data e hora já vêm da plataforma, e a casa só toca em "Publicar" (abre a festa
// preenchida, com o link do ingresso, para conferir e salvar). Nada é publicado sem o toque. Cria uma festa; não mexe na plataforma.
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { candidatosDeFonte, eventosDasFontes, fontesDaCasa, importarDaFonte, NOME_PLATAFORMA, Plataforma } from '../../lib/parceiro/fontesIngresso';
import { marcarPostIg, PostIg } from '../../lib/parceiro/instagram';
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
  const vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);

  const carregar = useCallback(async () => {
    if (!localId) return;
    try {
      const f = await fontesDaCasa(localId);
      if (!f.length) { if (vivo.current) setPosts([]); return; }
      const r = await eventosDasFontes(localId);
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

  const tirar = (id: string, status: 'subido' | 'ignorado') => {
    setPosts((ant) => (ant || []).map((p) => (p.id === id ? { ...p, status } : p)));
    void marcarPostIg(localId, id, status, status === 'subido' ? 'festa' : null, null).catch(() => {});
  };
  const publicar = async (p: PostIg) => {
    setTrabalhando(p.id);
    try {
      const imp = await importarDaFonte(localId, p.id);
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
      {lista.slice(0, 3).map((p) => (
        <View key={p.id} style={[s.cartao, { backgroundColor: c.bloco, borderColor: c.separador }]}>
          {p.imagem ? <Image source={{ uri: p.imagem }} style={s.img} resizeMode="cover" /> : <View style={[s.img, { alignItems: 'center', justifyContent: 'center', backgroundColor: c.separador }]}><Feather name="image" size={22} color={c.secundario} /></View>}
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[TIPO.textoForte, { color: c.texto }]} numberOfLines={2}>{p.sugestoes?.titulo || 'Evento'}</Text>
            <Text style={[TIPO.legenda, { color: c.secundario }]}>{quando(p.sugestoes?.data, p.sugestoes?.hora)} · {NOME_PLATAFORMA[plataformaDe(p.id)]}</Text>
            <View style={s.botoes}>
              <TouchableOpacity style={[s.botao, { backgroundColor: '#C13584' }]} disabled={!!trabalhando} onPress={() => void publicar(p)} accessibilityRole="button" accessibilityLabel={`Publicar ${p.sugestoes?.titulo || 'evento'}`}>
                {trabalhando === p.id ? <ActivityIndicator color="#FFF" /> : <Text style={s.botaoTxt}>Publicar</Text>}
              </TouchableOpacity>
              <TouchableOpacity style={[s.botao, { borderWidth: 1, borderColor: c.separador }]} onPress={() => tirar(p.id, 'ignorado')} accessibilityRole="button" accessibilityLabel="Não é para o app">
                <Text style={[s.botaoTxt, { color: c.texto }]}>Não é festa</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      ))}
      {lista.length > 3 ? <Text style={[TIPO.legenda, { color: c.secundario, marginTop: 4 }]}>Mais {lista.length - 3} depois que você resolver estas.</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  cab: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  cartao: { flexDirection: 'row', gap: 12, borderWidth: 1, borderRadius: 16, padding: 10, marginBottom: 8 },
  img: { width: 84, height: 110, borderRadius: 10, backgroundColor: '#E5E5EA' },
  botoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  botao: { minHeight: 40, borderRadius: 999, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  botaoTxt: { color: '#FFF', fontWeight: '800', fontSize: 13.5 },
});
