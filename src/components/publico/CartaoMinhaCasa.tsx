// dez/2026 (B5) — Conta: um cartão só para quem tem casa (junta CartaoAreaParceiro + EntradaEquipe).
//   Tem casa → "<casa> · Abrir Modo Parceiro" com o botão rosa "Abrir" (mesma ação do CartaoAreaParceiro).
//             Embaixo, "Entrar em outra casa com código" abre a EntradaEquipe (convite de equipe / porta).
//   Não tem casa → nada aqui (a EntradaEquipe continua no fim da Conta, "Trabalha em uma casa parceira?").
// Cores do Modo Parceiro (claro), para a pessoa reconhecer para onde vai.
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useModoParceiro } from '../../lib/modoParceiro';
import EntradaEquipe from '../EntradaEquipe';

export default function CartaoMinhaCasa() {
  const router = useRouter();
  const { ehParceiro, localAtivo, locais, definirModo } = useModoParceiro();
  const [outraCasa, setOutraCasa] = useState(false);
  if (!ehParceiro || !localAtivo) return null;

  const abrir = () => {
    definirModo('parceiro');
    router.push('/parceiro');
  };
  const nome = `${localAtivo.nome}${locais.length > 1 ? ` +${locais.length - 1}` : ''}`;

  return (
    <View style={{ marginTop: 10 }}>
      <Pressable
        style={({ pressed }) => [s.cartao, pressed && { opacity: 0.9 }]}
        onPress={abrir}
        accessibilityRole="button"
        accessibilityLabel={`${localAtivo.nome}. Abrir Modo Parceiro`}
      >
        <View style={s.icone}><Feather name="briefcase" size={19} color="#FFFFFF" /></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.nome} numberOfLines={1}>{nome}</Text>
          <Text style={s.sub}>Abrir Modo Parceiro</Text>
        </View>
        <View style={s.botao}><Text style={s.botaoTxt}>Abrir</Text></View>
      </Pressable>
      <Pressable onPress={() => setOutraCasa((v) => !v)} style={s.link} accessibilityRole="button" accessibilityState={{ expanded: outraCasa }}>
        <Text style={s.linkTxt}>{outraCasa ? 'Fechar' : 'Entrar em outra casa com código'}</Text>
      </Pressable>
      {outraCasa && <EntradaEquipe />}
    </View>
  );
}

const s = StyleSheet.create({
  cartao: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 18, backgroundColor: '#F2F2F7', minHeight: 64 },
  icone: { width: 38, height: 38, borderRadius: 11, backgroundColor: '#D0206F', alignItems: 'center', justifyContent: 'center' },
  nome: { color: '#000000', fontSize: 16, fontWeight: '700' },
  sub: { color: '#545458', fontSize: 13, marginTop: 1 },
  botao: { height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: '#D0206F', justifyContent: 'center' },
  botaoTxt: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  link: { minHeight: 36, justifyContent: 'center', alignSelf: 'flex-end', paddingHorizontal: 4 },
  linkTxt: { color: '#B8B0C8', fontSize: 13, fontWeight: '600' },
});
