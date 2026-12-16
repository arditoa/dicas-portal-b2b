// 14/12/2026 — Conectar Shotgun ou Sympla (Meu espaço › Integrações). A casa cola o ID/chave uma vez; o portal testa na hora.
// A chave fica só no servidor e nunca volta para o app. Os eventos viram o cartão "Achamos esta festa no Shotgun/Sympla" no Início.
import { Feather } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Linking, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { conectarFonte, FonteStatus, fontesDaCasa, NOME_PLATAFORMA, Plataforma, removerFonte } from '../../lib/parceiro/fontesIngresso';
import { CP, ESP } from './TelaParceiro';

const AJUDA: Record<Plataforma, { onde: string; link: string; campoId: boolean }> = {
  shotgun: { onde: 'No painel do Shotgun: Settings › Integrations › Shotgun APIs. Copie o ID do organizador e a chave (key).', link: 'https://shotgun.live/', campoId: true },
  sympla: { onde: 'No painel da Sympla (conta do organizador), na área de Integrações: gere e copie o token da API.', link: 'https://www.sympla.com.br/', campoId: false },
};

export default function ConectarIngresso({ visivel, localId, aoFechar, aoMudar }: { visivel: boolean; localId: string; aoFechar: () => void; aoMudar?: () => void }) {
  const [fontes, setFontes] = useState<FonteStatus[]>([]);
  const [plat, setPlat] = useState<Plataforma>('shotgun');
  const [idOrg, setIdOrg] = useState('');
  const [chave, setChave] = useState('');
  const [enviando, setEnviando] = useState(false);

  const ler = useCallback(async () => { setFontes(await fontesDaCasa(localId)); }, [localId]);
  useEffect(() => { if (visivel) void ler(); }, [visivel, ler]);

  const atual = fontes.find((f) => f.plataforma === plat);
  const ajuda = AJUDA[plat];

  const conectar = async () => {
    if (!chave.trim() || (ajuda.campoId && !idOrg.trim())) return Alert.alert('Falta preencher', ajuda.campoId ? 'Coloque o ID do organizador e a chave.' : 'Coloque o token.');
    setEnviando(true);
    try {
      const r = await conectarFonte(localId, plat, chave.trim(), idOrg.trim());
      setChave(''); setIdOrg('');
      await ler(); aoMudar?.();
      Alert.alert('Conectado', r.futuros > 0 ? `Achamos ${r.futuros} ${r.futuros === 1 ? 'evento futuro' : 'eventos futuros'} no ${NOME_PLATAFORMA[plat]}. Eles aparecem no seu Início para você confirmar.` : `Conectado ao ${NOME_PLATAFORMA[plat]}. Não há eventos futuros agora; quando você criar um lá, ele aparece no seu Início.`);
    } catch (e: any) { Alert.alert(NOME_PLATAFORMA[plat], e?.message || 'Não deu agora.'); }
    finally { setEnviando(false); }
  };
  const desconectar = () => Alert.alert(`Desconectar o ${NOME_PLATAFORMA[plat]}?`, 'Os eventos que você já subiu continuam no app. Só paramos de ler novos.', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Desconectar', style: 'destructive', onPress: async () => { try { await removerFonte(localId, plat); await ler(); aoMudar?.(); } catch (e: any) { Alert.alert('Ingressos', e?.message); } } },
  ]);

  return (
    <Modal visible={visivel} animationType="slide" presentationStyle="pageSheet" onRequestClose={aoFechar}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.tela}>
          <View style={s.topo}>
            <Text style={s.tit}>Ingressos: Shotgun e Sympla</Text>
            <TouchableOpacity onPress={aoFechar} accessibilityLabel="Fechar"><Feather name="x" size={22} color={CP.texto} /></TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={{ padding: ESP.l, gap: ESP.m }} keyboardShouldPersistTaps="handled">
            <Text style={s.dica}>Venda ingressos por lá? Conecte uma vez e suas festas aparecem no Início, com flyer, data, hora e link do ingresso. Você só confirma. O app só lê; nunca vende nem muda nada na plataforma.</Text>
            <View style={s.abas}>
              {(['shotgun', 'sympla'] as Plataforma[]).map((p) => {
                const ligada = fontes.some((f) => f.plataforma === p);
                return (
                  <TouchableOpacity key={p} style={[s.aba, plat === p && s.abaAtiva]} onPress={() => setPlat(p)} accessibilityRole="button" accessibilityLabel={NOME_PLATAFORMA[p]}>
                    <Text style={[s.abaTxt, plat === p && { color: '#FFF' }]}>{NOME_PLATAFORMA[p]}{ligada ? ' ✓' : ''}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {atual ? (
              <View style={s.caixa}>
                <Text style={s.caixaTit}>Conectado ao {NOME_PLATAFORMA[plat]}{atual.organizador_id ? ` · organizador ${atual.organizador_id}` : ''}</Text>
                {atual.erro ? <Text style={[s.dica, { color: '#B42318' }]}>Última leitura deu erro: {atual.erro}</Text> : <Text style={s.dica}>{atual.sincronizado_em ? `Lido em ${new Date(atual.sincronizado_em).toLocaleString('pt-BR')}.` : 'Ainda não lido.'}</Text>}
                <TouchableOpacity onPress={desconectar} accessibilityRole="button"><Text style={s.sair}>Desconectar</Text></TouchableOpacity>
              </View>
            ) : null}

            <View style={s.caixa}>
              <Text style={s.caixaTit}>{atual ? 'Trocar a chave' : `Conectar o ${NOME_PLATAFORMA[plat]}`}</Text>
              <Text style={s.dica}>{ajuda.onde}</Text>
              {ajuda.campoId ? <TextInput style={s.campo} value={idOrg} onChangeText={setIdOrg} placeholder="ID do organizador (só números)" placeholderTextColor={CP.fraco} keyboardType="number-pad" autoCapitalize="none" /> : null}
              <TextInput style={s.campo} value={chave} onChangeText={setChave} placeholder={plat === 'shotgun' ? 'Chave (key) do Shotgun' : 'Token da API da Sympla'} placeholderTextColor={CP.fraco} autoCapitalize="none" autoCorrect={false} secureTextEntry />
              <Text style={s.dica}>Guardamos a chave só no servidor, sem mostrar de novo. Para trocar ou parar, é só voltar aqui.</Text>
              <TouchableOpacity style={[s.botao, enviando && { opacity: 0.6 }]} disabled={enviando} onPress={() => void conectar()} accessibilityRole="button" accessibilityLabel={`Conectar ${NOME_PLATAFORMA[plat]}`}>
                {enviando ? <ActivityIndicator color="#FFF" /> : <Text style={s.botaoTxt}>Conectar</Text>}
              </TouchableOpacity>
              <TouchableOpacity onPress={() => void Linking.openURL(ajuda.link).catch(() => {})} accessibilityRole="link"><Text style={s.link}>Abrir o {NOME_PLATAFORMA[plat]}</Text></TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CP.bg },
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 18 },
  tit: { color: CP.texto, fontSize: 18, fontWeight: '900' },
  dica: { color: CP.dim, fontSize: 13, lineHeight: 18 },
  abas: { flexDirection: 'row', gap: 8 },
  aba: { flex: 1, minHeight: 44, borderRadius: 999, borderWidth: 1, borderColor: CP.borda, backgroundColor: CP.card, alignItems: 'center', justifyContent: 'center' },
  abaAtiva: { backgroundColor: '#C13584', borderColor: '#C13584' },
  abaTxt: { color: CP.texto, fontWeight: '800', fontSize: 14 },
  caixa: { backgroundColor: CP.card, borderWidth: 1, borderColor: CP.borda, borderRadius: 16, padding: 14, gap: 10 },
  caixaTit: { color: CP.texto, fontSize: 15, fontWeight: '800' },
  campo: { color: CP.texto, borderWidth: 1, borderColor: CP.borda, borderRadius: 10, paddingHorizontal: 12, minHeight: 46, fontSize: 15, backgroundColor: '#FFF' },
  botao: { backgroundColor: '#C13584', borderRadius: 999, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  botaoTxt: { color: '#FFF', fontSize: 15, fontWeight: '800' },
  link: { color: '#C13584', fontWeight: '700', fontSize: 13, textAlign: 'center', minHeight: 32, paddingTop: 6 },
  sair: { color: '#B42318', fontWeight: '700', fontSize: 14, minHeight: 36, paddingTop: 6 },
});
