// 26/12/2026 — Conversa do "Quem está aqui agora" (migração 198). Só texto; atualiza a cada 4 s com a tela aberta.
// Some em 24 h, a não ser que as duas pessoas salvem. Bloquear e denunciar no ⋯.
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { type ComponentRef, useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import TopoApp from '../../../components/TopoApp';
import { CORES_PERFIL as C } from '../../../components/perfil/cores';
import { bloquear, conversa, Conversa, denunciar, enviar, marcarLida, mensagens, Mensagem, MOTIVOS, salvarContato } from '../../../lib/quemEstaAqui';

export default function ConversaQuemEstaAqui() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [cx, setCx] = useState<(Conversa & { url?: string | null }) | null | undefined>(undefined);
  const [msgs, setMsgs] = useState<Mensagem[]>([]);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [menu, setMenu] = useState<'opcoes' | 'motivo' | null>(null);
  const rolagem = useRef<ComponentRef<typeof ScrollView>>(null);

  const carregar = useCallback(async () => {
    if (!id) return;
    const c = await conversa(id);
    setCx(c);
    if (c) { try { setMsgs(await mensagens(id)); } catch {} void marcarLida(id); }
  }, [id]);
  useFocusEffect(useCallback(() => {
    void carregar();
    const t = setInterval(() => void carregar(), 4000);
    return () => clearInterval(t);
  }, [carregar]));

  const mandar = async () => {
    const t = texto.trim();
    if (!t || !id) return;
    setEnviando(true);
    try { await enviar(id, t); setTexto(''); await carregar(); }
    catch (e: any) { Alert.alert('Mensagem', e?.message || 'Não deu para enviar.'); }
    finally { setEnviando(false); }
  };

  const horasRestantes = cx ? Math.max(0, Math.ceil((new Date(cx.expira_em).getTime() - Date.now()) / 3600000)) : 0;

  if (cx === undefined) return <View style={s.tela}><TopoApp voltar /><ActivityIndicator color={C.rosa} style={{ marginTop: 40 }} /></View>;
  if (cx === null) return <View style={s.tela}><TopoApp voltar /><Text style={[s.aviso, { textAlign: 'center', marginTop: 40 }]}>Conversa não encontrada.</Text></View>;

  return (
    <KeyboardAvoidingView style={s.tela} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <TopoApp voltar />
      <View style={s.cab}>
        {cx.url ? <Image source={{ uri: cx.url }} style={s.foto} /> : <View style={[s.foto, { backgroundColor: C.roxo, alignItems: 'center', justifyContent: 'center' }]}><Text style={{ fontSize: 18 }}>👋</Text></View>}
        <View style={{ flex: 1 }}>
          <Text style={s.cabTit}>Conexão no {cx.casa}</Text>
          <Text style={s.cabSub}>{!cx.ativa ? 'Conversa encerrada' : cx.salva ? 'Contato salvo' : `Some em ${horasRestantes} h`}</Text>
        </View>
        <Pressable onPress={() => setMenu('opcoes')} style={s.mais} hitSlop={8} accessibilityRole="button" accessibilityLabel="Bloquear ou denunciar"><Feather name="more-horizontal" size={20} color="#FFF" /></Pressable>
      </View>

      {cx.ativa && !cx.salva && (
        <Pressable onPress={async () => { try { await salvarContato(cx.conexao_id); await carregar(); } catch (e: any) { Alert.alert('Salvar', e?.message); } }} disabled={cx.eu_salvei} style={s.faixa} accessibilityRole="button">
          <Feather name={cx.eu_salvei ? 'check' : 'bookmark'} size={14} color={C.amarelo} />
          <Text style={s.faixaTxt}>{cx.eu_salvei ? 'Você salvou. Se a outra pessoa salvar também, a conversa fica.' : 'Esta conversa some em 24 h · Toque para salvar o contato'}</Text>
        </Pressable>
      )}
      <Pressable onPress={() => router.push('/seguranca' as any)} style={[s.faixa, { borderColor: 'rgba(52,211,153,0.4)', backgroundColor: 'rgba(52,211,153,0.08)' }]} accessibilityRole="button">
        <Feather name="shield" size={14} color={C.verde} /><Text style={[s.faixaTxt, { color: C.verde }]}>Vai encontrar alguém? Ative o Cheguei bem</Text>
      </Pressable>

      <ScrollView ref={rolagem} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 8 }} onContentSizeChange={() => rolagem.current?.scrollToEnd({ animated: false })}>
        {msgs.length === 0 && <Text style={s.aviso}>Mande um oi 👋</Text>}
        {msgs.map((m) => (
          <View key={m.id} style={[s.bolha, m.minha ? s.minha : s.dela]}><Text style={s.bolhaTxt}>{m.texto}</Text></View>
        ))}
      </ScrollView>

      {cx.ativa ? (
        <View style={[s.campo, { paddingBottom: insets.bottom + 8 }]}>
          <TextInput value={texto} onChangeText={setTexto} placeholder="Mensagem" placeholderTextColor={C.fraco} style={s.input} maxLength={500} multiline keyboardAppearance="dark" accessibilityLabel="Mensagem" />
          <Pressable onPress={() => void mandar()} disabled={enviando || !texto.trim()} style={[s.enviar, (!texto.trim() || enviando) && { opacity: 0.5 }]} accessibilityRole="button" accessibilityLabel="Enviar">
            {enviando ? <ActivityIndicator color="#FFF" /> : <Feather name="send" size={18} color="#FFF" />}
          </Pressable>
        </View>
      ) : <Text style={[s.aviso, { paddingBottom: insets.bottom + 16 }]}>Esta conversa terminou.</Text>}

      <Modal visible={!!menu} transparent animationType="fade" onRequestClose={() => setMenu(null)}>
        <Pressable style={s.fundo} onPress={() => setMenu(null)}>
          <View style={[s.folha, { paddingBottom: insets.bottom + 16 }]}>
            {menu === 'opcoes' ? (
              <>
                <Pressable style={s.folhaItem} onPress={() => { setMenu(null); Alert.alert('Bloquear?', 'A conversa termina e vocês deixam de se ver, para sempre.', [
                  { text: 'Cancelar', style: 'cancel' },
                  { text: 'Bloquear', style: 'destructive', onPress: async () => { try { await bloquear({ conexao: cx.conexao_id }); router.back(); } catch (e: any) { Alert.alert('Bloquear', e?.message); } } },
                ]); }}><Feather name="slash" size={18} color={C.texto} /><Text style={s.folhaTxt}>Bloquear</Text></Pressable>
                <Pressable style={s.folhaItem} onPress={() => setMenu('motivo')}><Feather name="flag" size={18} color={C.vermelho} /><Text style={[s.folhaTxt, { color: C.vermelho }]}>Denunciar</Text></Pressable>
                <Pressable style={s.folhaItem} onPress={() => setMenu(null)}><Text style={[s.folhaTxt, { color: C.detalhe }]}>Cancelar</Text></Pressable>
              </>
            ) : (
              <>
                <Text style={s.folhaTitulo}>Qual o motivo?</Text>
                {MOTIVOS.map((m) => (
                  <Pressable key={m.k} style={s.folhaItem} onPress={async () => {
                    setMenu(null);
                    try { await denunciar({ conexao: cx.conexao_id }, m.k); Alert.alert('Denúncia enviada', 'A equipe Dicas vai analisar. Esta pessoa foi bloqueada.'); router.back(); }
                    catch (e: any) { Alert.alert('Denunciar', e?.message); }
                  }}><Text style={s.folhaTxt}>{m.t}</Text></Pressable>
                ))}
              </>
            )}
          </View>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: C.fundo },
  cab: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 8 },
  foto: { width: 42, height: 42, borderRadius: 21 },
  cabTit: { color: C.texto, fontSize: 16, fontWeight: '800' },
  cabSub: { color: C.detalhe, fontSize: 12.5, marginTop: 1 },
  mais: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.cartao, alignItems: 'center', justifyContent: 'center' },
  faixa: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginTop: 6, minHeight: 40, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(245,196,81,0.4)', backgroundColor: 'rgba(245,196,81,0.08)' },
  faixaTxt: { color: C.amarelo, fontSize: 12.5, fontWeight: '700', flexShrink: 1 },
  aviso: { color: C.fraco, fontSize: 13.5, textAlign: 'center' },
  bolha: { maxWidth: '80%', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16 },
  minha: { alignSelf: 'flex-end', backgroundColor: C.rosa },
  dela: { alignSelf: 'flex-start', backgroundColor: C.cartao },
  bolhaTxt: { color: '#FFF', fontSize: 15, lineHeight: 20 },
  campo: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingTop: 8, borderTopWidth: 1, borderTopColor: C.borda },
  input: { flex: 1, minHeight: 44, maxHeight: 120, borderRadius: 22, backgroundColor: C.cartao, color: C.texto, fontSize: 15, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 10 },
  enviar: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.rosa, alignItems: 'center', justifyContent: 'center' },
  fundo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  folha: { backgroundColor: C.cartao, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 10, paddingHorizontal: 16 },
  folhaTitulo: { color: C.texto, fontSize: 16, fontWeight: '800', paddingVertical: 10 },
  folhaItem: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, borderBottomWidth: 1, borderBottomColor: C.borda },
  folhaTxt: { color: C.texto, fontSize: 15.5, fontWeight: '600' },
});
