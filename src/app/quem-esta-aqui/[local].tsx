// 26/12/2026 — "Quem está aqui agora" (fase 2a, migração 198): ligar o Modo visível, ver quem também está visível na casa,
// acenar (👋), conexão quando os dois acenam, conversa, bloquear/denunciar e "Sumir agora".
// Ninguém vê nome, idade ou perfil: só foto (se a pessoa quiser), a vibe da noite e "em N". Tudo some às 6h.
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import TopoApp from '../../components/TopoApp';
import BotaoPrincipal from '../../components/publico/BotaoPrincipal';
import { CORES_PERFIL as C } from '../../components/perfil/cores';
import { useAuth } from '../../lib/authContext';
import { supabase } from '../../lib/supabase';
import {
  acenar, bloquear, chegouAgora, denunciar, FotoModo, ligar, listar, minhaFoto, MOTIVOS, novidades, Pessoa, Status, statusDaCasa, subirFoto, sumirAgora, Vibe, vibeDe, VIBES,
} from '../../lib/quemEstaAqui';

const DEGRADES: [string, string][] = [['#F0498F', '#8B5CF6'], ['#8B5CF6', '#22D3EE'], ['#F59E0B', '#F0498F'], ['#34D399', '#8B5CF6'], ['#6366F1', '#F0498F']];
const corDe = (id: string) => DEGRADES[id.split('').reduce((n, ch) => n + ch.charCodeAt(0), 0) % DEGRADES.length];

function Avatar({ id, emoji, tamanho, raio = 12 }: { id: string; emoji: string; tamanho: { w: number; h: number }; raio?: number }) {
  const [a, b] = corDe(id);
  return (
    <View style={{ width: tamanho.w, height: tamanho.h, borderRadius: raio, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      <Svg style={StyleSheet.absoluteFill} width={tamanho.w} height={tamanho.h}>
        <Defs><LinearGradient id={`av${id}`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={a} /><Stop offset="1" stopColor={b} /></LinearGradient></Defs>
        <Rect x="0" y="0" width={tamanho.w} height={tamanho.h} fill={`url(#av${id})`} />
      </Svg>
      <Text style={{ fontSize: Math.round(tamanho.w * 0.32) }}>{emoji}</Text>
    </View>
  );
}

const TEXTO_ACEITE = [
  'O Match LGBT é para amizade, turma ou paquera: a sua vibe mostra o que você procura hoje.',
  'Você aparece só para quem também entrou no Match nesta casa, agora.',
  'Ninguém vê seu nome, sua idade ou seu perfil: só a foto que você escolher (ou um avatar) e a sua vibe.',
  'A pessoa só fica sabendo do seu aceno se acenar de volta. Aí abre uma conversa, que some em 24 h.',
  'Tudo some às 6h ou quando você toca em "Sumir agora". Você pode bloquear e denunciar com um toque.',
  'A casa nunca vê quem está visível. Só para maiores de 18 anos.',
];

export default function QuemEstaAqui() {
  const { local: localId } = useLocalSearchParams<{ local: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { user } = useAuth();
  const [casa, setCasa] = useState('');
  const [st, setSt] = useState<Status | null>(null);
  const [pessoas, setPessoas] = useState<Pessoa[] | null>(null);
  const [minha, setMinha] = useState<{ modo: FotoModo; url: string | null; vibe: Vibe; grupo: number } | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [conexao, setConexao] = useState<{ conexaoId: string; outro: Pessoa } | null>(null);
  const [novas, setNovas] = useState<Record<string, number>>({}); // 26/12: mensagens não lidas por conversa
  const [opcoesDe, setOpcoesDe] = useState<Pessoa | null>(null);
  const [motivoDe, setMotivoDe] = useState<Pessoa | null>(null);

  // formulário
  const [fotoModo, setFotoModo] = useState<FotoModo>('foto');
  const [fotoUri, setFotoUri] = useState<string | null>(null);
  const [vibe, setVibe] = useState<Vibe>('curtindo');
  const [grupo, setGrupo] = useState(1);
  const [aceite, setAceite] = useState(false);
  const [ligando, setLigando] = useState(false);

  const carregar = useCallback(async () => {
    if (!localId) return;
    const s = await statusDaCasa(localId);
    setSt(s);
    if (s.minha_sessao) {
      try { setPessoas(await listar(localId)); } catch { setPessoas([]); }
      void novidades().then(setNovas);
      if (!minha) {
        const { data } = await (supabase.from('visivel_sessoes') as any).select('foto_modo, foto_path, vibe, grupo').eq('id', s.minha_sessao).maybeSingle();
        if (data) setMinha({ modo: data.foto_modo, url: await minhaFoto(data.foto_path), vibe: data.vibe, grupo: data.grupo });
      }
    } else { setPessoas(null); setMinha(null); }
  }, [localId, minha]);

  useEffect(() => {
    if (!localId) return;
    (supabase.from('locais') as any).select('nome').eq('id', localId).maybeSingle().then(({ data }: any) => setCasa(data?.nome || ''), () => {});
  }, [localId]);
  // Atualiza ao abrir, ao voltar para a tela e a cada 20 s enquanto ela está aberta.
  const carregarRef = useRef(carregar);
  carregarRef.current = carregar;
  useFocusEffect(useCallback(() => {
    void carregarRef.current();
    const t = setInterval(() => void carregarRef.current(), 8000);
    return () => clearInterval(t);
  }, []));

  // 26/12/2026 (Andrea: "Tirar selfie não funciona") — mesmo caminho do FotoUpload do app parceiro, que já funciona:
  // pede a permissão certa, sem forçar a câmera frontal, e mostra o motivo real se algo falhar.
  const escolherFoto = async (camera: boolean) => {
    try {
      const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        return Alert.alert(camera ? 'Câmera' : 'Fotos', camera ? 'Libere a câmera do Dicas LGBT+ nos Ajustes do celular.' : 'Libere o acesso às fotos nos Ajustes do celular.', [
          { text: 'Agora não', style: 'cancel' },
          { text: 'Abrir Ajustes', onPress: () => { Linking.openSettings().catch(() => {}); } },
        ]);
      }
      const op: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [4, 5], quality: 0.6 };
      const r = camera ? await ImagePicker.launchCameraAsync(op) : await ImagePicker.launchImageLibraryAsync(op);
      if (!r.canceled && r.assets?.[0]?.uri) setFotoUri(r.assets[0].uri);
    } catch (e: any) {
      Alert.alert('Foto', `${camera ? 'A câmera não abriu' : 'A galeria não abriu'}: ${e?.message || 'tente de novo'}. Use a galeria ou o avatar enquanto isso.`);
    }
  };

  const ligarModo = async () => {
    if (!localId) return;
    if (fotoModo !== 'avatar' && !fotoUri) return Alert.alert('Sua foto', 'Escolha uma foto ou use o avatar.');
    if (!aceite) return Alert.alert('Antes de ligar', 'Leia e marque que você concorda.');
    setLigando(true);
    try {
      const path = fotoModo === 'avatar' ? null : await subirFoto(fotoUri as string);
      await ligar({ localId, fotoModo, fotoPath: path, vibe, grupo });
      setMinha({ modo: fotoModo, url: fotoModo === 'avatar' ? null : fotoUri, vibe, grupo });
      await carregar();
    } catch (e: any) {
      Alert.alert('Não deu para ligar', e?.message || 'Tente de novo.');
    } finally { setLigando(false); }
  };

  const sumir = () => Alert.alert('Sumir agora?', 'Você sai da lista de todo mundo na hora. As conversas abertas continuam até completar 24 h.', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Sumir agora', style: 'destructive', onPress: async () => { try { await sumirAgora(); setMinha(null); await carregar(); } catch (e: any) { Alert.alert('Sumir', e?.message); } } },
  ]);

  const tocarAcenar = async (p: Pessoa) => {
    setOcupado(p.sessao_id);
    try {
      const r = await acenar(p.sessao_id);
      if (r.status === 'conexao' && r.conexao_id) setConexao({ conexaoId: r.conexao_id, outro: p });
      await carregar();
    } catch (e: any) { Alert.alert('Aceno', e?.message || 'Não deu agora.'); } finally { setOcupado(null); }
  };

  const confirmarBloqueio = (p: Pessoa) => Alert.alert('Bloquear esta pessoa?', 'Vocês deixam de se ver aqui e em qualquer casa, para sempre. Ela não fica sabendo.', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Bloquear', style: 'destructive', onPress: async () => { try { await bloquear({ sessao: p.sessao_id }); await carregar(); } catch (e: any) { Alert.alert('Bloquear', e?.message); } } },
  ]);
  const enviarDenuncia = async (p: Pessoa, motivo: string) => {
    setMotivoDe(null);
    try { await denunciar({ sessao: p.sessao_id }, motivo); await carregar(); Alert.alert('Denúncia enviada', 'A equipe Dicas vai analisar. Esta pessoa já foi bloqueada para você.'); }
    catch (e: any) { Alert.alert('Denunciar', e?.message); }
  };

  const lado = Math.floor((width - 32 - 10) / 2);
  const alt = Math.round(lado * 1.25);

  if (!user) {
    return <Tela insets={insets}><Vazio icone="user" titulo="Entre na sua conta" texto="O Match LGBT é só para quem tem conta (18+). Entre ou crie a sua." /></Tela>;
  }
  if (!st) return <Tela insets={insets}><ActivityIndicator color={C.rosa} style={{ marginTop: 40 }} /></Tela>;
  if (!st.liberado) {
    return <Tela insets={insets}><Vazio icone="clock" titulo="Em breve nesta casa" texto="O Match LGBT ainda não foi ligado aqui." /></Tela>;
  }

  // ── Ainda não está visível: o formulário ─────────────────────────────────────────────────────────────────────
  if (!st.minha_sessao) {
    return (
      <Tela insets={insets}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 40 }}>
          {st.equipe && <View style={s.teste}><Feather name="tool" size={13} color="#1A1300" /><Text style={s.testeTxt}>Modo de teste: só a equipe Dicas vê esta tela</Text></View>}
          <Text style={s.titulo}>Match LGBT</Text>
          <Text style={s.sub}>Amizade, turma ou paquera: você escolhe a sua vibe.</Text>
          <Text style={s.sub}>{casa ? `No ${casa}` : ''}{st.visiveis ? ` · ${st.visiveis} visíveis` : ''}</Text>
          {st.visivel_em_outra && <Text style={s.aviso}>Você está visível em outra casa. Ligar aqui desliga lá.</Text>}

          <Text style={s.secao}>Como você quer aparecer</Text>
          <View style={s.opcoes}>
            {([['foto', 'Com foto', 'image'], ['so_conexao', 'Foto só depois da conexão', 'lock'], ['avatar', 'Só avatar', 'smile']] as [FotoModo, string, keyof typeof Feather.glyphMap][]).map(([k, t, ic]) => (
              <Pressable key={k} onPress={() => setFotoModo(k)} style={[s.opcao, fotoModo === k && s.opcaoOn]} accessibilityRole="radio" accessibilityState={{ selected: fotoModo === k }}>
                <Feather name={ic} size={16} color={fotoModo === k ? C.rosa : C.detalhe} />
                <Text style={[s.opcaoTxt, fotoModo === k && { color: C.texto }]}>{t}</Text>
              </Pressable>
            ))}
          </View>
          {fotoModo !== 'avatar' && (
            <View style={s.fotoLinha}>
              {fotoUri ? <Image source={{ uri: fotoUri }} style={s.fotoPrevia} /> : <View style={[s.fotoPrevia, s.fotoVazia]}><Feather name="camera" size={22} color={C.fraco} /></View>}
              <View style={{ flex: 1, gap: 8 }}>
                <Pressable onPress={() => void escolherFoto(true)} style={s.btnSec} accessibilityRole="button"><Feather name="camera" size={15} color="#FFF" /><Text style={s.btnSecTxt}>Tirar selfie</Text></Pressable>
                <Pressable onPress={() => void escolherFoto(false)} style={s.btnSec} accessibilityRole="button"><Feather name="image" size={15} color="#FFF" /><Text style={s.btnSecTxt}>Escolher da galeria</Text></Pressable>
                <Text style={s.dica}>{fotoModo === 'foto' ? 'Aparece para quem está visível aqui.' : 'Só aparece para quem conectar com você.'}</Text>
              </View>
            </View>
          )}

          <Text style={s.secao}>Sua vibe hoje</Text>
          <View style={s.chips}>
            {VIBES.map((v) => (
              <Pressable key={v.k} onPress={() => setVibe(v.k)} style={[s.chip, vibe === v.k && s.chipOn]} accessibilityRole="radio" accessibilityState={{ selected: vibe === v.k }}>
                <Text style={[s.chipTxt, vibe === v.k && { color: C.texto }]}>{v.e} {v.t}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={s.secao}>Estamos em</Text>
          <View style={s.grupoLinha}>
            <Pressable onPress={() => setGrupo((g) => Math.max(1, g - 1))} style={s.redondo} accessibilityLabel="Menos"><Feather name="minus" size={18} color="#FFF" /></Pressable>
            <Text style={s.grupoTxt}>{grupo === 1 ? 'Só eu' : `${grupo} pessoas`}</Text>
            <Pressable onPress={() => setGrupo((g) => Math.min(6, g + 1))} style={s.redondo} accessibilityLabel="Mais"><Feather name="plus" size={18} color="#FFF" /></Pressable>
          </View>

          <View style={s.aceiteCaixa}>
            {TEXTO_ACEITE.map((t) => <View key={t} style={s.aceiteLinha}><Text style={s.bullet}>•</Text><Text style={s.aceiteTxt}>{t}</Text></View>)}
            <View style={s.aceiteChave}>
              <Text style={[s.aceiteTxt, { flex: 1, color: C.texto, fontWeight: '700' }]}>Tenho 18 anos ou mais e concordo</Text>
              <Switch value={aceite} onValueChange={setAceite} trackColor={{ true: C.verde, false: '#3A3150' }} thumbColor="#FFF" ios_backgroundColor="#3A3150" accessibilityLabel="Tenho 18 anos ou mais e concordo" />
            </View>
          </View>

          <BotaoPrincipal titulo="Entrar no Match" subtitulo="Você precisa estar na casa (localização ou check-in)" icone="eye" onPress={() => void ligarModo()} carregando={ligando} style={{ marginTop: 18 }} />
        </ScrollView>
      </Tela>
    );
  }

  // ── Visível: a lista ────────────────────────────────────────────────────────────────────────────────────────
  const v = minha ? vibeDe(minha.vibe) : null;
  return (
    <Tela insets={insets}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 40 }}>
        <View style={s.faixa}>
          {minha?.url ? <Image source={{ uri: minha.url }} style={s.faixaFoto} /> : <Avatar id={st.minha_sessao} emoji={v?.e || '👋'} tamanho={{ w: 36, h: 36 }} raio={18} />}
          <View style={{ flex: 1 }}>
            <Text style={s.faixaTit}>Você está no Match{casa ? ` · ${casa}` : ''}</Text>
            <Text style={s.faixaSub}>{v ? `${v.e} ${v.t}` : ''} · some às 6h</Text>
          </View>
          <Pressable onPress={sumir} style={s.sumir} accessibilityRole="button"><Text style={s.sumirTxt}>Sumir agora</Text></Pressable>
        </View>

        {(() => {
          // 26/12/2026 — mensagem nova: faixa rosa no topo; toque abre a conversa.
          const ids = Object.keys(novas).filter((k) => novas[k] > 0);
          if (!ids.length) return null;
          const total = ids.reduce((n, k) => n + novas[k], 0);
          return (
            <Pressable onPress={() => router.push(`/quem-esta-aqui/conversa/${ids[0]}` as any)} style={s.novaMsg} accessibilityRole="button" accessibilityLabel="Abrir mensagem nova">
              <Text style={{ fontSize: 18 }}>💬</Text>
              <Text style={s.novaMsgTxt}>{total === 1 ? 'Chegou 1 mensagem nova' : `Chegaram ${total} mensagens novas`}</Text>
              <Feather name="chevron-right" size={18} color="#FFF" />
            </Pressable>
          );
        })()}
        <Text style={s.secao}>{pessoas === null ? 'Carregando…' : pessoas.length === 0 ? 'Ninguém visível ainda' : `${pessoas.length} ${pessoas.length === 1 ? 'pessoa visível' : 'pessoas visíveis'}`}</Text>
        {pessoas?.length === 0 && <Text style={s.dica}>Está chegando gente… A lista atualiza sozinha.</Text>}
        <View style={s.grade}>
          {(pessoas || []).map((p) => {
            const vb = vibeDe(p.vibe);
            return (
              <View key={p.sessao_id} style={{ width: lado }}>
                <View>
                  {p.url ? <Image source={{ uri: p.url }} style={{ width: lado, height: alt, borderRadius: 12, backgroundColor: C.cartao }} /> : <Avatar id={p.sessao_id} emoji={vb.e} tamanho={{ w: lado, h: alt }} />}
                  {chegouAgora(p.chegou_em) && <View style={s.novo}><Text style={s.novoTxt}>chegou agora</Text></View>}
                  <Pressable onPress={() => setOpcoesDe(p)} style={s.mais} hitSlop={8} accessibilityRole="button" accessibilityLabel="Bloquear ou denunciar"><Feather name="more-horizontal" size={16} color="#FFF" /></Pressable>
                </View>
                <Text style={s.cartaoVibe} numberOfLines={1}>{vb.e} {vb.t}</Text>
                <Text style={s.cartaoSub}>{p.grupo > 1 ? `em ${p.grupo}` : 'sozinha(o)'}</Text>
                {p.conexao_id ? (
                  <Pressable onPress={() => router.push(`/quem-esta-aqui/conversa/${p.conexao_id}` as any)} style={[s.acenar, s.conversar]} accessibilityRole="button">
                    <Feather name="message-circle" size={15} color="#FFF" /><Text style={s.acenarTxt}>{novas[p.conexao_id] ? `Nova mensagem (${novas[p.conexao_id]})` : 'Conversar'}</Text>
                  </Pressable>
                ) : p.eu_acenei ? (
                  <View style={[s.acenar, s.acenou]}><Text style={[s.acenarTxt, { color: C.detalhe }]}>Você acenou 👋</Text></View>
                ) : (
                  <Pressable onPress={() => void tocarAcenar(p)} disabled={ocupado === p.sessao_id} style={s.acenar} accessibilityRole="button">
                    {ocupado === p.sessao_id ? <ActivityIndicator color="#FFF" /> : <Text style={s.acenarTxt}>👋 Acenar</Text>}
                  </Pressable>
                )}
              </View>
            );
          })}
        </View>
        <Text style={[s.dica, { marginTop: 16 }]}>A pessoa só sabe do seu aceno se acenar de volta. Até 10 acenos por noite.</Text>
      </ScrollView>

      {/* Bloquear / denunciar */}
      <Modal visible={!!opcoesDe} transparent animationType="fade" onRequestClose={() => setOpcoesDe(null)}>
        <Pressable style={s.fundo} onPress={() => setOpcoesDe(null)}>
          <View style={[s.folha, { paddingBottom: insets.bottom + 16 }]}>
            <Pressable style={s.folhaItem} onPress={() => { const p = opcoesDe; setOpcoesDe(null); if (p) confirmarBloqueio(p); }}><Feather name="slash" size={18} color={C.texto} /><Text style={s.folhaTxt}>Bloquear</Text></Pressable>
            <Pressable style={s.folhaItem} onPress={() => { setMotivoDe(opcoesDe); setOpcoesDe(null); }}><Feather name="flag" size={18} color={C.vermelho} /><Text style={[s.folhaTxt, { color: C.vermelho }]}>Denunciar</Text></Pressable>
            <Pressable style={s.folhaItem} onPress={() => setOpcoesDe(null)}><Text style={[s.folhaTxt, { color: C.detalhe }]}>Cancelar</Text></Pressable>
          </View>
        </Pressable>
      </Modal>
      <Modal visible={!!motivoDe} transparent animationType="fade" onRequestClose={() => setMotivoDe(null)}>
        <Pressable style={s.fundo} onPress={() => setMotivoDe(null)}>
          <View style={[s.folha, { paddingBottom: insets.bottom + 16 }]}>
            <Text style={s.folhaTitulo}>Qual o motivo?</Text>
            {MOTIVOS.map((m) => (
              <Pressable key={m.k} style={s.folhaItem} onPress={() => motivoDe && void enviarDenuncia(motivoDe, m.k)}><Text style={s.folhaTxt}>{m.t}</Text></Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>

      {/* Conexão */}
      <Modal visible={!!conexao} transparent animationType="fade" onRequestClose={() => setConexao(null)}>
        <View style={s.fundoCentro}>
          <View style={s.conexao}>
            <Text style={{ fontSize: 44 }}>👋</Text>
            <Text style={s.conexaoTit}>Deu match! 👋</Text>
            <View style={s.conexaoFotos}>
              {minha?.url ? <Image source={{ uri: minha.url }} style={s.conexaoFoto} /> : <Avatar id={st.minha_sessao} emoji={v?.e || '👋'} tamanho={{ w: 72, h: 72 }} raio={36} />}
              {conexao?.outro.url ? <Image source={{ uri: conexao.outro.url }} style={s.conexaoFoto} /> : conexao ? <Avatar id={conexao.outro.sessao_id} emoji={vibeDe(conexao.outro.vibe).e} tamanho={{ w: 72, h: 72 }} raio={36} /> : null}
            </View>
            <BotaoPrincipal titulo="Conversar" icone="message-circle" onPress={() => { const c = conexao; setConexao(null); if (c) router.push(`/quem-esta-aqui/conversa/${c.conexaoId}` as any); }} style={{ alignSelf: 'stretch' }} />
            <Pressable onPress={() => setConexao(null)} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: C.detalhe, fontWeight: '700' }}>Depois</Text></Pressable>
          </View>
        </View>
      </Modal>
    </Tela>
  );
}

function Tela({ children, insets }: { children: React.ReactNode; insets: { top: number } }) {
  void insets;
  return <View style={s.tela}><TopoApp voltar />{children}</View>;
}
function Vazio({ icone, titulo, texto }: { icone: keyof typeof Feather.glyphMap; titulo: string; texto: string }) {
  return (
    <View style={{ alignItems: 'center', paddingHorizontal: 32, marginTop: 60, gap: 10 }}>
      <Feather name={icone} size={28} color={C.fraco} />
      <Text style={[s.titulo, { textAlign: 'center' }]}>{titulo}</Text>
      <Text style={[s.sub, { textAlign: 'center' }]}>{texto}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: C.fundo },
  novaMsg: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, minHeight: 48, paddingHorizontal: 14, borderRadius: 14, backgroundColor: C.rosa },
  novaMsgTxt: { flex: 1, color: '#FFF', fontSize: 15, fontWeight: '800' },
  teste: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: C.amarelo, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4, marginTop: 4 },
  testeTxt: { color: '#1A1300', fontSize: 11.5, fontWeight: '800' },
  titulo: { color: C.texto, fontSize: 22, fontWeight: '800', marginTop: 10 },
  sub: { color: C.detalhe, fontSize: 14, marginTop: 4 },
  aviso: { color: C.amarelo, fontSize: 13, marginTop: 8 },
  secao: { color: C.texto, fontSize: 16, fontWeight: '700', marginTop: 22, marginBottom: 10 },
  opcoes: { gap: 8 },
  opcao: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 14, borderRadius: 12, backgroundColor: C.cartao, borderWidth: 1.5, borderColor: 'transparent' },
  opcaoOn: { borderColor: C.rosa },
  opcaoTxt: { color: C.detalhe, fontSize: 14.5, fontWeight: '600' },
  fotoLinha: { flexDirection: 'row', gap: 12, marginTop: 12, alignItems: 'center' },
  fotoPrevia: { width: 96, height: 120, borderRadius: 12, backgroundColor: C.cartao },
  fotoVazia: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.borda, borderStyle: 'dashed' },
  btnSec: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: C.borda, backgroundColor: C.cartao },
  btnSecTxt: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  dica: { color: C.fraco, fontSize: 12.5, lineHeight: 17 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 40, paddingHorizontal: 13, borderRadius: 20, backgroundColor: C.cartao, borderWidth: 1.5, borderColor: 'transparent', justifyContent: 'center' },
  chipOn: { borderColor: C.rosa, backgroundColor: 'rgba(240,73,143,0.14)' },
  chipTxt: { color: C.detalhe, fontSize: 14, fontWeight: '600' },
  grupoLinha: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  redondo: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.cartao, alignItems: 'center', justifyContent: 'center' },
  grupoTxt: { color: C.texto, fontSize: 16, fontWeight: '700', minWidth: 90, textAlign: 'center' },
  aceiteCaixa: { marginTop: 22, padding: 14, borderRadius: 14, backgroundColor: C.cartao, gap: 6 },
  aceiteLinha: { flexDirection: 'row', gap: 8 },
  bullet: { color: C.rosa, fontSize: 14 },
  aceiteTxt: { color: C.detalhe, fontSize: 13.5, lineHeight: 19, flexShrink: 1 },
  aceiteChave: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.borda },
  faixa: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, padding: 10, borderRadius: 14, backgroundColor: 'rgba(52,211,153,0.12)', borderWidth: 1, borderColor: 'rgba(52,211,153,0.45)' },
  faixaFoto: { width: 36, height: 36, borderRadius: 18 },
  faixaTit: { color: C.texto, fontSize: 14.5, fontWeight: '800' },
  faixaSub: { color: C.detalhe, fontSize: 12.5, marginTop: 1 },
  sumir: { minHeight: 36, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, borderColor: C.borda, justifyContent: 'center' },
  sumirTxt: { color: C.texto, fontSize: 13, fontWeight: '800' },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  novo: { position: 'absolute', left: 8, top: 8, backgroundColor: C.verde, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
  novoTxt: { color: '#062B1D', fontSize: 10.5, fontWeight: '800' },
  mais: { position: 'absolute', right: 6, top: 6, width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
  cartaoVibe: { color: C.texto, fontSize: 13.5, fontWeight: '700', marginTop: 7 },
  cartaoSub: { color: C.detalhe, fontSize: 12, marginTop: 1 },
  acenar: { marginTop: 8, minHeight: 40, borderRadius: 20, backgroundColor: C.rosa, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  acenou: { backgroundColor: C.cartao },
  conversar: { backgroundColor: C.roxo },
  acenarTxt: { color: '#FFF', fontSize: 14, fontWeight: '800' },
  fundo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  folha: { backgroundColor: C.cartao, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 10, paddingHorizontal: 16 },
  folhaTitulo: { color: C.texto, fontSize: 16, fontWeight: '800', paddingVertical: 10 },
  folhaItem: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, borderBottomWidth: 1, borderBottomColor: C.borda },
  folhaTxt: { color: C.texto, fontSize: 15.5, fontWeight: '600' },
  fundoCentro: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: 24 },
  conexao: { backgroundColor: C.cartao, borderRadius: 20, padding: 22, alignItems: 'center', gap: 12 },
  conexaoTit: { color: C.texto, fontSize: 22, fontWeight: '800' },
  conexaoFotos: { flexDirection: 'row', gap: 10, marginVertical: 6 },
  conexaoFoto: { width: 72, height: 72, borderRadius: 36, borderWidth: 2, borderColor: C.cartao },
});
