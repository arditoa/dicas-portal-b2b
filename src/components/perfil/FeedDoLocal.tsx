// 18/12/2026 — Feed do perfil do local, com abas (a barra de abas fica presa no topo ao rolar: a página usa
// stickyHeaderIndices). Abas por tipo de casa:
//   bar = Agenda · Fotos e vídeos; festa = Festas · Fotos e vídeos; loja com catálogo = Produtos · Fotos e vídeos;
//   turismo = Roteiros · Fotos e vídeos; artista = Shows · Fotos e vídeos; serviços e saúde = só Fotos e vídeos.
// Posts fixos (locais.fixados, migração 196) no topo da 1ª aba, com alfinete. No bar: fixos → festa de HOJE → resto.
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Pressable, Share, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { ItemAgenda, proximasFestas, rotuloDoItem, semanaDaCasa } from '../../lib/agendaDaCasa';
import { marcar } from '../../lib/euVou';
import { linkDaFesta, linkDoBar } from '../../lib/linkFesta';
import { CfgReserva, configsDeReserva, minhasReservas, podeReservarNoDia, StatusReserva } from '../../lib/reservaDia';
import { tituloBonito } from '../../lib/nomeBonito';
import { supabase } from '../../lib/supabase';
import BotaoReservar from '../BotaoReservar';
import ZoomImagem from '../ZoomImagem';
import { CORES_PERFIL as C } from './cores';
import FolhaAtalho from './FolhaAtalho';

export type TipoPerfil = 'bar' | 'festa' | 'loja' | 'servico' | 'saude' | 'turismo' | 'artista';
export type Aba = 'agenda' | 'festas' | 'produtos' | 'roteiros' | 'shows' | 'quem' | 'fotos';
export type Midia = { url: string; video: boolean; capa?: string | null };

const NOME_ABA: Record<Aba, string> = { agenda: 'Agenda', festas: 'Festas', produtos: 'Produtos', roteiros: 'Roteiros', shows: 'Shows', quem: 'Quem está aqui', fotos: 'Fotos e vídeos' };

/** Primeira aba de cada tipo (null = só Fotos e vídeos). Loja só tem Produtos com catálogo.
 *  18/12/2026 (ajuste): casas com check-in ganham a aba "Quem está aqui" no meio (Agenda · Quem está aqui · Fotos). */
export function abasDoPerfil(tipo: TipoPerfil, temCatalogo: boolean, comCheckin = false): Aba[] {
  const primeira: Aba | null = tipo === 'bar' ? 'agenda' : tipo === 'festa' ? 'festas' : tipo === 'loja' ? (temCatalogo ? 'produtos' : null)
    : tipo === 'turismo' ? 'roteiros' : tipo === 'artista' ? 'shows' : null;
  if (comCheckin) return primeira ? [primeira, 'quem', 'fotos'] : ['quem', 'fotos'];
  return primeira ? [primeira, 'fotos'] : ['fotos'];
}

export function AbasFeed({ abas, aba, aoMudar, quemAoVivo }: { abas: Aba[]; aba: Aba; aoMudar: (a: Aba) => void; quemAoVivo?: boolean }) {
  // com 3 abas: rótulos curtos ("Fotos") e sem ícone, para caber o "Quem está aqui" com a etiqueta EM BREVE
  const tres = abas.length >= 3;
  return (
    <View style={s.abas} accessibilityRole="tablist">
      {abas.map((a) => {
        const on = a === aba;
        const nome = a === 'fotos' && tres ? 'Fotos' : NOME_ABA[a];
        return (
          <Pressable key={a} onPress={() => aoMudar(a)} style={[s.aba, tres && s.abaTres, on && s.abaOn]} accessibilityRole="tab" accessibilityState={{ selected: on }}
            accessibilityLabel={a === 'quem' && !quemAoVivo ? 'Quem está aqui, em breve' : nome}>
            {!tres && <Feather name={a === 'fotos' ? 'grid' : a === 'produtos' ? 'shopping-bag' : a === 'roteiros' ? 'map' : a === 'shows' ? 'mic' : 'calendar'} size={15} color={on ? C.texto : C.fraco} />}
            {/* 18/12 (Andrea): 3 abas do mesmo tamanho, texto centralizado; o "EM BREVE" fica pequeno, embaixo do nome.
                Parte 2: quando o recurso for ligado, vira um contador rosa com o número de visíveis. */}
            <View style={s.abaMiolo}>
              <Text style={[s.abaTxt, on && { color: C.texto }]} numberOfLines={1}>{nome}</Text>
              {a === 'quem' && <Text style={[s.emBreveTxt, quemAoVivo && { color: C.verde }]}>{quemAoVivo ? 'AO VIVO' : 'EM BREVE'}</Text>}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

type Produto = { id: string; nome: string; preco: number | null; foto_url: string | null; link_compra: string | null };
type Pacote = { id: string; nome: string; preco_de: number | null; foto_url: string | null };
const reais = (n: number | null) => (n == null ? null : `R$ ${Number(n).toFixed(2).replace('.', ',')}`);

export function ConteudoFeed({
  aba, primeira, localId, nomeCasa, tipo, fixados, midias, site, userId, pedirLogin, aoAbrirVideo, quem, primeiroQuadradoFotos,
}: {
  aba: Aba;
  /** a 1ª aba (onde ficam os fixos) */
  primeira: Aba;
  localId: string;
  nomeCasa: string;
  tipo: TipoPerfil;
  fixados: Midia[];
  /** fotos e vídeo da casa (sem os fixos) */
  midias: Midia[];
  site: string | null;
  userId: string | null;
  pedirLogin: () => void;
  aoAbrirVideo: (url: string) => void;
  /** conteúdo da aba "Quem está aqui" */
  quem?: React.ReactNode;
  /** 1º quadrado da aba Fotos (ex.: "Sua foto · Guarde e envie para a casa"), no tamanho da célula */
  primeiroQuadradoFotos?: (tamanho: { largura: number; altura: number }) => React.ReactNode;
}) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const lado3 = Math.floor((width - 32 - 8) / 3);
  const lado2 = Math.floor((width - 32 - 10) / 2);
  const [itens, setItens] = useState<ItemAgenda[] | null>(null);
  const [produtos, setProdutos] = useState<Produto[] | null>(null);
  const [pacotes, setPacotes] = useState<Pacote[] | null>(null);
  const [zoom, setZoom] = useState<string | null>(null);
  const [aberto, setAberto] = useState<ItemAgenda | null>(null);
  const [cfg, setCfg] = useState<CfgReserva | null>(null);
  const [reservado, setReservado] = useState<Record<string, StatusReserva>>({});
  const [vou, setVou] = useState<Set<string>>(new Set());

  useEffect(() => {
    let vivo = true;
    if (aba === 'agenda' && itens === null) {
      void semanaDaCasa(localId).then((x) => vivo && setItens(x), () => vivo && setItens([]));
      void configsDeReserva([localId]).then((m) => vivo && setCfg(m[localId] || null));
    }
    if ((aba === 'festas' || aba === 'shows') && itens === null) void proximasFestas(localId).then((x) => vivo && setItens(x), () => vivo && setItens([]));
    if (aba === 'produtos' && produtos === null) {
      (supabase.from('produtos_catalogo') as any).select('id, nome, preco, foto_url, link_compra').eq('local_id', localId).eq('ativo', true).is('secao', null).order('ordem').limit(60)
        .then(({ data }: any) => vivo && setProdutos((data as Produto[]) || []), () => vivo && setProdutos([]));
    }
    if (aba === 'roteiros' && pacotes === null) {
      (supabase.from('pacotes_turismo') as any).select('id, nome, preco_de, foto_url').eq('local_id', localId).eq('ativo', true).order('ordem').limit(60)
        .then(({ data }: any) => vivo && setPacotes((data as Pacote[]) || []), () => vivo && setPacotes([]));
    }
    return () => { vivo = false; };
  }, [aba, localId, itens, produtos, pacotes]);
  useEffect(() => { void minhasReservas(userId, [localId]).then(setReservado); }, [userId, localId]);
  // Saiu da tela (ex.: Reservar pelo app abriu a reserva): fecha a folha do dia, para ela não ficar por cima.
  useFocusEffect(useCallback(() => () => setAberto(null), []));

  const abrirMidia = (m: Midia) => (m.video ? aoAbrirVideo(m.url) : setZoom(m.url));

  const celulaMidia = (m: Midia, fixo: boolean, i: number) => (
    <Pressable key={`${fixo ? 'f' : 'm'}-${m.url}`} onPress={() => abrirMidia(m)} style={[s.celula, { width: lado3, height: lado3 * 1.25 }]}
      accessibilityRole="imagebutton" accessibilityLabel={`${m.video ? 'Vídeo' : `Foto ${i + 1}`}${fixo ? ', fixado no topo' : ''}. ${m.video ? 'Assistir' : 'Ampliar'}`}>
      {(m.video ? m.capa : m.url) ? <Image source={{ uri: (m.video ? m.capa : m.url)! }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
      {m.video && <View style={s.play}><Feather name="play" size={18} color="#FFF" /></View>}
      {fixo && <View style={s.alfinete}><Feather name="paperclip" size={12} color="#FFF" /></View>}
    </Pressable>
  );
  const fixosAqui = aba === primeira ? fixados : [];

  const euVou = async (i: ItemAgenda) => {
    if (!userId) return pedirLogin();
    try {
      await marcar(i.tipo === 'festa' ? { evento: i.id } : { agenda: i.id, data: i.data });
      setVou((v) => new Set(v).add(i.chave));
    } catch (e: any) {
      Alert.alert('Eu vou', e?.message || 'Não deu agora. Tente de novo.');
    }
  };

  let corpo: React.ReactNode = null;
  if (aba === 'agenda' || aba === 'festas' || aba === 'shows') {
    if (itens === null) corpo = <ActivityIndicator color={C.rosa} style={{ marginTop: 24 }} />;
    else {
      // bar: festa de HOJE logo depois dos fixos; depois o resto (já vem em ordem de data)
      const lista = aba === 'agenda' ? [...itens.filter((i) => i.hoje && i.tipo === 'festa'), ...itens.filter((i) => !(i.hoje && i.tipo === 'festa'))] : itens;
      corpo = (
        <>
          {(fixosAqui.length > 0 || lista.length > 0) && (
            <View style={s.grade}>
              {fixosAqui.map((m, i) => celulaMidia(m, true, i))}
              {lista.map((i) => (
                <Pressable key={i.chave} style={{ width: lado3 }} onPress={() => (i.tipo === 'festa' ? router.push(`/evento/${i.id}` as any) : setAberto(i))}
                  accessibilityRole="button" accessibilityLabel={`${i.titulo}, ${rotuloDoItem(i)}`}>
                  <View style={[s.celula, { width: lado3, height: lado3 * 1.25 }]}>
                    {i.foto ? <Image source={{ uri: i.foto }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                      : <View style={s.semFlyer}><Feather name={i.tipo === 'festa' ? 'music' : 'calendar'} size={20} color={C.rosa} /><Text style={s.semFlyerTxt} numberOfLines={3}>{tituloBonito(i.titulo)}</Text></View>}
                  </View>
                  <Text style={[s.quando, i.hoje && { color: C.rosa }]} numberOfLines={1}>{rotuloDoItem(i)}</Text>
                  <Text style={s.nomeItem} numberOfLines={1}>{tituloBonito(i.titulo)}</Text>
                </Pressable>
              ))}
            </View>
          )}
          {lista.length === 0 && <Text style={s.vazio}>{aba === 'agenda' ? 'Nenhuma data esta semana' : aba === 'shows' ? 'Nenhum show marcado' : 'Nenhuma festa marcada'}</Text>}
        </>
      );
    }
  } else if (aba === 'produtos') {
    corpo = produtos === null ? <ActivityIndicator color={C.rosa} style={{ marginTop: 24 }} /> : (
      <>
        {fixosAqui.length > 0 && <View style={[s.grade, { marginBottom: 10 }]}>{fixosAqui.map((m, i) => celulaMidia(m, true, i))}</View>}
        <View style={[s.grade, { gap: 10 }]}>
          {produtos.map((p) => {
            const link = p.link_compra || site;
            return (
              <Pressable key={p.id} style={{ width: lado2 }} disabled={!link} onPress={() => link && void Linking.openURL(link)} accessibilityRole={link ? 'link' : undefined} accessibilityLabel={[p.nome, reais(p.preco)].filter(Boolean).join(', ')}>
                <View style={[s.celula, { width: lado2, height: lado2 }]}>
                  {p.foto_url ? <Image source={{ uri: p.foto_url }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <View style={s.semFlyer}><Feather name="shopping-bag" size={22} color={C.rosa} /></View>}
                </View>
                <Text style={s.nomeItem} numberOfLines={2}>{p.nome}</Text>
                {p.preco != null && <Text style={s.preco}>{reais(p.preco)}</Text>}
              </Pressable>
            );
          })}
        </View>
        {produtos.length === 0 && <Text style={s.vazio}>Nenhum produto no catálogo ainda</Text>}
      </>
    );
  } else if (aba === 'roteiros') {
    corpo = pacotes === null ? <ActivityIndicator color={C.rosa} style={{ marginTop: 24 }} /> : (
      <>
        {fixosAqui.length > 0 && <View style={[s.grade, { marginBottom: 10 }]}>{fixosAqui.map((m, i) => celulaMidia(m, true, i))}</View>}
        <View style={[s.grade, { gap: 10 }]}>
          {pacotes.map((p) => (
            <Pressable key={p.id} style={{ width: lado2 }} onPress={() => router.push('/pacotes' as any)} accessibilityRole="button" accessibilityLabel={`${p.nome}. Ver pacotes`}>
              <View style={[s.celula, { width: lado2, height: lado2 }]}>
                {p.foto_url ? <Image source={{ uri: p.foto_url }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <View style={s.semFlyer}><Feather name="map" size={22} color={C.rosa} /></View>}
              </View>
              <Text style={s.nomeItem} numberOfLines={2}>{p.nome}</Text>
              {p.preco_de != null && <Text style={s.preco}>a partir de {reais(p.preco_de)}</Text>}
            </Pressable>
          ))}
        </View>
        {pacotes.length === 0 && <Text style={s.vazio}>Nenhum roteiro ainda</Text>}
      </>
    );
  } else if (aba === 'quem') {
    corpo = quem ?? null;
  } else {
    const todas = [...fixosAqui.map((m) => ({ m, fixo: true })), ...midias.map((m) => ({ m, fixo: false }))];
    const primeiro = primeiroQuadradoFotos?.({ largura: lado3, altura: Math.round(lado3 * 1.25) }) ?? null;
    corpo = todas.length || primeiro
      ? <View style={s.grade}>{primeiro}{todas.map((x, i) => celulaMidia(x.m, x.fixo, i))}</View>
      : <Text style={s.vazio}>Nenhuma foto ainda</Text>;
  }

  // Folha do dia da agenda do bar: flyer grande, dia/hora, Eu vou · Reservar · Compartilhar.
  const podeReservar = !!aberto && !(aberto.ingresso && /^https?:/i.test(aberto.ingresso)) && podeReservarNoDia(cfg, aberto.data);
  return (
    <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
      {corpo}
      <ZoomImagem uri={zoom} aoFechar={() => setZoom(null)} />
      <FolhaAtalho
        itens={aberto ? [{ chave: 'dia', titulo: tituloBonito(aberto.titulo), curto: '', icone: 'calendar', cor: C.roxo, assinatura: '' }] : []}
        indice={aberto ? 0 : null}
        aoMudar={() => {}}
        aoFechar={() => setAberto(null)}
        conteudo={() => aberto && (
          <View>
            {!!aberto.foto && (
              <Pressable onPress={() => setZoom(aberto.foto)} accessibilityRole="imagebutton" accessibilityLabel="Ampliar o flyer">
                <Image source={{ uri: aberto.foto }} style={[s.flyerGrande, { width: width - 32, height: (width - 32) * 1.25 }]} resizeMode="cover" />
              </Pressable>
            )}
            <Text style={[s.quandoGrande, aberto.hoje && { color: C.rosa }]}>{rotuloDoItem(aberto)}{!aberto.hoje && aberto.hora ? ` · ${aberto.hora}` : ''}</Text>
            <Text style={s.nomeGrande}>{nomeCasa}</Text>
            <View style={s.acoes}>
              <Pressable onPress={() => void euVou(aberto)} disabled={vou.has(aberto.chave)} style={[s.acao, vou.has(aberto.chave) && { backgroundColor: C.rosa, borderColor: C.rosa }]} accessibilityRole="button" accessibilityLabel={vou.has(aberto.chave) ? 'Você marcou que vai' : 'Eu vou'}>
                <Feather name={vou.has(aberto.chave) ? 'check' : 'user-plus'} size={15} color="#FFF" />
                <Text style={s.acaoTxt}>{vou.has(aberto.chave) ? 'Vou!' : 'Eu vou'}</Text>
              </Pressable>
              <Pressable onPress={() => void Share.share({ message: `${tituloBonito(aberto.titulo)} · ${nomeCasa} — ${rotuloDoItem(aberto).toLowerCase()}. Vi no app Dicas LGBT+ 🏳️‍🌈\n${aberto.tipo === 'festa' ? linkDaFesta(aberto.id) : linkDoBar(localId, aberto.data)}` }).catch(() => {})}
                style={s.acao} accessibilityRole="button" accessibilityLabel="Compartilhar">
                <Feather name="share-2" size={15} color="#FFF" />
                <Text style={s.acaoTxt}>Compartilhar</Text>
              </Pressable>
            </View>
            {podeReservar && <BotaoReservar localId={localId} data={aberto.data} cfg={cfg!} status={reservado[`${localId}:${aberto.data}`]} titulo={aberto.titulo} cor={C.rosa} />}
          </View>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  abas: { flexDirection: 'row', backgroundColor: C.fundo, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.borda, paddingHorizontal: 16 },
  aba: { flex: 1, minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  abaOn: { borderBottomColor: C.rosa },
  abaTxt: { color: C.fraco, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  abaTres: { minHeight: 52 },
  abaMiolo: { alignItems: 'center', justifyContent: 'center', flexShrink: 1 },
  emBreveTxt: { color: C.amarelo, fontSize: 9, fontWeight: '900', letterSpacing: 0.8, marginTop: 2 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, rowGap: 10 },
  celula: { borderRadius: 10, overflow: 'hidden', backgroundColor: C.cartao, alignItems: 'center', justifyContent: 'center' },
  play: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  alfinete: { position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  semFlyer: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 8 },
  semFlyerTxt: { color: C.texto, fontSize: 12, fontWeight: '700', textAlign: 'center' },
  quando: { color: C.detalhe, fontSize: 11, fontWeight: '800', letterSpacing: 0.3, marginTop: 6 },
  nomeItem: { color: C.texto, fontSize: 13, fontWeight: '700', marginTop: 2 },
  preco: { color: C.texto, fontSize: 13, fontWeight: '800', marginTop: 2 },
  vazio: { color: C.detalhe, fontSize: 14, textAlign: 'center', paddingVertical: 28 },
  flyerGrande: { borderRadius: 16, backgroundColor: C.cartao },
  quandoGrande: { color: C.detalhe, fontSize: 13, fontWeight: '800', letterSpacing: 0.4, marginTop: 12 },
  nomeGrande: { color: C.texto, fontSize: 15, fontWeight: '600', marginTop: 2 },
  acoes: { flexDirection: 'row', gap: 8, marginTop: 14 },
  acao: { flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  acaoTxt: { color: '#FFF', fontSize: 14, fontWeight: '800' },
});
