// 18/12/2026 — cartão "Quem está aqui agora" · EM BREVE (Parte 1). Só em casas com check-in.
// "Me avise quando chegar" grava o interesse em public.interesse_recursos (migração 196): um por pessoa + casa + recurso.
// A casa nunca vê quem pediu; a equipe vê só o total (Modo equipe › Resumo).
import { Feather } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { listar, Pessoa, Status, statusDaCasa, VIBES } from '../../lib/quemEstaAqui';
import { CORES_PERFIL as C } from './cores';

export default function CartaoQuemEstaAqui({ localId, userId, pedirLogin, style }: { localId: string; userId: string | null; pedirLogin: () => void; style?: StyleProp<ViewStyle> }) {
  const [pediu, setPediu] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!userId) { setPediu(false); return; }
    let vivo = true;
    (supabase.from('interesse_recursos') as any).select('id').eq('local_id', localId).eq('user_id', userId).eq('recurso', 'quem_esta_aqui').maybeSingle()
      .then(({ data }: any) => { if (vivo) setPediu(!!data); }, () => {});
    return () => { vivo = false; };
  }, [localId, userId]);

  const avisar = async () => {
    if (!userId) return pedirLogin();
    setEnviando(true);
    const { error } = await (supabase.from('interesse_recursos') as any).insert({ user_id: userId, local_id: localId, recurso: 'quem_esta_aqui' });
    setEnviando(false);
    // 23505 = já tinha pedido: conta como feito
    if (error && error.code !== '23505') return Alert.alert('Não deu agora', 'Tente de novo em alguns instantes.');
    setPediu(true);
  };

  return (
    <View style={[s.cartao, style]}>
      <View style={s.linha}>
        <View style={s.icone}><Feather name="users" size={18} color="#FFF" /></View>
        <Text style={s.titulo} numberOfLines={1}>Match LGBT</Text>
        <View style={s.emBreve}><Text style={s.emBreveTxt}>EM BREVE</Text></View>
      </View>
      <Text style={s.texto}>Amizade, turma ou paquera: veja quem também está no rolê, só se você quiser aparecer.</Text>
      <Pressable
        onPress={() => void avisar()}
        disabled={pediu || enviando}
        style={({ pressed }) => [s.botao, pediu && s.botaoFeito, pressed && { opacity: 0.85 }]}
        accessibilityRole="button"
        accessibilityLabel={pediu ? 'Combinado! Vamos te avisar' : 'Me avise quando chegar'}
        accessibilityState={{ disabled: pediu, busy: enviando }}
      >
        {enviando ? <ActivityIndicator color="#FFF" /> : (
          <>
            <Feather name={pediu ? 'check' : 'bell'} size={15} color={pediu ? C.verde : '#FFF'} />
            <Text style={[s.botaoTxt, pediu && { color: C.verde }]}>{pediu ? 'Combinado! Vamos te avisar' : 'Me avise quando chegar'}</Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

// 18/12/2026 (ajuste) — aba "Quem está aqui" (EM BREVE): 6 cartazes 4:5 de EXEMPLO, desfocados (só degradês e
// silhuetas desenhadas, nenhuma foto real), e por cima o cartão com "Me avise quando chegar".
const PALETAS: [string, string, string][] = [
  ['#F0498F', '#8B5CF6', '#FDBA74'], ['#8B5CF6', '#22D3EE', '#F0498F'], ['#F59E0B', '#F0498F', '#8B5CF6'],
  ['#34D399', '#8B5CF6', '#F0498F'], ['#F0498F', '#F59E0B', '#22D3EE'], ['#6366F1', '#F0498F', '#34D399'],
];

function CartazDesfocado({ i, largura }: { i: number; largura: number }) {
  const altura = Math.round(largura * 1.25);
  const [a, b, c] = PALETAS[i % PALETAS.length];
  const id = `qea${i}`;
  return (
    <View style={{ width: largura, height: altura, borderRadius: 10, overflow: 'hidden', backgroundColor: C.cartao }}>
      <Svg width={largura} height={altura}>
        <Defs>
          <LinearGradient id={`${id}f`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={a} stopOpacity="0.55" />
            <Stop offset="1" stopColor={b} stopOpacity="0.55" />
          </LinearGradient>
          <RadialGradient id={`${id}l`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={c} stopOpacity="0.7" />
            <Stop offset="1" stopColor={c} stopOpacity="0" />
          </RadialGradient>
          {/* silhueta "desfocada": borda que some aos poucos */}
          <RadialGradient id={`${id}s`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#0F0B1A" stopOpacity="0.75" />
            <Stop offset="0.7" stopColor="#0F0B1A" stopOpacity="0.45" />
            <Stop offset="1" stopColor="#0F0B1A" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width={largura} height={altura} fill={`url(#${id}f)`} />
        <Circle cx={largura * (i % 2 ? 0.25 : 0.75)} cy={altura * 0.25} r={largura * 0.6} fill={`url(#${id}l)`} />
        <Circle cx={largura / 2} cy={altura * 0.42} r={largura * 0.26} fill={`url(#${id}s)`} />
        <Ellipse cx={largura / 2} cy={altura * 0.98} rx={largura * 0.52} ry={altura * 0.32} fill={`url(#${id}s)`} />
      </Svg>
    </View>
  );
}

// 26/12/2026 (Andrea) — quem já está visível vê as fotos direto no cartão (até 8, a mais nova primeiro). Atualiza a cada 20 s.
// Quem não entrou no Match não vê ninguém: só aparece para quem também aparece.
const COR_AV: [string, string][] = [['#F0498F', '#8B5CF6'], ['#8B5CF6', '#22D3EE'], ['#F59E0B', '#F0498F'], ['#34D399', '#8B5CF6']];
function FotosDoMatch({ localId, onAbrir }: { localId: string; onAbrir: () => void }) {
  const { width } = useWindowDimensions();
  const [gente, setGente] = useState<Pessoa[] | null>(null);
  useEffect(() => {
    let vivo = true;
    const ler = () => listar(localId).then((l) => { if (vivo) setGente([...l].sort((a, b) => b.chegou_em.localeCompare(a.chegou_em))); }, () => {});
    void ler();
    const t = setInterval(ler, 20000);
    return () => { vivo = false; clearInterval(t); };
  }, [localId]);
  if (!gente?.length) return null;
  const lado = Math.floor((width - 32 - 28 - 3 * 6) / 4); // 4 por linha dentro do cartão
  const mostrar = gente.slice(0, 8);
  const resto = gente.length - mostrar.length;
  return (
    <View style={s.fotos}>
      {mostrar.map((p, i) => {
        const vibe = VIBES.find((v) => v.k === p.vibe);
        const [a, b] = COR_AV[i % COR_AV.length];
        const ultimo = resto > 0 && i === mostrar.length - 1;
        return (
          <Pressable key={p.sessao_id} onPress={onAbrir} style={({ pressed }) => [{ width: lado, height: Math.round(lado * 1.25) }, s.foto, pressed && { opacity: 0.85 }]}
            accessibilityRole="button" accessibilityLabel={`Pessoa no Match${vibe ? `, ${vibe.t}` : ''}. Abrir o Match`}>
            {p.url
              ? <Image source={{ uri: p.url }} style={StyleSheet.absoluteFill} resizeMode="cover" />
              : <Svg style={StyleSheet.absoluteFill}><Defs><LinearGradient id={`fm${i}`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={a} /><Stop offset="1" stopColor={b} /></LinearGradient></Defs><Rect x="0" y="0" width="100%" height="100%" fill={`url(#fm${i})`} /></Svg>}
            {!p.url && !!vibe && <Text style={{ fontSize: Math.round(lado * 0.34) }}>{vibe.e}</Text>}
            {!!p.url && !!vibe && <View style={s.vibe}><Text style={{ fontSize: 11 }}>{vibe.e}</Text></View>}
            {p.eu_acenei && <View style={s.acenei}><Text style={{ fontSize: 11 }}>👋</Text></View>}
            {ultimo && <View style={s.mais}><Text style={s.maisTxt}>+{resto + 1}</Text></View>}
          </Pressable>
        );
      })}
    </View>
  );
}

// 26/12/2026 — com o recurso liberado (casa ligada no Modo equipe, ou conta da equipe em teste), a aba vira o cartão
// ao vivo: quantas pessoas estão visíveis e o botão para entrar (migração 198).
function CartaoAoVivo({ localId, st, userId, pedirLogin }: { localId: string; st: Status; userId: string | null; pedirLogin: () => void }) {
  const router = useRouter();
  const n = st.visiveis || 0;
  return (
    <View style={s.cartao}>
      <View style={s.linha}>
        <View style={[s.icone, { backgroundColor: C.rosa }]}><Feather name="users" size={18} color="#FFF" /></View>
        <Text style={s.titulo} numberOfLines={1}>Match LGBT</Text>
        {st.equipe && <View style={s.emBreve}><Text style={s.emBreveTxt}>TESTE</Text></View>}
      </View>
      <Text style={s.texto}>{!userId ? 'Amizade, turma ou paquera. Só para quem tem conta no Dicas LGBT+ (18+): entre ou crie sua conta em poucos segundos para ver quem está aqui e aparecer, se quiser.' : st.minha_sessao ? `Você está visível. ${n > 1 ? `${n - 1} ${n - 1 === 1 ? 'pessoa' : 'pessoas'} também.` : 'Está chegando gente…'}` : n ? `${n} pessoas visíveis agora. Entre no Match para ver e acenar.` : 'Está chegando gente… Entre no Match para aparecer e acenar.'}</Text>
      {!!userId && st.minha_sessao && <FotosDoMatch localId={localId} onAbrir={() => router.push(`/quem-esta-aqui/${localId}` as any)} />}
      <Pressable
        onPress={() => (userId ? router.push(`/quem-esta-aqui/${localId}` as any) : pedirLogin())}
        style={({ pressed }) => [s.botao, pressed && { opacity: 0.85 }]}
        accessibilityRole="button"
        accessibilityLabel={!userId ? 'Entrar ou criar conta' : st.minha_sessao ? 'Abrir o Match' : 'Entrar no Match'}
      >
        <Feather name={!userId ? 'user' : st.minha_sessao ? 'eye' : 'eye-off'} size={15} color="#FFF" />
        <Text style={s.botaoTxt}>{!userId ? 'Entrar ou criar conta' : st.minha_sessao ? 'Abrir o Match' : 'Entrar no Match'}</Text>
      </Pressable>
    </View>
  );
}

export function AbaQuemEstaAqui({ localId, userId, pedirLogin }: { localId: string; userId: string | null; pedirLogin: () => void }) {
  const { width } = useWindowDimensions();
  const lado = Math.floor((width - 32 - 8) / 3);
  const [st, setSt] = useState<Status | null>(null);
  useEffect(() => {
    let vivo = true;
    void statusDaCasa(localId).then((x) => { if (vivo) setSt(x); });
    return () => { vivo = false; };
  }, [localId, userId]);
  if (st?.liberado) return <CartaoAoVivo localId={localId} st={st} userId={userId} pedirLogin={pedirLogin} />;
  return (
    <View>
      <View style={s.grade} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: 6 }).map((_, i) => <CartazDesfocado key={i} i={i} largura={lado} />)}
      </View>
      <View style={s.sobre} pointerEvents="box-none">
        <CartaoQuemEstaAqui localId={localId} userId={userId} pedirLogin={pedirLogin} style={s.cartaoSobre} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  sobre: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', paddingHorizontal: 12 },
  cartaoSobre: { marginTop: 0, backgroundColor: 'rgba(28,23,48,0.96)', borderWidth: 1, borderColor: C.borda },
  cartao: { marginTop: 16, backgroundColor: C.cartao, borderRadius: 16, padding: 14 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icone: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.roxo, alignItems: 'center', justifyContent: 'center' },
  titulo: { flex: 1, color: C.texto, fontSize: 16, fontWeight: '800' },
  emBreve: { backgroundColor: C.amarelo, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  emBreveTxt: { color: '#1A1300', fontSize: 10, fontWeight: '900', letterSpacing: 0.6 },
  texto: { color: C.detalhe, fontSize: 13.5, lineHeight: 19, marginTop: 8 },
  botao: { marginTop: 12, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: '#E1306C99', backgroundColor: '#E1306C2E', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 12 },
  botaoFeito: { borderColor: 'rgba(52,211,153,0.45)', backgroundColor: 'rgba(52,211,153,0.10)' },
  botaoTxt: { color: '#FFF', fontSize: 14.5, fontWeight: '800' },
  fotos: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  foto: { borderRadius: 10, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: '#2A2140' },
  vibe: { position: 'absolute', bottom: 4, left: 4, backgroundColor: 'rgba(15,11,26,0.75)', borderRadius: 8, paddingHorizontal: 4, paddingVertical: 1 },
  acenei: { position: 'absolute', top: 4, right: 4, backgroundColor: 'rgba(15,11,26,0.75)', borderRadius: 8, paddingHorizontal: 4, paddingVertical: 1 },
  mais: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,11,26,0.65)', alignItems: 'center', justifyContent: 'center' },
  maisTxt: { color: '#FFF', fontSize: 18, fontWeight: '900' },
});
