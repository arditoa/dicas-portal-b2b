// 18/12/2026 — conteúdo do cardápio (atalhos, páginas em foto, itens por seção), igual à tela /cardapio/[id].
// Usado pela tela do cardápio e pela bolinha "Cardápio" da página da casa (FolhaAtalho), sem mudar o visual.
import { Feather } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { supabase } from '../lib/supabase';
import { SECOES_CARDAPIO } from '../lib/parceiro/catalogo';
import ZoomImagem from './ZoomImagem';

type ItemC = { id: string; nome: string; descricao: string | null; preco: number | null; foto_url: string | null; secao: string | null };
const reais = (n: number | null) => (n == null ? null : `R$ ${n.toFixed(2).replace('.', ',')}`);

/** margem = espaço dos dois lados (a largura das páginas é a tela menos 2× margem). */
export default function CardapioConteudo({ localId, aoNome, margem = 16 }: { localId: string; aoNome?: (nome: string) => void; margem?: number }) {
  const [url, setUrl] = useState<string | null>(null);
  const [pdf, setPdf] = useState<string | null>(null);
  const [itens, setItens] = useState<ItemC[] | null>(null);
  const [foto, setFoto] = useState<string | null>(null);
  const [secao, setSecao] = useState<string | null>(null);
  const [paginas, setPaginas] = useState<{ uri: string; r: number }[]>([]);
  const { width: larguraTela } = useWindowDimensions();
  const largura = larguraTela - margem * 2;

  useEffect(() => {
    if (!localId) return;
    (async () => {
      const [l, it] = await Promise.all([
        (supabase.from('locais') as any).select('nome, cardapio_url, cardapio_pdf_url').eq('id', localId).maybeSingle(),
        (supabase.from('produtos_catalogo') as any).select('id, nome, descricao, preco, foto_url, secao').eq('local_id', localId).eq('ativo', true).not('secao', 'is', null).order('ordem'),
      ]);
      aoNome?.(l.data?.nome || '');
      setUrl(l.data?.cardapio_url || null);
      setPdf(l.data?.cardapio_pdf_url || null);
      setItens((it.data as ItemC[]) || []);
      const f = await (supabase.from('locais') as any).select('cardapio_fotos').eq('id', localId).maybeSingle();
      const lista: string[] = (!f.error && f.data?.cardapio_fotos) || [];
      const comTamanho = await Promise.all(lista.map((uri) => new Promise<{ uri: string; r: number }>((ok) =>
        Image.getSize(uri, (w, h) => ok({ uri, r: h / w }), () => ok({ uri, r: 0.7 })))));
      setPaginas(comTamanho);
    })().catch(() => setItens([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localId]);

  const secoes = SECOES_CARDAPIO.filter((s) => (itens || []).some((i) => (i.secao || 'Outros') === s))
    .concat([...new Set((itens || []).map((i) => i.secao || 'Outros'))].filter((s) => !SECOES_CARDAPIO.includes(s)));
  const visiveis = secao ? secoes.filter((s) => s === secao) : secoes;

  if (itens === null) return <ActivityIndicator color="#E1306C" style={{ marginTop: 40 }} />;
  return (
    <View>
      {(!!pdf || !!url) && (
        <View style={st.atalhos}>
          {!!pdf && <TouchableOpacity style={st.atalho} onPress={() => void Linking.openURL(pdf)} accessibilityRole="link"><Feather name="file-text" size={15} color="#FB923C" /><Text style={st.atalhoTxt}>Cardápio em PDF</Text></TouchableOpacity>}
          {!!url && <TouchableOpacity style={st.atalho} onPress={() => void Linking.openURL(url)} accessibilityRole="link"><Feather name="external-link" size={15} color="#FB923C" /><Text style={st.atalhoTxt}>Cardápio digital</Text></TouchableOpacity>}
        </View>
      )}
      {secoes.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }} style={{ marginBottom: 6 }}>
          {[null, ...secoes].map((s) => (
            <TouchableOpacity key={s || 'todas'} onPress={() => setSecao(s)} style={[st.chip, secao === s && st.chipAtivo]} accessibilityRole="button" accessibilityState={{ selected: secao === s }}>
              <Text style={[st.chipTxt, secao === s && { color: '#FFF' }]}>{s || 'Tudo'}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
      {paginas.map((p, i) => (
        <TouchableOpacity key={p.uri} onPress={() => setFoto(p.uri)} activeOpacity={0.95} style={{ marginBottom: 12 }} accessibilityLabel={`Cardápio, página ${i + 1}. Toque para ampliar`}>
          <Image source={{ uri: p.uri }} style={{ width: largura, height: largura * p.r, borderRadius: 12, backgroundColor: '#161520' }} resizeMode="contain" />
        </TouchableOpacity>
      ))}
      {itens.length === 0 && !pdf && !url && paginas.length === 0 && <Text style={st.vazio}>Esta casa ainda não colocou o cardápio.</Text>}
      {visiveis.map((s) => (
        <View key={s}>
          <Text style={st.secao}>{s}</Text>
          {(itens || []).filter((i) => (i.secao || 'Outros') === s).map((i) => (
            <View key={i.id} style={st.item}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={st.nome}>{i.nome}</Text>
                {!!i.descricao && <Text style={st.desc} numberOfLines={3}>{i.descricao}</Text>}
                {i.preco != null && <Text style={st.preco}>{reais(i.preco)}</Text>}
              </View>
              {!!i.foto_url && (
                <TouchableOpacity onPress={() => setFoto(i.foto_url)} activeOpacity={0.9} accessibilityLabel={`Foto de ${i.nome}`}>
                  <Image source={{ uri: i.foto_url }} style={st.foto} />
                </TouchableOpacity>
              )}
            </View>
          ))}
        </View>
      ))}
      <Text style={st.aviso}>Preços e itens informados pela casa. Confira no local.</Text>
      <ZoomImagem uri={foto} aoFechar={() => setFoto(null)} />
    </View>
  );
}

const st = StyleSheet.create({
  atalhos: { flexDirection: 'row', gap: 8, marginBottom: 10, flexWrap: 'wrap' },
  atalho: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FB923C14', borderColor: '#FB923C55', borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9 },
  atalhoTxt: { color: '#FFF', fontSize: 13, fontWeight: '700' },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: '#161520', borderWidth: 1, borderColor: '#232230' },
  chipAtivo: { backgroundColor: '#E1306C', borderColor: '#E1306C' },
  chipTxt: { color: 'rgba(255,255,255,0.75)', fontSize: 13, fontWeight: '700' },
  secao: { color: '#FFF', fontSize: 17, fontWeight: '800', marginTop: 18, marginBottom: 4 },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#1E1D29' },
  nome: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  desc: { color: 'rgba(255,255,255,0.6)', fontSize: 13, lineHeight: 18, marginTop: 3 },
  preco: { color: '#FFF', fontSize: 14, fontWeight: '800', marginTop: 6 },
  foto: { width: 88, height: 88, borderRadius: 12, backgroundColor: '#161520' },
  vazio: { color: 'rgba(255,255,255,0.6)', textAlign: 'center', marginTop: 40 },
  aviso: { color: 'rgba(255,255,255,0.4)', fontSize: 11, textAlign: 'center', marginTop: 24 },
});
