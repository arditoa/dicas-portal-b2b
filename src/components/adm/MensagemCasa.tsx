// Modo equipe (dez/2026): falar com a casa pelo WhatsApp com uma mensagem pronta, editável antes de enviar.
// Usado na ficha da casa. Sem telefone no cadastro, a mensagem vai pelo compartilhar.
import { Feather } from '@expo/vector-icons';
import { useState } from 'react';
import { Linking, Modal, ScrollView, Share, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CA } from './TelaAdm';
import { whatsDe } from '../../lib/adm/login';

export type FaltaCasa = 'foto' | 'instagram' | 'mapa' | 'cidade' | 'whatsapp';
export const ROTULO_FALTA: Record<FaltaCasa, string> = { foto: 'foto', instagram: 'Instagram', mapa: 'ponto no mapa', cidade: 'cidade', whatsapp: 'WhatsApp' };

type Casa = { nome: string; contato_telefone: string | null; contato_nome?: string | null; venceTxt?: string | null };
const MODELOS: { id: string; titulo: string; texto: (c: Casa, faltas: FaltaCasa[]) => string }[] = [
  { id: 'completar', titulo: 'Completar cadastro', texto: (c, f) => `Oi${c.contato_nome ? `, ${c.contato_nome.split(' ')[0]}` : ''}! Aqui é a equipe Dicas LGBT+ 🌈 A ${c.nome} já está no app. Para aparecer melhor${f.length ? `, falta ${f.map((x) => ROTULO_FALTA[x]).join(', ')}` : ', vale revisar fotos e horários'}. Dá para completar no app em Meu espaço › Minha página, ou mandar por aqui que a gente coloca.` },
  { id: 'fotos', titulo: 'Fotos novas', texto: (c) => `Oi! Aqui é a equipe Dicas LGBT+ 🌈 Que tal renovar as fotos da ${c.nome} no app? Fotos do ambiente cheio e do drink da casa chamam mais gente. Manda por aqui que a gente sobe.` },
  { id: 'agenda', titulo: 'Agenda da semana', texto: (c) => `Oi! Aqui é a equipe Dicas LGBT+ 🌈 Já subiu a programação da ${c.nome} desta semana? Quem sobe a agenda aparece em Eventos › Nos bares. Leva 1 minuto no app, em Divulgar › Agenda da semana.` },
  { id: 'renovar', titulo: 'Renovar plano', texto: (c) => `Oi! Aqui é a equipe Dicas LGBT+ 🌈 O plano da ${c.nome} no app ${c.venceTxt ? c.venceTxt.toLowerCase() : 'está perto de vencer'}. Quer renovar para continuar com destaque, cupons e relatório? Te mando o link de pagamento por aqui.` },
  { id: 'plano', titulo: 'Aparecer mais (planos)', texto: (c) => `Oi! Aqui é a equipe Dicas LGBT+ 🌈 Queria te mostrar como a ${c.nome} pode aparecer mais no app: banner na categoria, cupom na vitrine e relatório de quem vem. Posso te mandar os planos?` },
  { id: 'livre', titulo: 'Mensagem livre', texto: (c) => `Oi! Aqui é a equipe Dicas LGBT+ 🌈 Sobre a ${c.nome}: ` },
];

export default function MensagemCasa({ casa, faltas, visivel, aoFechar, inicial }: { casa: Casa; faltas: FaltaCasa[]; visivel: boolean; aoFechar: () => void; inicial?: string }) {
  const insets = useSafeAreaInsets();
  const [texto, setTexto] = useState(() => (inicial ? MODELOS.find((m) => m.id === inicial) || MODELOS[0] : MODELOS[0]).texto(casa, faltas));
  const w = whatsDe(casa.contato_telefone || '');
  const enviar = async () => {
    const msg = texto.trim();
    if (w) await Linking.openURL(`https://api.whatsapp.com/send?phone=${w}&text=${encodeURIComponent(msg)}`).catch(() => Share.share({ message: msg }));
    else await Share.share({ message: msg });
    aoFechar();
  };
  return (
    <Modal visible={visivel} transparent animationType="fade" onRequestClose={aoFechar}>
      <View style={e.fundo}>
        <View style={[e.folha, { paddingBottom: insets.bottom + 16 }]}>
          <Text style={e.titulo}>Falar com {casa.nome}</Text>
          <Text style={e.sub}>{w ? 'Abre o WhatsApp da casa com a mensagem.' : 'Sem WhatsApp no cadastro: a mensagem vai pelo compartilhar.'}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 10 }}>
            {MODELOS.map((m) => (
              <TouchableOpacity key={m.id} style={e.chip} onPress={() => setTexto(m.texto(casa, faltas))} accessibilityRole="button"><Text style={e.chipTxt}>{m.titulo}</Text></TouchableOpacity>
            ))}
          </ScrollView>
          <TextInput style={e.campo} value={texto} onChangeText={setTexto} multiline accessibilityLabel="Mensagem para a casa" />
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
            <TouchableOpacity style={[e.btn, { backgroundColor: '#2A2838' }]} onPress={aoFechar} accessibilityRole="button"><Text style={e.btnTxt}>Cancelar</Text></TouchableOpacity>
            <TouchableOpacity style={[e.btn, { backgroundColor: '#25D366' }]} onPress={() => void enviar()} accessibilityRole="button">
              <Feather name="send" size={16} color="#FFF" /><Text style={e.btnTxt}>Enviar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const e = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  folha: { backgroundColor: CA.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16 },
  titulo: { color: CA.texto, fontSize: 20, fontWeight: '800' },
  sub: { color: CA.dim, fontSize: 13, marginTop: 4 },
  chip: { borderWidth: 1, borderColor: CA.borda, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  chipTxt: { color: CA.texto, fontSize: 13, fontWeight: '600' },
  campo: { borderWidth: 1, borderColor: CA.borda, borderRadius: 12, color: CA.texto, padding: 12, minHeight: 120, fontSize: 15, textAlignVertical: 'top', backgroundColor: CA.bg },
  btn: { flex: 1, minHeight: 50, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnTxt: { color: '#FFF', fontSize: 15, fontWeight: '800' },
});
