// 03/12/2026 — Acesso da equipe (casas parceiras). Aberto pelo link discreto do rodapé da aba Conta.
// Antes os dois cartões ficavam na própria Conta, logo abaixo de "criar conta", e confundiam clientes.
// Os fluxos (código de equipe e senha da porta) são os mesmos de sempre: componente EntradaEquipe.
import { StyleSheet, Text } from 'react-native';
import EntradaEquipe from '../components/EntradaEquipe';
import { TelaPublica } from '../components/publico/TelaPublica';
import { COR } from '../components/publico/tema';

export default function AcessoEquipe() {
  return (
    <TelaPublica titulo="Acesso da equipe">
      <Text style={s.intro}>
        Área para quem trabalha em bares e casas parceiras do Dicas LGBT+. Se você só quer usar o app, não precisa disso.
      </Text>
      <EntradaEquipe />
    </TelaPublica>
  );
}

const s = StyleSheet.create({
  intro: { color: COR.detalhe, fontSize: 14, lineHeight: 20, marginTop: 4, marginBottom: 18 },
});
