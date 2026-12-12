// Migração 138 — Instagram da casa no Meu espaço: conectar uma vez e puxar flyers dos posts ao criar festa.
import { Feather } from '@expo/vector-icons';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { conectarInstagram, desconectarInstagram, useStatusInstagram, validadeIg } from '../../lib/parceiro/instagram';
import { CP, ESP, RAIO } from './TelaParceiro';
import { useIntegracaoLigada } from '../../lib/integracoes';

export default function CartaoInstagram({ localId }: { localId: string }) {
  const { st, ler } = useStatusInstagram(localId);
  const ligado = useIntegracaoLigada('ig');
  if (st === null) return null; // sem acesso ou migração 138 ainda não rodada
  // 18/11: integração em "Em breve" (app_config integracoes.ig = false) → cartão sem botão de conectar.
  if (ligado === false && !st?.conectado) {
    return (
      <View style={[s.card, { borderColor: CP.borda }]}>
        <View style={s.topo}>
          <View style={s.icone}><Feather name="instagram" size={17} color="#FFF" /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.tit}>Instagram da casa</Text>
            <Text style={[s.status, { color: '#A86A00' }]}>Em breve</Text>
          </View>
        </View>
        <Text style={s.txt}>Em breve você conecta o Instagram da casa e puxa o flyer direto dos seus posts, sem baixar e subir de novo. Por enquanto, suba a arte da festa pela galeria.</Text>
      </View>
    );
  }

  const conectar = async () => { try { await conectarInstagram(localId); } catch (e: any) { Alert.alert('Instagram', e?.message); } };
  const desligar = () => Alert.alert('Desconectar o Instagram?', 'Os flyers já puxados continuam nas festas.', [
    { text: 'Voltar', style: 'cancel' },
    { text: 'Desconectar', style: 'destructive', onPress: async () => { await desconectarInstagram(localId); await ler(); } },
  ]);
  const ok = !!st?.conectado && !st.vencido;
  return (
    <View style={[s.card, { borderColor: ok ? '#E1306C55' : '#C1358499', borderWidth: ok ? 1 : 1.5 }]}>
      <View style={s.topo}>
        <View style={s.icone}><Feather name="instagram" size={17} color="#FFF" /></View>
        <View style={{ flex: 1 }}>
          <Text style={s.tit}>{ok ? 'Instagram da casa' : 'Conecte seu Instagram'}</Text>
          <Text style={[s.status, { color: ok ? '#248A3D' : '#C13584' }]}>
            {st === undefined ? 'Conferindo…' : ok ? `Conectado${st.username ? ` como @${st.username}` : ''}${validadeIg(st) ? ` · até ${validadeIg(st)}` : ''}` : st?.vencido ? 'Conexão vencida: reconecte em 1 toque' : 'Seus flyers viram festa em 1 toque'}
          </Text>
        </View>
        {st === undefined && <ActivityIndicator color={CP.rosa} />}
      </View>
      <Text style={s.txt}>
        {ok ? 'Ao criar uma festa, toque em "Puxar do Instagram" e escolha o post do flyer. O app preenche nome, data e hora pela legenda.'
          : 'Toque no botão, autorize no Instagram e volte: leva uns 30 segundos. Depois, ao criar uma festa, você escolhe o post e o app preenche flyer, nome, data e hora. Precisa ser conta profissional (Empresa ou Criador). Só lemos seus posts; nunca publicamos nada.'}
      </Text>
      {!ok && (
        <View style={s.vantagens}>
          {['Sem baixar e subir a arte de novo', 'Nome, data e hora vêm da legenda', 'Você desconecta quando quiser'].map((t) => (
            <View key={t} style={s.vantagem}><Feather name="check" size={13} color="#248A3D" /><Text style={s.vantagemTxt}>{t}</Text></View>
          ))}
        </View>
      )}
      <TouchableOpacity style={[s.botao, ok && s.botaoSec]} onPress={ok ? desligar : conectar} accessibilityRole="button">
        <Feather name={ok ? 'x' : 'link'} size={15} color={ok ? CP.dim : '#FFF'} />
        <Text style={[s.botaoTxt, ok && { color: CP.dim }]}>{ok ? 'Desconectar' : st?.vencido ? 'Reconectar Instagram' : 'Conectar com Instagram'}</Text>
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: CP.card, borderWidth: 1, borderRadius: RAIO.m, padding: ESP.m, gap: ESP.s, marginBottom: ESP.m },
  topo: { flexDirection: 'row', alignItems: 'center', gap: ESP.m },
  icone: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#C13584', alignItems: 'center', justifyContent: 'center' },
  tit: { color: CP.texto, fontSize: 15, fontWeight: '800' },
  status: { fontSize: 12.5, fontWeight: '700', marginTop: 1 },
  txt: { color: CP.dim, fontSize: 12.5, lineHeight: 17 },
  botao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#C13584', borderRadius: 999, minHeight: 44 },
  botaoSec: { backgroundColor: 'transparent', borderWidth: 1, borderColor: CP.borda },
  vantagens: { gap: 4 },
  vantagem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  vantagemTxt: { color: CP.texto, fontSize: 12.5, fontWeight: '600' },
  botaoTxt: { color: '#FFF', fontSize: 14, fontWeight: '800' },
});
