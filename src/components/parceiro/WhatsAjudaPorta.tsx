// 03/12/2026 (migração 175) — Porta: WhatsApp da segurança para o "Me ajuda aqui".
// Quem pede ajuda no app já gera o alerta aqui no Modo parceiro (push para o dono e a equipe). Com este número,
// a pessoa também pode mandar a mensagem pronta no WhatsApp da casa. Só o dono salva; a equipe da porta vê.
import { Feather } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { salvarWhatsappDeAjuda, whatsappDeAjuda } from '../../lib/seguranca';

const bonito = (n: string) => {
  const d = n.replace(/^55/, '');
  return d.length >= 10 ? `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}` : n;
};

export default function WhatsAjudaPorta({ localId }: { localId: string }) {
  const [numero, setNumero] = useState<string | null | undefined>(undefined);
  const [editando, setEditando] = useState(false);
  const [txt, setTxt] = useState('');
  const [salvando, setSalvando] = useState(false);
  useEffect(() => { void whatsappDeAjuda(localId).then(setNumero); }, [localId]);
  if (numero === undefined) return null;

  const salvar = async () => {
    setSalvando(true);
    try {
      const n = await salvarWhatsappDeAjuda(localId, txt);
      setNumero(n);
      setEditando(false);
    } catch (e: any) {
      Alert.alert('WhatsApp da segurança', e?.message || 'Não deu agora.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <View style={s.caixa}>
      <View style={s.topo}>
        <View style={s.icone}><Feather name="life-buoy" size={16} color="#FFF" /></View>
        <View style={{ flex: 1 }}>
          <Text style={s.titulo}>Me ajuda aqui</Text>
          <Text style={s.sub}>
            {numero ? `Alerta no app + WhatsApp ${bonito(numero)}` : 'Hoje: alerta aqui no app (dono e equipe). Coloque um WhatsApp da segurança para receber também por lá.'}
          </Text>
        </View>
        {!editando && (
          <TouchableOpacity onPress={() => { setTxt(numero ? numero.replace(/^55/, '') : ''); setEditando(true); }} hitSlop={8} accessibilityRole="button">
            <Text style={s.link}>{numero ? 'Trocar' : 'Colocar'}</Text>
          </TouchableOpacity>
        )}
      </View>
      {editando && (
        <View style={{ marginTop: 10 }}>
          <TextInput value={txt} onChangeText={setTxt} placeholder="Celular com DDD" placeholderTextColor="#6E6B80" keyboardType="phone-pad" maxLength={20} style={s.input} keyboardAppearance="dark" />
          <View style={s.botoes}>
            <TouchableOpacity style={[s.btn, s.btnSec]} onPress={() => setEditando(false)} accessibilityRole="button"><Text style={s.btnTxt}>Cancelar</Text></TouchableOpacity>
            <TouchableOpacity style={[s.btn, { backgroundColor: '#8B5CF6' }]} onPress={() => void salvar()} disabled={salvando} accessibilityRole="button">
              {salvando ? <ActivityIndicator color="#FFF" /> : <Text style={s.btnTxt}>{txt.trim() ? 'Salvar' : 'Tirar número'}</Text>}
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  caixa: { backgroundColor: '#1C1530', borderRadius: 16, padding: 14, marginTop: 12 },
  topo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icone: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#8B5CF6', alignItems: 'center', justifyContent: 'center' },
  titulo: { color: '#FFF', fontSize: 15, fontWeight: '800' },
  sub: { color: '#B8B0C8', fontSize: 12.5, lineHeight: 17, marginTop: 2 },
  link: { color: '#FF4FA3', fontSize: 14, fontWeight: '700' },
  input: { backgroundColor: '#0F0A1A', borderRadius: 12, color: '#FFF', paddingHorizontal: 12, minHeight: 46, fontSize: 15 },
  botoes: { flexDirection: 'row', gap: 8, marginTop: 8 },
  btn: { flex: 1, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  btnSec: { borderWidth: 1, borderColor: '#2E2545' },
  btnTxt: { color: '#FFF', fontSize: 14, fontWeight: '800' },
});
