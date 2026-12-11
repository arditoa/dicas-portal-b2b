// dez/2026 (B5) — Conta › "Ver e editar meu perfil": tudo o que antes abria em "Meus dados" dentro da Conta.
//   foto · nome · telefone e nascimento (e "use também como cliente" para conta de parceiro sem nascimento)
//   · status de relacionamento · gostos · onde você mora · excluir minha conta (App Store 5.1.1(v)).
// Gostos: grava SÓ a coluna gostos de perfil_privado (orientação, gênero e consentimentos ficam como estão).
import Svg, { Defs, LinearGradient as SvgDegrade, Rect, Stop } from 'react-native-svg';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { PassoGostos } from '../components/CadastroExtras';
import { AvatarEditavel, StatusRelacionamento } from '../components/PerfilFotoStatus';
import { estiloSecao, TelaPublica } from '../components/publico/TelaPublica';
import { COR } from '../components/publico/tema';
import { useAuth } from '../lib/authContext';
import { useModoParceiro } from '../lib/modoParceiro';
import { ehContaWhatsApp } from '../lib/parceiroAuth';
import { EXTRAS_VAZIO, ExtrasCadastro } from '../lib/perfilOpcoes';
import { supabase } from '../lib/supabase';
import { BOTAO } from '../components/ui/Botao';

const formatarTelefone = (t?: string | null) => {
  const d = (t || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return t || 'Não informado';
};
const formatarData = (d?: string | null) => (d ? d.split('-').reverse().join('/') : 'Não informada');
const mascaraData = (t: string) => {
  const g = t.replace(/\D/g, '').slice(0, 8);
  return g.length <= 2 ? g : g.length <= 4 ? `${g.slice(0, 2)}/${g.slice(2)}` : `${g.slice(0, 2)}/${g.slice(2, 4)}/${g.slice(4)}`;
};
const paraISO = (br: string) => {
  const [dia, mes, ano] = br.split('/');
  if (!dia || !mes || !ano || ano.length !== 4) return null;
  const iso = `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
  return Number.isNaN(new Date(iso).getTime()) ? null : iso;
};
const maisDe18 = (iso: string) => { const l = new Date(); l.setFullYear(l.getFullYear() - 18); return new Date(iso) <= l; };

export default function MeuPerfil() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { localAtivo } = useModoParceiro();
  const contaWhats = ehContaWhatsApp(user?.email);
  const [perfil, setPerfil] = useState<{ display_name: string | null; phone: string | null; birth_date: string | null } | null>(null);
  const [nome, setNome] = useState('');
  const [nasc, setNasc] = useState('');
  const [salvandoCliente, setSalvandoCliente] = useState(false);
  const [gostos, setGostos] = useState<ExtrasCadastro>(EXTRAS_VAZIO);
  const [gostosMudou, setGostosMudou] = useState(false);
  const [gostosAbertos, setGostosAbertos] = useState(false); // 03/12/2026
  const [salvandoGostos, setSalvandoGostos] = useState(false);

  useFocusEffect(useCallback(() => {
    if (!user?.id) return;
    let vivo = true;
    void supabase.from('profiles').select('display_name, phone, birth_date').eq('id', user.id).maybeSingle().then(({ data }) => { if (vivo) setPerfil(data as any); });
    void supabase.from('perfil_privado').select('gostos').eq('user_id', user.id).maybeSingle().then(({ data, error }) => {
      const g = (!error && (data as { gostos?: ExtrasCadastro['gostos'] } | null)?.gostos) || null;
      if (vivo && g) setGostos({ ...EXTRAS_VAZIO, gostos: { musica: g.musica || [], experiencia: g.experiencia || [], publico: g.publico || [] } });
    });
    return () => { vivo = false; };
  }, [user?.id]));

  if (!user?.id) {
    return <TelaPublica titulo="Meu perfil" subtitulo="Entre na sua conta para ver e editar seu perfil." >{null}</TelaPublica>;
  }

  const nomeConta = contaWhats && (!perfil?.display_name || perfil.display_name.startsWith('parceiro.'))
    ? localAtivo?.nome || 'Conta de parceiro'
    : perfil?.display_name || 'Sem nome cadastrado';
  const iniciais = (() => {
    const p = nomeConta.trim().split(/\s+/).filter((x) => /[A-Za-zÀ-ÿ]/.test(x));
    return (p.length > 1 ? p[0][0] + p[p.length - 1][0] : (p[0] || 'US').slice(0, 2)).toUpperCase();
  })();
  const whats = contaWhats ? (user.email || '').replace(/^parceiro\./, '').replace(/@.*$/, '') : '';

  const salvarCliente = async () => {
    const n = nome.trim();
    const iso = paraISO(nasc);
    if (n.length < 2) return Alert.alert('Nome', 'Digite seu nome ou nome social.');
    if (!iso) return Alert.alert('Data inválida', 'Informe a data no formato DD/MM/AAAA.');
    if (!maisDe18(iso)) return Alert.alert('Idade mínima', 'O app é para maiores de 18 anos.');
    setSalvandoCliente(true);
    const { error } = await supabase.from('profiles').update({ social_name: n, birth_date: iso }).eq('id', user.id);
    setSalvandoCliente(false);
    if (error) return Alert.alert('Meus dados', 'Não deu para salvar agora. Tente de novo em instantes.');
    setPerfil((p) => (p ? { ...p, display_name: n, birth_date: iso } : p));
    Alert.alert('Pronto!', 'Agora você também usa o app como cliente.');
  };

  const salvarGostos = async () => {
    setSalvandoGostos(true);
    // Só a coluna gostos: o upsert do PostgREST atualiza apenas as colunas enviadas.
    const { error } = await supabase.from('perfil_privado').upsert({ user_id: user.id, gostos: gostos.gostos, atualizado_em: new Date().toISOString() });
    setSalvandoGostos(false);
    if (error) return Alert.alert('Gostos', 'Não deu para salvar agora. Tente de novo em instantes.');
    setGostosMudou(false);
    Alert.alert('Pronto!', 'Seus gostos foram salvos.');
  };

  // 03/12/2026 (Apple 5.1.1(v)): excluir abre a tela de confirmação única (/excluir-conta), a mesma da Conta.

  return (
    <TelaPublica titulo="Meu perfil">
      {/* 03/12/2026 (Andrea: "talvez uma cor degradê") — cartão do perfil com o degradê da marca (rosa → roxo → azul,
          o mesmo da estrela dos Membros Fundadores), foto com aro branco, nome e contato. */}
      <View style={s.topo}>
        <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 100 100">
          <Defs>
            <SvgDegrade id="perfilTopo" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#E1306C" />
              <Stop offset="0.55" stopColor="#8B3FD9" />
              <Stop offset="1" stopColor="#3B5BDB" />
            </SvgDegrade>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill="url(#perfilTopo)" />
        </Svg>
        <AvatarEditavel userId={user.id} iniciais={iniciais} claro />
        <Text style={s.nome} numberOfLines={2}>{nomeConta}</Text>
        <Text style={s.email} numberOfLines={1}>{contaWhats ? formatarTelefone(perfil?.phone || whats) : user.email}</Text>
      </View>

      {!perfil?.birth_date && perfil !== null && (
        <>
          <Text style={estiloSecao.titulo}>Use o app também como cliente</Text>
          <View style={[estiloSecao.bloco, { padding: 14, gap: 10 }]}>
            <Text style={s.texto}>Com seu nome e data de nascimento você guarda cupons, faz check-in, entra em listas e usa o Eu vou. O nascimento não aparece para ninguém.</Text>
            <TextInput style={s.input} placeholder="Seu nome ou nome social" placeholderTextColor={COR.fraco} value={nome} onChangeText={setNome} autoCapitalize="words" keyboardAppearance="dark" />
            <TextInput style={s.input} placeholder="Data de nascimento (DD/MM/AAAA)" placeholderTextColor={COR.fraco} value={nasc} onChangeText={(t) => setNasc(mascaraData(t))} keyboardType="number-pad" maxLength={10} keyboardAppearance="dark" />
            <Pressable style={[s.botao, salvandoCliente && { opacity: 0.6 }]} onPress={() => void salvarCliente()} disabled={salvandoCliente} accessibilityRole="button">
              {salvandoCliente ? <ActivityIndicator color={COR.textoSobreRosa} /> : <Text style={s.botaoTxt}>Salvar</Text>}
            </Pressable>
          </View>
        </>
      )}

      <Text style={estiloSecao.titulo}>Meus dados</Text>
      <View style={estiloSecao.bloco}>
        <View style={[s.linha, s.separador]}>
          <Feather name="phone" size={16} color={COR.detalhe} />
          <Text style={s.linhaTxt}>Celular</Text>
          <Text style={s.linhaValor}>{formatarTelefone(perfil?.phone || whats)}</Text>
        </View>
        <View style={s.linha}>
          <Feather name="calendar" size={16} color={COR.detalhe} />
          <Text style={s.linhaTxt}>Nascimento</Text>
          <Text style={s.linhaValor}>{formatarData(perfil?.birth_date)}</Text>
        </View>
      </View>
      <Text style={s.rodape}>O nascimento não aparece para ninguém. O dia e o mês só vão para as casas se você ligar "Mimo no seu aniversário".</Text>

      <Text style={estiloSecao.titulo}>Status</Text>
      <View style={[estiloSecao.bloco, { padding: 14 }]}>
        <StatusRelacionamento userId={user.id} />
      </View>

      <Text style={estiloSecao.titulo}>Meus gostos</Text>
      {/* 03/12/2026 (Andrea: "vale expandir e reduzir?") — fechado mostra só o que foi escolhido; "Editar" abre os chips. */}
      {(() => {
        const escolhidos = [...gostos.gostos.musica, ...gostos.gostos.experiencia, ...gostos.gostos.publico];
        if (!gostosAbertos) return (
          <Pressable style={({ pressed }) => [estiloSecao.bloco, s.gostosResumo, pressed && { opacity: 0.8 }]} onPress={() => setGostosAbertos(true)} accessibilityRole="button" accessibilityLabel={`Meus gostos: ${escolhidos.length ? escolhidos.join(', ') : 'nada marcado'}. Editar`}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.gostosQtd}>{escolhidos.length ? `${escolhidos.length} ${escolhidos.length === 1 ? 'escolhido' : 'escolhidos'}` : 'Nada marcado ainda'}</Text>
              <Text style={s.gostosLista} numberOfLines={2}>{escolhidos.length ? escolhidos.join(' · ') : 'Marque músicas, experiências e público para receber dicas do seu jeito.'}</Text>
            </View>
            <Text style={s.gostosEditar}>{escolhidos.length ? 'Editar' : 'Escolher'}</Text>
          </Pressable>
        );
        return (
          <View style={[estiloSecao.bloco, { padding: 14 }]}>
        <PassoGostos semTitulo valor={gostos} onMudar={(v) => { setGostos(v); setGostosMudou(true); }} />
        {gostosMudou && (
          <Pressable style={[s.botao, { marginTop: 12 }, salvandoGostos && { opacity: 0.6 }]} onPress={() => void salvarGostos()} disabled={salvandoGostos} accessibilityRole="button">
            {salvandoGostos ? <ActivityIndicator color={COR.textoSobreRosa} /> : <Text style={s.botaoTxt}>Salvar gostos</Text>}
          </Pressable>
        )}
            <Pressable onPress={() => setGostosAbertos(false)} style={{ minHeight: 40, alignItems: 'center', justifyContent: 'center', marginTop: 6 }} accessibilityRole="button"><Text style={s.gostosEditar}>Fechar</Text></Pressable>
          </View>
        );
      })()}

      <Text style={estiloSecao.titulo}>Onde você mora</Text>
      <View style={estiloSecao.bloco}>
        <Pressable style={({ pressed }) => [s.linha, pressed && { backgroundColor: '#2A2142' }]} onPress={() => router.push('/meu-bairro' as any)} accessibilityRole="button">
          <Feather name="home" size={16} color={COR.detalhe} />
          <Text style={s.linhaTxt}>Só o bairro, para dicas perto de você</Text>
          <Feather name="chevron-right" size={18} color={COR.fraco} />
        </Pressable>
      </View>

      {/* 03/12/2026 (Andrea: "aonde fazer logout sem excluir a conta?") — sair fica aqui, bem à vista, separado de excluir. */}
      <Pressable
        style={({ pressed }) => [s.sair, pressed && { opacity: 0.7 }]}
        onPress={() => Alert.alert('Sair da conta?', 'Seus dados, favoritos e cupons continuam guardados. É só entrar de novo.', [
          { text: 'Ficar', style: 'cancel' },
          { text: 'Sair', onPress: async () => { await signOut(); router.replace('/(tabs)/profile' as any); } },
        ])}
        accessibilityRole="button"
      >
        <Feather name="log-out" size={17} color={COR.texto} />
        <Text style={s.sairTxt}>Sair da conta</Text>
      </Pressable>
      <Pressable style={s.excluir} onPress={() => router.push('/excluir-conta' as any)} accessibilityRole="button">
        <Feather name="trash-2" size={16} color={COR.vermelho} />
        <Text style={s.excluirTxt}>Excluir minha conta</Text>
      </Pressable>
    </TelaPublica>
  );
}

const s = StyleSheet.create({
  // 03/12/2026 — foto no centro e o nome embaixo (como o perfil do iPhone). Antes, a dica da foto empurrava o nome para a direita.
  topo: { alignItems: 'center', gap: 4, marginTop: 12, paddingTop: 22, paddingBottom: 18, paddingHorizontal: 16, borderRadius: 24, overflow: 'hidden' },
  nome: { color: '#FFFFFF', fontSize: 21, fontWeight: '800', textAlign: 'center', marginTop: 4 },
  email: { color: 'rgba(255,255,255,0.85)', fontSize: 13.5, textAlign: 'center' },
  texto: { color: COR.detalhe, fontSize: 13, lineHeight: 18 },
  input: { backgroundColor: COR.fundo, borderRadius: 12, paddingHorizontal: 14, minHeight: 48, color: COR.texto, fontSize: 15 },
  botao: { height: 48, borderRadius: BOTAO.raio, backgroundColor: BOTAO.fundo, borderWidth: 1, borderColor: BOTAO.borda, alignItems: 'center', justifyContent: 'center' },
  botaoTxt: { color: '#FFF', fontSize: 15, fontWeight: '600' },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 50 },
  separador: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COR.separador },
  linhaTxt: { flex: 1, color: COR.texto, fontSize: 15 },
  linhaValor: { color: COR.detalhe, fontSize: 15 },
  gostosResumo: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  gostosQtd: { color: COR.texto, fontSize: 15, fontWeight: '700' },
  gostosLista: { color: COR.detalhe, fontSize: 13, lineHeight: 18, marginTop: 2 },
  gostosEditar: { color: COR.rosa, fontSize: 15, fontWeight: '700' },
  rodape: { color: COR.detalhe, fontSize: 12, lineHeight: 17, marginTop: 7, marginHorizontal: 6 },
  sair: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 52, marginTop: 28, borderRadius: 16, backgroundColor: COR.cartao },
  sairTxt: { color: COR.texto, fontSize: 16, fontWeight: '700' },
  excluir: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, marginTop: 8 },
  excluirTxt: { color: COR.vermelho, fontSize: 15, fontWeight: '700' },
});
