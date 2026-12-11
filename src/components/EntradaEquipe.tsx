// Etapa 6 — na aba Conta do app cliente:
//   • "Tenho um código de equipe": quem recebeu o convite (8 letras) entra com a própria conta e o Modo parceiro
//     abre já com a casa (aceitar_convite_equipe, migração 099). Precisa de conta de verdade.
//   • "Sou da equipe da porta": código da casa + senha de 6 números, sem conta (login anônimo + entrar_modo_porta).
//     Mostra os erros do banco e o bloqueio depois de várias tentativas. O acesso vale até as 6h e sai sozinho
//     (o modoParceiro recarrega na hora de vencer e encerra a sessão anônima).
//   • Aparelho da porta conectado (sessão anônima): mostra até quando vale, "Abrir a porta" e "Sair do modo porta".
// 03/12/2026: os dois cartões saíram da aba Conta (confundiam clientes). Agora ficam na tela /acesso-equipe,
// aberta pelo link discreto do rodapé da Conta. Os fluxos de código e senha não mudaram.
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { TITULO_SECAO } from '../constants/theme';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { CampoSenha } from './CampoSenha';
import { useAuth } from '../lib/authContext';
import { useModoParceiro } from '../lib/modoParceiro';
import { aceitarConvite, entrarNaPorta, hora } from '../lib/parceiro/equipe';
import { supabase } from '../lib/supabase';
import { traduzErroAuth } from '../lib/erroAuth';
import { emailDeLogin } from '../lib/parceiroAuth';
import { abrirNoApp } from '../lib/abrirNoApp';
import { URL_PORTAL } from '../lib/parceiroMenu';
import { useContaAdmin } from '../lib/admin';
import CartaoEquipeDicas from './CartaoEquipeDicas';

const C = { card: '#161520', borda: '#232230', texto: '#FFFFFF', dim: '#A0A0B2', fraco: '#626274', rosa: '#E1306C', campo: '#0F0E15', erro: '#FF7A7A' };

export default function EntradaEquipe() {
  const router = useRouter();
  const { session, user, signOut } = useAuth();
  const { recarregar, escolherLocal, definirModo, locais, localAtivo, ehParceiro } = useModoParceiro();
  const anonimo = !!user?.is_anonymous;
  const logado = !!session && !anonimo;
  const ehEquipeDicas = useContaAdmin(logado ? user?.id : null);

  const [aberto, setAberto] = useState<'convite' | 'porta' | 'portal' | null>(null);
  const [loginPortal, setLoginPortal] = useState('');
  const [senhaPortal, setSenhaPortal] = useState('');
  const [codigo, setCodigo] = useState('');
  const [pin, setPin] = useState('');
  const [apelido, setApelido] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const fechar = () => { setAberto(null); setCodigo(''); setPin(''); setErro(''); setSenhaPortal(''); };

  // 04/12/2026 — dono/gestor que já usa o Portal do Parceiro entra no app com o MESMO login (e-mail ou WhatsApp + senha).
  const abrirPortal = () => {
    if (logado && ehParceiro) { definirModo('parceiro'); router.push('/parceiro'); return; }
    if (logado) {
      // 08/12/2026: texto mais claro (antes parecia erro).
      return Alert.alert(
        'Entrar como casa?',
        `Este celular está na conta ${user?.email || 'pessoal'}, que não tem casa ligada. Para entrar com o login da casa (WhatsApp ou e-mail do portal), saímos desta conta. Depois é só entrar nela de novo.`,
        [{ text: 'Cancelar', style: 'cancel' }, { text: 'Entrar como casa', onPress: () => { void signOut().then(() => setAberto('portal')); } }],
      );
    }
    setAberto('portal');
  };

  const enviarPortal = async () => {
    setErro('');
    if (!loginPortal.trim() || !senhaPortal) return setErro('Digite o e-mail (ou WhatsApp) e a senha do portal.');
    setEnviando(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: emailDeLogin(loginPortal.trim()), password: senhaPortal });
      if (error) throw error;
      const { data } = await supabase.rpc('meus_locais_parceiro');
      if (!Array.isArray(data) || data.length === 0) {
        fechar();
        return Alert.alert('Conta sem casa ligada', 'Você entrou, mas este login ainda não tem nenhuma casa no Dicas LGBT+. Cadastre a sua no portal ou fale com a equipe Dicas.');
      }
      definirModo('parceiro');
      fechar();
      router.push('/parceiro');
    } catch (e: any) {
      setErro(traduzErroAuth(e));
    } finally {
      setEnviando(false);
    }
  };

  const abrirConvite = () => {
    if (!logado) {
      return Alert.alert('Entre na sua conta', 'Para entrar na equipe de uma casa, use a sua conta. Entre ou crie uma na aba Conta. Quem só trabalha na portaria usa "Sou da equipe da porta".');
    }
    setAberto('convite');
  };

  const enviarConvite = async () => {
    setErro('');
    setEnviando(true);
    try {
      const r = await aceitarConvite(codigo);
      await recarregar();
      escolherLocal(r.local_id);
      definirModo('parceiro');
      fechar();
      Alert.alert('Pronto!', `Você agora faz parte da equipe do ${r.nome}.`, [{ text: 'Abrir', onPress: () => router.push('/parceiro') }]);
    } catch (e: any) {
      setErro(e?.message || 'Não deu para aceitar o convite.');
    } finally {
      setEnviando(false);
    }
  };

  const enviarPorta = async () => {
    setErro('');
    if (!codigo.trim()) return setErro('Digite o código da casa.');
    if (!/^[0-9]{6}$/.test(pin)) return setErro('A senha da porta tem 6 números.');
    setEnviando(true);
    try {
      const r = await entrarNaPorta(codigo, pin, apelido);
      if (!r.ok) {
        setPin('');
        return setErro(r.restantes != null && r.restantes > 0 ? `${r.erro} Restam ${r.restantes} tentativa${r.restantes === 1 ? '' : 's'}.` : r.erro);
      }
      await recarregar();
      escolherLocal(r.local_id);
      definirModo('parceiro');
      fechar();
      Alert.alert('Porta liberada', `Você está na porta do ${r.nome} até as ${hora(r.expira_em)}. Depois disso, o acesso sai sozinho.`, [
        { text: 'Abrir', onPress: () => router.replace('/parceiro/aprovacoes') },
      ]);
    } catch (e: any) {
      setErro(e?.message || 'Não deu para entrar agora.');
    } finally {
      setEnviando(false);
    }
  };

  // Aparelho da porta (sessão anônima)
  if (anonimo) {
    const porta = locais.find((l) => l.papel === 'porta_pin');
    return (
      <View style={s.cartao}>
        <View style={s.linha}>
          <View style={s.icone}><Feather name="key" size={18} color={C.rosa} /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.titulo}>{porta ? `Modo porta · ${porta.nome}` : 'O acesso da porta terminou'}</Text>
            <Text style={s.sub}>{porta?.expira_em ? `Vale até as ${hora(porta.expira_em)}. Depois sai sozinho.` : 'Para entrar de novo, peça o código e a senha ao dono da casa.'}</Text>
          </View>
        </View>
        <View style={s.botoes}>
          {porta && (
            <TouchableOpacity style={[s.botao, s.principal]} onPress={() => { definirModo('parceiro'); router.push('/parceiro/aprovacoes'); }} accessibilityRole="button">
              <Text style={s.principalTxt}>Abrir a porta</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={s.botao} onPress={() => void signOut()} accessibilityRole="button"><Text style={s.botaoTxt}>Sair do modo porta</Text></TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View>
      {/* 08/12/2026: quem é da equipe Dicas vê o atalho certo aqui (antes caía em "Sou dono" e travava). */}
      {ehEquipeDicas && (
        <>
          <Text style={s.grupo}>Equipe Dicas</Text>
          <View style={[s.cartaoNovo, { overflow: 'hidden' }]}><CartaoEquipeDicas naLista /></View>
        </>
      )}

      {!(logado && ehParceiro) && (
        <>
          <Text style={s.grupo}>Ainda não tem casa no app</Text>
          <TouchableOpacity style={[s.cartaoNovo, s.linhaNova]} onPress={() => void abrirNoApp(`${URL_PORTAL}/cadastro`)} accessibilityRole="button" accessibilityLabel="Cadastrar minha casa. É grátis, a equipe Dicas aprova e manda o login no WhatsApp.">
            <View style={[s.iconeNovo, { backgroundColor: '#34C759' }]}><Feather name="plus" size={15} color="#FFF" /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.tituloNovo}>Cadastrar minha casa</Text>
              <Text style={s.subNovo}>É grátis. A equipe Dicas aprova e manda o login no seu WhatsApp.</Text>
            </View>
            <Feather name="chevron-right" size={16} color="#8E86A3" />
          </TouchableOpacity>
        </>
      )}

      <Text style={s.grupo}>{logado && ehParceiro ? 'Sua casa' : 'Já é parceiro'}</Text>
      <TouchableOpacity style={[s.cartaoNovo, s.linhaNova]} onPress={abrirPortal} accessibilityRole="button" accessibilityLabel="Sou dono ou gestor da casa. Entre com o login do Portal do Parceiro.">
        <View style={[s.iconeNovo, { backgroundColor: '#D0206F' }]}><Feather name="briefcase" size={15} color="#FFF" /></View>
        <View style={{ flex: 1 }}>
          <Text style={s.tituloNovo}>{logado && ehParceiro ? 'Abrir Modo Parceiro' : 'Sou dono ou gestor da casa'}</Text>
          <Text style={s.subNovo}>{logado && ehParceiro ? (localAtivo?.nome || 'Sua casa') : 'Entre com o WhatsApp e a senha que a equipe Dicas mandou.'}</Text>
        </View>
        <Feather name="chevron-right" size={16} color="#8E86A3" />
      </TouchableOpacity>
      <TouchableOpacity style={[s.cartaoNovo, s.linhaNova]} onPress={abrirConvite} accessibilityRole="button" accessibilityLabel="Tenho um código de equipe. Para gerente ou social media. O dono da casa envia o código.">
        <View style={[s.iconeNovo, { backgroundColor: '#7E57C2' }]}><Feather name="users" size={15} color="#FFF" /></View>
        <View style={{ flex: 1 }}>
          <Text style={s.tituloNovo}>Tenho um código de equipe</Text>
          <Text style={s.subNovo}>Para gerente ou social media. O dono da casa envia o código.</Text>
        </View>
        <Feather name="chevron-right" size={16} color="#8E86A3" />
      </TouchableOpacity>
      <TouchableOpacity style={[s.cartaoNovo, s.linhaNova]} onPress={() => setAberto('porta')} accessibilityRole="button" accessibilityLabel="Sou da equipe da porta. Para quem confere a entrada. Use o código da casa e a senha de 6 números.">
        <View style={[s.iconeNovo, { backgroundColor: '#E1306C' }]}><Feather name="key" size={15} color="#FFF" /></View>
        <View style={{ flex: 1 }}>
          <Text style={s.tituloNovo}>Sou da equipe da porta</Text>
          <Text style={s.subNovo}>Para quem confere a entrada. Use o código da casa e a senha de 6 números.</Text>
        </View>
        <Feather name="chevron-right" size={16} color="#8E86A3" />
      </TouchableOpacity>

      <Modal visible={!!aberto} transparent animationType="slide" onRequestClose={fechar}>
        <KeyboardAvoidingView style={s.fundo} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={s.folha}>
            <View style={s.topo}>
              <Text style={s.folhaTitulo}>{aberto === 'portal' ? 'Login do Portal do Parceiro' : aberto === 'convite' ? 'Código de equipe' : 'Equipe da porta'}</Text>
              <TouchableOpacity onPress={fechar} style={s.x} accessibilityLabel="Fechar"><Feather name="x" size={22} color={C.texto} /></TouchableOpacity>
            </View>
            {aberto === 'portal' ? (
              <>
                <Text style={s.sub}>Use o mesmo e-mail (ou WhatsApp) e a senha com que você entra no Portal do Parceiro. O app abre direto na sua casa.</Text>
                <Text style={s.rotulo}>E-mail ou WhatsApp</Text>
                <TextInput style={s.input} value={loginPortal} onChangeText={(v) => { setLoginPortal(v); setErro(''); }} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="username" placeholder="voce@suacasa.com.br" placeholderTextColor={C.fraco} accessibilityLabel="E-mail ou WhatsApp do portal" />
                <Text style={s.rotulo}>Senha</Text>
                <CampoSenha tipo="entrar" estiloCampo={s.input} style={{ color: C.texto, fontSize: 15 }} corIcone={C.dim} value={senhaPortal} onChangeText={(v: string) => { setSenhaPortal(v); setErro(''); }} placeholder="Sua senha do portal" placeholderTextColor={C.fraco} accessibilityLabel="Senha do portal" />
                <TouchableOpacity onPress={() => void abrirNoApp(`${URL_PORTAL}/login`)} style={s.esqueci} accessibilityRole="link"><Text style={s.esqueciTxt}>Esqueci a senha do portal</Text></TouchableOpacity>
              </>
            ) : (<>
            <Text style={s.sub}>
              {aberto === 'convite'
                ? 'Digite o código de 8 letras que o dono da casa te mandou. Ele vale 7 dias e só uma vez.'
                : 'Peça ao dono da casa o código e a senha de 6 números. Não precisa ter conta. O acesso vale até as 6h e mostra só a porta e as aprovações da festa.'}
            </Text>
            <Text style={s.rotulo}>{aberto === 'convite' ? 'Código do convite' : 'Código da casa'}</Text>
            <TextInput
              style={[s.input, s.codigo]}
              value={codigo}
              onChangeText={(v) => { setCodigo(v.toUpperCase().replace(/[^A-Z0-9-]/g, '')); setErro(''); }}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={aberto === 'convite' ? 9 : 12}
              placeholder={aberto === 'convite' ? 'ABCD-EFGH' : 'Ex.: VEZPAB'}
              placeholderTextColor={C.fraco}
              accessibilityLabel={aberto === 'convite' ? 'Código do convite' : 'Código da casa'}
            />
            {aberto === 'porta' && (
              <>
                <Text style={s.rotulo}>Senha da porta</Text>
                <CampoSenha tipo="pin" estiloCampo={s.input} style={[s.codigo, s.pinTexto]} corIcone={C.dim} value={pin} onChangeText={(v) => { setPin(v.replace(/\D/g, '').slice(0, 6)); setErro(''); }} maxLength={6} placeholder="••••••" placeholderTextColor={C.fraco} accessibilityLabel="Senha da porta" />
                <Text style={s.rotulo}>Nome deste aparelho (opcional)</Text>
                <TextInput style={s.input} value={apelido} onChangeText={setApelido} maxLength={40} placeholder="Ex.: Celular da portaria" placeholderTextColor={C.fraco} accessibilityLabel="Nome deste aparelho" />
              </>
            )}
            </>)}
            {!!erro && <Text style={s.erro}>{erro}</Text>}
            <TouchableOpacity
              style={[s.enviar, enviando && { opacity: 0.6 }]}
              onPress={() => void (aberto === 'portal' ? enviarPortal() : aberto === 'convite' ? enviarConvite() : enviarPorta())}
              disabled={enviando}
              accessibilityRole="button"
            >
              {enviando ? <ActivityIndicator color="#FFF" /> : <Text style={s.enviarTxt}>{aberto === 'portal' ? 'Entrar no Modo Parceiro' : aberto === 'convite' ? 'Entrar na equipe' : 'Abrir a porta'}</Text>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  cartao: { backgroundColor: C.card, borderColor: '#3A1D2A', borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 14 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icone: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#2A1420', alignItems: 'center', justifyContent: 'center' },
  titulo: { color: C.texto, fontSize: 15 },
  // 12/12/2026 — mesmo padrão da Conta: título de grupo = TITULO_SECAO; cartão/linha/ícone/texto iguais aos de profile.tsx
  grupo: { ...TITULO_SECAO, marginTop: 24, marginBottom: 10, marginLeft: 4 },
  cartaoNovo: { backgroundColor: '#1C1530', borderRadius: 18, marginBottom: 12 },
  linhaNova: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 64, paddingVertical: 10 },
  iconeNovo: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  tituloNovo: { color: '#FFFFFF', fontSize: 15 },
  subNovo: { color: '#B8B0C8', fontSize: 12, lineHeight: 17, marginTop: 2 },
  sub: { color: C.dim, fontSize: 13, lineHeight: 18, marginTop: 2 },
  botoes: { flexDirection: 'row', gap: 8, marginTop: 12 },
  botao: { flex: 1, minHeight: 46, borderRadius: 12, borderWidth: 1, borderColor: C.borda, alignItems: 'center', justifyContent: 'center' },
  botaoTxt: { color: C.dim, fontSize: 13, fontWeight: '700' },
  principal: { backgroundColor: C.rosa, borderColor: C.rosa },
  principalTxt: { color: '#FFF', fontSize: 13, fontWeight: '800' },
  fundo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  folha: { backgroundColor: '#14131C', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16, paddingBottom: 28 },
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  folhaTitulo: { color: C.texto, fontSize: 18, fontWeight: '800' },
  x: { width: 44, height: 44, alignItems: 'flex-end', justifyContent: 'center' },
  rotulo: { color: '#B9B6CC', fontSize: 12, fontWeight: '700', marginTop: 14, marginBottom: 6 },
  input: { backgroundColor: C.campo, borderColor: C.borda, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, minHeight: 48, color: C.texto, fontSize: 15 },
  codigo: { fontSize: 22, fontWeight: '800', letterSpacing: 4, textAlign: 'center' },
  // 03/12/2026: senha da porta com o olho à direita; recuo à esquerda mantém os números no meio
  pinTexto: { color: C.texto, paddingLeft: 36 },
  erro: { color: C.erro, fontSize: 13, fontWeight: '700', marginTop: 12, lineHeight: 18 },
  enviar: { minHeight: 50, borderRadius: 14, backgroundColor: C.rosa, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  esqueci: { alignSelf: 'flex-end', minHeight: 40, justifyContent: 'center' },
  esqueciTxt: { color: '#B39DDB', fontSize: 13, fontWeight: '600' },
  enviarTxt: { color: '#FFF', fontSize: 15, fontWeight: '800' },
});
