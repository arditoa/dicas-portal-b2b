// 14/12/2026 — Início do parceiro: "Deixe sua agenda se preencher sozinha" (proposta "Conecte uma vez, o Dicas trabalha por você").
// Instagram · Shotgun · Sympla num cartão só, com progresso. A casa pode marcar "Não uso" (Shotgun/Sympla), guardado no aparelho.
// Tudo resolvido → vira uma linha pequena "Conectado: …" que abre Meu espaço. Nada é obrigatório (regra das lojas).
// O passo a passo detalhado do Instagram (convite de testador) continua no BannerInstagram, que aparece só se o Instagram vencer.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useIntegracaoLigada } from '../../lib/integracoes';
import { FonteStatus, fontesDaCasa, Plataforma } from '../../lib/parceiro/fontesIngresso';
import { conectarInstagram, useStatusInstagram } from '../../lib/parceiro/instagram';
import ConectarIngresso from './ConectarIngresso';
import { TIPO } from './tema';
import type { CoresParceiro } from './tema';

// Enquanto o app da Meta está em modo de teste, a casa aceita o convite de testador antes (igual ao BannerInstagram).
const EXIGE_CONVITE_TESTADOR = true;
const LINK_CONVITE = 'https://www.instagram.com/accounts/manage_access/';
const DIA = 24 * 60 * 60 * 1000;

type Linha = { chave: 'ig' | Plataforma; nome: string; desc: string; cor: string; icone: keyof typeof Feather.glyphMap };
const LINHAS: Linha[] = [
  { chave: 'ig', nome: 'Instagram', desc: 'O flyer vem direto do seu post', cor: '#C13584', icone: 'instagram' },
  { chave: 'shotgun', nome: 'Shotgun', desc: 'Festas com ingresso entram sozinhas', cor: '#111111', icone: 'tag' },
  { chave: 'sympla', nome: 'Sympla', desc: 'Festas com ingresso entram sozinhas', cor: '#F26B21', icone: 'tag' },
];

export default function CartaoConexoes({ localId, c }: { localId?: string; c: CoresParceiro }) {
  const router = useRouter();
  const igLigado = useIntegracaoLigada('ig');
  const { st: ig, ler: lerIg } = useStatusInstagram(localId);
  const [fontes, setFontes] = useState<FonteStatus[] | null>(null);
  const [naoUso, setNaoUso] = useState<Record<string, boolean>>({});
  const [abrirIngresso, setAbrirIngresso] = useState(false);

  const lerFontes = useCallback(async () => {
    if (!localId) return;
    try { setFontes(await fontesDaCasa(localId)); } catch { setFontes([]); }
  }, [localId]);
  useEffect(() => { void lerFontes(); }, [lerFontes]);
  useEffect(() => {
    if (!localId) return;
    AsyncStorage.getItem(`conexoes_nao_uso_${localId}`).then((v) => { if (v) setNaoUso(JSON.parse(v)); }).catch(() => {});
  }, [localId]);

  if (!localId || fontes === null || ig === undefined) return null;

  const igOk = !!ig?.conectado && !ig.vencido;
  const diasIg = ig?.expira_em ? Math.ceil((new Date(ig.expira_em).getTime() - Date.now()) / DIA) : null;
  const igVencendo = igOk && diasIg != null && diasIg <= 7;
  const mostrarIg = igLigado !== false || !!ig?.conectado;
  const linhas = LINHAS.filter((l) => l.chave !== 'ig' || mostrarIg);
  const conectado = (k: Linha['chave']) => (k === 'ig' ? igOk : fontes.some((f) => f.plataforma === k));
  const resolvido = (k: Linha['chave']) => conectado(k) || (k !== 'ig' && !!naoUso[k]);
  const feitos = linhas.filter((l) => resolvido(l.chave)).length;

  const marcarNaoUso = (k: string) => {
    const novo = { ...naoUso, [k]: true };
    setNaoUso(novo);
    AsyncStorage.setItem(`conexoes_nao_uso_${localId}`, JSON.stringify(novo)).catch(() => {});
  };

  const conectarIg = () => {
    const ir = async () => { try { await conectarInstagram(localId); await lerIg(); } catch (e: any) { Alert.alert('Instagram', e?.message || 'Não deu certo. Tente de novo.'); } };
    if (!EXIGE_CONVITE_TESTADOR || ig?.vencido) return void ir();
    Alert.alert('Conectar o Instagram', 'Precisa ser conta profissional (Empresa ou Criador). O app só lê seus posts; nunca publica nada.\n\n1. Aceite o convite do Dicas no Instagram (Configurações › Apps e sites › Convites de testador).\n2. Volte aqui e conecte.', [
      { text: 'Agora não', style: 'cancel' },
      { text: 'Abrir convite', onPress: () => void Linking.openURL(LINK_CONVITE).catch(() => {}) },
      { text: 'Já aceitei, conectar', onPress: () => void ir() },
    ]);
  };

  const tocar = (l: Linha) => {
    if (l.chave === 'ig') return conectarIg();
    Alert.alert(l.nome, `Conecte uma vez e as festas da casa no ${l.nome} entram sozinhas no Início para você confirmar, com o link do ingresso.`, [
      { text: 'Agora não', style: 'cancel' },
      { text: 'Não uso', onPress: () => marcarNaoUso(l.chave) },
      { text: 'Conectar', onPress: () => setAbrirIngresso(true) },
    ]);
  };

  const modal = <ConectarIngresso visivel={abrirIngresso} localId={localId} aoFechar={() => setAbrirIngresso(false)} aoMudar={() => void lerFontes()} />;

  // Tudo resolvido: uma linha pequena (e o aviso de Instagram vencendo, se for o caso).
  if (feitos === linhas.length && !igVencendo) {
    const nomes = linhas.filter((l) => conectado(l.chave)).map((l) => l.nome);
    if (nomes.length === 0) return null;
    return (
      <Pressable onPress={() => router.push('/parceiro/espaco' as any)} style={({ pressed }) => [s.linhaPeq, pressed && { opacity: 0.6 }]} accessibilityRole="button" accessibilityLabel={`Conectado: ${nomes.join(', ')}`}>
        <Feather name="check-circle" size={15} color={c.verde} />
        <Text style={[TIPO.legenda, { color: c.secundario, flex: 1 }]} numberOfLines={1}>Conectado: {nomes.join(', ')}</Text>
        <Feather name="chevron-right" size={14} color={c.seta} />
      </Pressable>
    );
  }

  return (
    <View style={[s.cartao, { backgroundColor: c.bloco, borderColor: c.rosa }]}>
      <View style={s.topo}>
        <Text style={[s.etiqueta, { color: c.rosa }]}>CONECTE UMA VEZ</Text>
        <Text style={[TIPO.legenda, { color: c.secundario }]}>{feitos} de {linhas.length}</Text>
      </View>
      <Text style={[s.titulo, { color: c.texto }]}>Deixe sua agenda se preencher sozinha</Text>
      <View style={[s.barra, { backgroundColor: c.separador }]}>
        <View style={[s.barraCheia, { backgroundColor: c.verde, width: `${Math.round((feitos / linhas.length) * 100)}%` }]} />
      </View>
      {linhas.map((l, i) => {
        const ok = conectado(l.chave);
        const pulado = !ok && l.chave !== 'ig' && !!naoUso[l.chave];
        const vencendo = l.chave === 'ig' && igVencendo;
        return (
          <View key={l.chave} style={[s.linha, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.separador }]}>
            <View style={[s.icone, { backgroundColor: l.cor }]}><Feather name={l.icone} size={18} color="#FFFFFF" /></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[TIPO.textoForte, { color: c.texto, fontSize: 16 }]}>{l.nome}</Text>
              <Text style={[TIPO.legenda, { color: vencendo ? '#B25E00' : c.secundario }]} numberOfLines={2}>
                {vencendo ? `Vence em ${Math.max(0, diasIg || 0)} ${diasIg === 1 ? 'dia' : 'dias'}` : ok && l.chave === 'ig' && ig?.username ? `@${ig.username}` : pulado ? 'Você não usa' : ig?.vencido && l.chave === 'ig' ? 'A conexão venceu' : l.desc}
              </Text>
            </View>
            {ok && !vencendo ? (
              <View style={s.ok}><Feather name="check" size={16} color={c.verde} /><Text style={[s.okTxt, { color: c.verde }]}>Conectado</Text></View>
            ) : pulado ? (
              <TouchableOpacity onPress={() => setAbrirIngresso(true)} style={[s.botao, { borderWidth: 1, borderColor: c.separador }]} accessibilityRole="button" accessibilityLabel={`Conectar ${l.nome}`}>
                <Text style={[s.botaoTxt, { color: c.texto }]}>Conectar</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={() => tocar(l)} style={[s.botao, { backgroundColor: c.rosa }]} accessibilityRole="button" accessibilityLabel={`${vencendo || ig?.vencido ? 'Reconectar' : 'Conectar'} ${l.nome}`}>
                <Text style={s.botaoTxt}>{vencendo || (l.chave === 'ig' && ig?.vencido) ? 'Reconectar' : 'Conectar'}</Text>
              </TouchableOpacity>
            )}
          </View>
        );
      })}
      {modal}
    </View>
  );
}

const s = StyleSheet.create({
  cartao: { borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 4, marginBottom: 12 },
  topo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  etiqueta: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },
  titulo: { fontSize: 20, lineHeight: 25, fontWeight: '700', marginTop: 4 },
  barra: { height: 6, borderRadius: 3, marginTop: 10, marginBottom: 4, overflow: 'hidden' },
  barraCheia: { height: 6, borderRadius: 3 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  icone: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  ok: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  okTxt: { fontSize: 14, fontWeight: '600' },
  botao: { minHeight: 36, borderRadius: 18, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  botaoTxt: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  linhaPeq: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 4, marginBottom: 8 },
});
