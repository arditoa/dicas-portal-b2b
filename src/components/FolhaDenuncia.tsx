// 03/12/2026 — App Store 1.2 (conteúdo de usuários): folha do próprio app para o menu ⋯, denúncia e bloqueio.
// Uma janela só (Modal) com etapas: menu → (entrar) → motivo da denúncia → aviso final. Não usa o menu nativo
// (Alert), que não abre na web e empilha janelas no iPhone.
// A denúncia grava na tabela `denuncias` (alvo_tipo local | evento | avaliacao). Exige conta: sem login, oferece Entrar.
// A equipe vê em Admin › Denúncias › Conteúdo denunciado. Quem denunciou nunca é mostrado para a casa.
import BotaoPrincipal from './publico/BotaoPrincipal';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../lib/authContext';
import { supabase } from '../lib/supabase';
import { COR } from './publico/tema';

export type AlvoDenuncia = { tipo: 'local' | 'evento' | 'avaliacao'; id: string; titulo: string };
type Aviso = { titulo: string; texto?: string };
export type OpcaoMenu = {
  rotulo: string;
  icone: keyof typeof Feather.glyphMap;
  perigo?: boolean;
  /** Abre o formulário de denúncia deste alvo. */
  denunciar?: AlvoDenuncia;
  /** Ação própria (ex.: bloquear). Devolve um aviso para mostrar na folha, ou nada para fechar. */
  acao?: () => Promise<Aviso | void> | Aviso | void;
  exigeLogin?: boolean;
};

export const MOTIVOS_DENUNCIA = [
  'Conteúdo ofensivo',
  'Discriminação ou LGBTfobia',
  'Golpe ou informação falsa',
  'Nudez ou conteúdo sexual',
  'Outro',
];

type Etapa =
  | { tipo: 'menu'; titulo: string; opcoes: OpcaoMenu[] }
  | { tipo: 'login'; texto: string }
  | { tipo: 'form'; alvo: AlvoDenuncia }
  | { tipo: 'aviso'; aviso: Aviso };

/**
 * Uso: const den = useDenunciar();
 *   den.menu('Nome da casa', [{ rotulo: 'Denunciar este local', icone: 'flag', perigo: true, denunciar: { tipo: 'local', id, titulo: 'Denunciar este local' } }]);
 *   den.abrir({ tipo: 'evento', id, titulo: 'Denunciar evento' });   // direto no formulário
 *   ... e renderize {den.folha} uma vez na tela.
 */
export function useDenunciar() {
  const { user } = useAuth();
  const [etapa, setEtapa] = useState<Etapa | null>(null);

  const abrir = (alvo: AlvoDenuncia) => setEtapa(user?.id ? { tipo: 'form', alvo } : { tipo: 'login', texto: 'Para denunciar, entre ou crie sua conta.' });
  const menu = (titulo: string, opcoes: OpcaoMenu[]) => setEtapa({ tipo: 'menu', titulo, opcoes });
  const pedirLogin = (texto: string) => setEtapa({ tipo: 'login', texto });

  const folha = <Folha etapa={etapa} setEtapa={setEtapa} userId={user?.id || null} />;
  return { abrir, menu, pedirLogin, folha };
}

function Folha({ etapa, setEtapa, userId }: { etapa: Etapa | null; setEtapa: (e: Etapa | null) => void; userId: string | null }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [motivo, setMotivo] = useState<string | null>(null);
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const fechar = () => { setMotivo(null); setTexto(''); setOcupado(false); setEtapa(null); };

  const tocarOpcao = async (o: OpcaoMenu) => {
    if ((o.denunciar || o.exigeLogin) && !userId) {
      return setEtapa({ tipo: 'login', texto: o.denunciar ? 'Para denunciar, entre ou crie sua conta.' : 'Para isso, entre ou crie sua conta.' });
    }
    if (o.denunciar) return setEtapa({ tipo: 'form', alvo: o.denunciar });
    if (o.acao) {
      setOcupado(true);
      try {
        const aviso = await o.acao();
        setOcupado(false);
        if (aviso) return setEtapa({ tipo: 'aviso', aviso });
      } catch {
        setOcupado(false);
        return setEtapa({ tipo: 'aviso', aviso: { titulo: 'Não deu agora', texto: 'Tente de novo em alguns instantes.' } });
      }
    }
    fechar();
  };

  const enviar = async (alvo: AlvoDenuncia) => {
    if (!userId || !motivo) return;
    setOcupado(true);
    const { error } = await supabase.from('denuncias').insert({
      reporter_id: userId,
      alvo_tipo: alvo.tipo,
      alvo_id: alvo.id,
      motivo,
      descricao: texto.trim().slice(0, 500) || null,
    });
    setOcupado(false);
    setMotivo(null); setTexto('');
    setEtapa({ tipo: 'aviso', aviso: error
      ? { titulo: 'Não deu para enviar', texto: 'Tente de novo em alguns instantes.' }
      : { titulo: 'Denúncia enviada', texto: 'Obrigado por avisar. A equipe Dicas vai analisar com cuidado e tomar as medidas necessárias. Só a equipe vê quem denunciou.' } });
  };

  return (
    <Modal visible={!!etapa} transparent animationType="slide" onRequestClose={fechar}>
      <KeyboardAvoidingView style={s.base} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={s.veu} onPress={fechar} accessibilityRole="button" accessibilityLabel="Fechar" />
        <View style={[s.folha, { paddingBottom: insets.bottom + 16 }]}>
          <View style={s.alca} />

          {etapa?.tipo === 'menu' && (
            <>
              <Text style={s.titulo} numberOfLines={2} accessibilityRole="header">{etapa.titulo}</Text>
              <View style={[s.grupo, { marginTop: 12 }]}>
                {etapa.opcoes.map((o, i) => (
                  <Pressable
                    key={o.rotulo}
                    onPress={() => void tocarOpcao(o)}
                    disabled={ocupado}
                    style={({ pressed }) => [s.linha, i < etapa.opcoes.length - 1 && s.separador, pressed && s.pressionado]}
                    accessibilityRole="button"
                  >
                    <Feather name={o.icone} size={18} color={o.perigo ? COR.vermelho : COR.texto} />
                    <Text style={[s.linhaTxt, { flex: 1 }, o.perigo && { color: COR.vermelho }]}>{o.rotulo}</Text>
                  </Pressable>
                ))}
              </View>
              {ocupado && <ActivityIndicator color={COR.rosa} style={{ marginTop: 12 }} />}
            </>
          )}

          {etapa?.tipo === 'login' && (
            <>
              <Text style={s.titulo} accessibilityRole="header">Entre na sua conta</Text>
              <Text style={s.sub}>{etapa.texto}</Text>
              {/* 03/12/2026 — mesmo modelo do botão "Fazer check-in" */}
              <BotaoPrincipal style={{ marginTop: 16 }} icone="log-in" titulo="Entrar ou criar conta" subtitulo="Leva 1 minuto · depois você volta aqui" onPress={() => { fechar(); router.push('/(tabs)/profile' as any); }} />
            </>
          )}

          {etapa?.tipo === 'form' && (
            <>
              <Text style={s.titulo} accessibilityRole="header">{etapa.alvo.titulo}</Text>
              <Text style={s.sub}>O que está errado?</Text>
              <View style={s.grupo}>
                {MOTIVOS_DENUNCIA.map((m, i) => {
                  const marcado = motivo === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setMotivo(m)}
                      style={({ pressed }) => [s.linha, i < MOTIVOS_DENUNCIA.length - 1 && s.separador, pressed && s.pressionado]}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: marcado }}
                    >
                      <Text style={[s.linhaTxt, { flex: 1 }]}>{m}</Text>
                      <View style={[s.radio, marcado && s.radioOn]}>{marcado && <Feather name="check" size={13} color={COR.textoSobreRosa} />}</View>
                    </Pressable>
                  );
                })}
              </View>
              <TextInput
                style={s.campo}
                value={texto}
                onChangeText={setTexto}
                placeholder="Conte o que aconteceu (opcional)"
                placeholderTextColor={COR.fraco}
                multiline
                maxLength={500}
                accessibilityLabel="Detalhes da denúncia, opcional"
              />
              <BotaoPrincipal style={{ marginTop: 16 }} icone="flag" titulo="Enviar denúncia" subtitulo={motivo ? 'Vai direto para a equipe Dicas' : 'Escolha um motivo acima'} onPress={() => void enviar(etapa.alvo)} desabilitado={!motivo} carregando={ocupado} />
            </>
          )}

          {etapa?.tipo === 'aviso' && (
            <>
              {/* 03/12/2026 — confirmação com ✓ verde, para ficar claro que deu certo */}
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#34D39926', alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}><Feather name="check" size={22} color="#34D399" /></View>
              <Text style={s.titulo} accessibilityRole="header">{etapa.aviso.titulo}</Text>
              {!!etapa.aviso.texto && <Text style={s.sub}>{etapa.aviso.texto}</Text>}
              <BotaoPrincipal style={{ marginTop: 16 }} icone="check" titulo="Entendi" onPress={fechar} />
            </>
          )}

          {etapa?.tipo !== 'aviso' && (
            <Pressable onPress={fechar} style={s.cancelar} accessibilityRole="button">
              <Text style={s.cancelarTxt}>Cancelar</Text>
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  base: { flex: 1, justifyContent: 'flex-end' },
  veu: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)' },
  // Na web a folha fica centralizada e com largura de celular.
  folha: { backgroundColor: COR.fundo, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 16, paddingTop: 8, width: '100%', maxWidth: 520, alignSelf: 'center' },
  alca: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: COR.separador, marginBottom: 12 },
  titulo: { color: COR.texto, fontSize: 20, fontWeight: '800' },
  sub: { color: COR.detalhe, fontSize: 14, lineHeight: 20, marginTop: 4, marginBottom: 12 },
  grupo: { backgroundColor: COR.cartao, borderRadius: 16, overflow: 'hidden' },
  linha: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14 },
  separador: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COR.separador },
  pressionado: { backgroundColor: '#2A2142' },
  linhaTxt: { color: COR.texto, fontSize: 15, fontWeight: '600' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: COR.fraco, alignItems: 'center', justifyContent: 'center' },
  radioOn: { backgroundColor: COR.rosa, borderColor: COR.rosa },
  campo: { marginTop: 12, minHeight: 72, maxHeight: 120, backgroundColor: COR.cartao, borderRadius: 14, padding: 12, color: COR.texto, fontSize: 15, textAlignVertical: 'top' },
  botao: { marginTop: 14, height: 52, borderRadius: 16, backgroundColor: COR.rosa, alignItems: 'center', justifyContent: 'center' },
  botaoTxt: { color: COR.textoSobreRosa, fontSize: 16, fontWeight: '800' },
  cancelar: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  cancelarTxt: { color: COR.detalhe, fontSize: 15, fontWeight: '600' },
});
