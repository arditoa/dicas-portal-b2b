// 10/12/2026 — "Continuar com Apple / Google / Facebook" na aba Conta (Entrar e Criar conta).
// Rodada 10/12 (tarde) — visual mais profissional:
//  • todos com a mesma altura (52), raio 14, ícone fixo à esquerda e texto centralizado;
//  • Google com o "G" oficial de 4 cores em botão escuro (manual de marca do Google);
//  • Apple primeiro no iPhone (regra 4.8 e manual da Apple); no Android, por último;
//  • com `aoEscolherEmail`, o e-mail vira um 4º botão ("Continuar com e-mail") em vez do formulário aberto;
//  • linha de confiança: só nome, e-mail e foto; nada é publicado no nome da pessoa.
import { Feather, Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { entrarCom, ProvedorSocial, provedoresLigados } from '../../lib/loginSocial';

function LogoGoogle({ tamanho = 20 }: { tamanho?: number }) {
  return (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 48 48">
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}

type Botao = { p: ProvedorSocial; rot: string; fundo: string; cor: string; borda: string };
const BOTOES: Botao[] = [
  { p: 'apple', rot: 'Continuar com Apple', fundo: '#FFFFFF', cor: '#000000', borda: '#FFFFFF' },
  { p: 'google', rot: 'Continuar com Google', fundo: '#131314', cor: '#E3E3E3', borda: '#8E918F' },
  { p: 'facebook', rot: 'Continuar com Facebook', fundo: '#1877F2', cor: '#FFFFFF', borda: '#1877F2' },
];

function Icone({ p, cor }: { p: ProvedorSocial; cor: string }) {
  if (p === 'google') return <LogoGoogle />;
  return <Ionicons name={p === 'apple' ? 'logo-apple' : 'logo-facebook'} size={p === 'apple' ? 21 : 20} color={cor} />;
}

export default function BotoesSociais({ aoEntrar, aoEscolherEmail, rotuloEmail = 'Continuar com e-mail' }: {
  aoEntrar?: () => void;
  /** Se vier, mostra o botão "Continuar com e-mail" (o formulário só abre ao tocar). Sem ele, mostra o divisor "ou com e-mail". */
  aoEscolherEmail?: () => void;
  rotuloEmail?: string;
}) {
  const [ocupado, setOcupado] = useState<ProvedorSocial | null>(null);
  const [ligados, setLigados] = useState<ProvedorSocial[]>([]);
  useEffect(() => { void provedoresLigados().then(setLigados); }, []);
  const entrar = async (p: ProvedorSocial) => {
    setOcupado(p);
    try {
      const ok = await entrarCom(p);
      if (ok) aoEntrar?.();
    } catch (e: any) {
      Alert.alert('Não deu para entrar', e?.message || 'Tente de novo ou use o e-mail.');
    } finally { setOcupado(null); }
  };
  const ordem = Platform.OS === 'ios' ? BOTOES : [...BOTOES.slice(1), BOTOES[0]];
  const lista = ordem.filter((b) => ligados.includes(b.p));
  if (!lista.length && !aoEscolherEmail) return null; // nenhum login social ligado: só o formulário de e-mail
  return (
    <View style={{ gap: 12 }}>
      {lista.map((b) => (
        <TouchableOpacity key={b.p} style={[s.btn, { backgroundColor: b.fundo, borderColor: b.borda }]} onPress={() => void entrar(b.p)}
          disabled={!!ocupado} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={b.rot}>
          <View style={s.iconeSlot}>{ocupado === b.p ? <ActivityIndicator color={b.cor} /> : <Icone p={b.p} cor={b.cor} />}</View>
          <Text style={[s.txt, { color: b.cor }]} numberOfLines={1}>{b.rot}</Text>
        </TouchableOpacity>
      ))}

      {aoEscolherEmail ? (
        <TouchableOpacity style={[s.btn, s.btnEmail]} onPress={aoEscolherEmail} disabled={!!ocupado} activeOpacity={0.85}
          accessibilityRole="button" accessibilityLabel={rotuloEmail}>
          <View style={s.iconeSlot}><Feather name="mail" size={19} color="#FFFFFF" /></View>
          <Text style={[s.txt, { color: '#FFFFFF' }]} numberOfLines={1}>{rotuloEmail}</Text>
        </TouchableOpacity>
      ) : null}

      {lista.length > 0 && <View style={s.confianca}>
        <View style={s.confiancaIcone}><Feather name="lock" size={13} color="#B7AFCB" /></View>
        <Text style={s.confiancaTxt}>Usamos só nome, e-mail e foto. Nada é publicado no seu nome.</Text>
      </View>}

      {!aoEscolherEmail && (
        <View style={s.ou}>
          <View style={s.linha} /><Text style={s.ouTxt}>ou com e-mail</Text><View style={s.linha} />
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  btn: { height: 48, borderRadius: 12, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 52 },
  iconeSlot: { position: 'absolute', left: 18, width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  txt: { fontSize: 16, fontWeight: '600', letterSpacing: 0.1 },
  btnEmail: { backgroundColor: 'transparent', borderColor: 'rgba(255,255,255,0.22)' },
  // Nota de confiança: cadeado num selo redondo, centralizado na altura do texto (que fica alinhado à esquerda, ao lado dele).
  confianca: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.08)' },
  confiancaIcone: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.07)' },
  confiancaTxt: { flex: 1, color: '#A9A1BD', fontSize: 12, lineHeight: 17, textAlign: 'left' },
  ou: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8, marginBottom: 6 },
  linha: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: '#3A3156' },
  ouTxt: { color: '#8E86A3', fontSize: 13, fontWeight: '500' },
});
