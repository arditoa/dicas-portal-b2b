// Rodada 148 — página de uma ação de marca (migração 118). Abre pela faixa "Ações da semana", pelo selo
// "Apoio · <marca>", pelo "Prove grátis" da casa/festa e pelos banners que apontam para /marca/<id>.
// dez/2026 (B7) — reorganizada (desenho "Ação de marca"):
//   topo na cor da marca (logo, "PROVE GRÁTIS · <MARCA>", "Ganhe 1 <brinde>", restantes) · Como ganhar em 3 quadros
//   · Escolha o sabor (se houver) · Onde vale hoje (bairro, distância, horário, Aberto) · festas · frase de privacidade
//   · botão fixo "Estou aqui · pegar meu brinde".
// O botão usa as MESMAS regras do PresencaMarca: registrar_presenca_marca confere localização (perto da casa), horário,
// limite ("primeiros N") e 1 por pessoa. Com várias casas, vai a casa mais perto de onde a pessoa está.
// Versão anterior: _to_delete/antes-dez-2026/src__app__marca__[id].tsx
import { Feather } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import EscolhaBrinde from '../../components/EscolhaBrinde';
import FotoComMoldura from '../../components/FotoComMoldura';
import FundoCaixaDegrade from '../../components/FundoCaixaDegrade';
import { ALTURA_BOTAO_FIXO, BotaoFixoRodape } from '../../components/publico/BotaoFixoRodape';
import { COR } from '../../components/publico/tema';
import { useAuth } from '../../lib/authContext';
import { abertoAgora } from '../../lib/horario';
import { buscarMarcasAtivas, corDaMarca, textoRestam } from '../../lib/marcas';
import { supabase } from '../../lib/supabase';

type Cupom = { id: string; titulo: string; descricao: string | null; local_id: string; local: string; bairro: string | null; cidade: string | null; foto: string | null };
type Festa = { id: string; titulo: string; data_inicio: string; foto: string | null; local: string | null; bairro: string | null };
type Acao = { id: string; marca: string; nome: string; chamada: string | null; cor: string | null; logo_url: string | null; moldura_url?: string | null; moldura_texto?: string | null; participacao?: string | null; inicio: string; fim: string; cupons: Cupom[]; festas: Festa[];
  brinde?: string | null; regra?: string | null; brinde_pergunta?: string | null; brinde_opcoes?: string[] | null;
  feitos?: number | null; restam?: number | null;
  casas?: { local_id: string; local: string; bairro: string | null; cidade: string | null; foto: string | null }[] };
type Casa = { local_id: string; local: string; bairro: string | null; cidade: string | null; foto: string | null; cupons: string[] };
type Extra = { lat: number | null; lng: number | null; horario_funcionamento: any };
type Ganho = { numero: number; opcao: string | null; quando: string };

const CHAVES_DIA = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
const br = (iso: string) => iso.slice(0, 10).split('-').reverse().slice(0, 2).join('/');
const quandoFesta = (iso: string) => {
  const d = new Date(iso);
  return `${d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '')} · ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const horaH = (h?: string | null) => {
  const m = /^(\d{1,2}):?(\d{2})?/.exec((h || '').trim());
  return m ? `${Number(m[1])}h${m[2] && m[2] !== '00' ? m[2] : ''}` : '';
};
const valeHora = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} · ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
function distKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = (x: number) => (x * Math.PI) / 180;
  const x = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}
const textoDist = (km: number) => (km < 1 ? `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m` : `${km.toFixed(1).replace('.', ',')} km`);

// Uma linha por casa: as casas da ação (128) ou, sem elas, as casas dos cupons (a mesma casa pode ter mais de um).
function casasDaAcao(a: Acao): Casa[] {
  if ((a.casas || []).length) return a.casas!.map((c) => ({ ...c, cupons: a.cupons.filter((x) => x.local_id === c.local_id).map((x) => x.titulo) }));
  const mapa = new Map<string, Casa>();
  for (const c of a.cupons) {
    const x = mapa.get(c.local_id);
    if (x) x.cupons.push(c.titulo);
    else mapa.set(c.local_id, { local_id: c.local_id, local: c.local, bairro: c.bairro, cidade: c.cidade, foto: c.foto, cupons: [c.titulo] });
  }
  return Array.from(mapa.values());
}

// "até 23h" (aberta agora), "a partir das 22h" (abre mais tarde hoje) ou "fechado hoje".
function horarioHoje(h: any): { txt: string; aberto: boolean; direita: string } {
  if (!h) return { txt: '', aberto: false, direita: '' };
  const agora = new Date();
  const dia = h[CHAVES_DIA[agora.getDay()]];
  const aberto = abertoAgora({ horario_funcionamento: h } as any, agora);
  if (aberto) return { txt: dia?.fecha ? `até ${horaH(dia.fecha)}` : 'aberto hoje', aberto: true, direita: 'Aberto' };
  if (dia?.aberto && dia.abre) {
    const [hh, mm] = dia.abre.split(':').map(Number);
    if (agora.getHours() * 60 + agora.getMinutes() < hh * 60 + (mm || 0)) return { txt: `a partir das ${horaH(dia.abre)}`, aberto: false, direita: horaH(dia.abre) };
  }
  return { txt: 'fechado hoje', aberto: false, direita: '' };
}

async function posicaoAgora(): Promise<{ lat: number; lng: number } | null> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') return null;
    const pos = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      new Promise<null>((r) => setTimeout(() => r(null), 12000)),
    ]);
    return pos ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : null;
  } catch {
    return null;
  }
}

export default function PaginaMarca() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [a, setA] = useState<Acao | null | undefined>(undefined);
  const [extras, setExtras] = useState<Record<string, Extra>>({});
  const [minhaPos, setMinhaPos] = useState<{ lat: number; lng: number } | null>(null);
  const [sabor, setSabor] = useState<string | null>(null);
  const [ganho, setGanho] = useState<Ganho | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [escolher, setEscolher] = useState<{ localId: string; pos: { lat: number; lng: number } | null } | null>(null);

  const buscar = useCallback(() => supabase.rpc('acao_marca_publica', { p_acao: id }).then(({ data, error }) => {
    if (error || !data) return setA(null);
    const x = data as Acao;
    // Festa que já passou, ou de antes do início da ação, não aparece.
    const inicio = new Date(`${x.inicio}T00:00:00-03:00`).getTime();
    x.festas = (x.festas || []).filter((f) => { const t = new Date(f.data_inicio).getTime(); return t >= inicio && t + 12 * 3600e3 > Date.now(); });
    setA(x);
  }, () => setA(null)), [id]);

  useEffect(() => {
    void buscar();
    // "Restam 37" acompanha quem vai ganhando.
    const t = setInterval(() => { void buscar(); }, 30 * 1000);
    return () => clearInterval(t);
  }, [buscar]);

  // Já ganhou nesta ação? (1 por pessoa) — mostra o vale.
  useEffect(() => {
    if (!user || !id) return;
    supabase.rpc('minha_presenca_marca', { p_acao: id }).then(({ data }) => {
      if (data && typeof data === 'object' && (data as any).numero) setGanho(data as Ganho);
    }, () => {});
  }, [id, user?.id]);

  // Coordenadas e horário das casas (para distância, "Aberto" e escolher a casa mais perto).
  const idsCasas = a ? casasDaAcao(a).map((c) => c.local_id).join(',') : '';
  useEffect(() => {
    if (!idsCasas) return;
    let vivo = true;
    (supabase.from('locais') as any).select('id, lat, lng, horario_funcionamento').in('id', idsCasas.split(',')).then(({ data }: any) => {
      if (!vivo || !data) return;
      setExtras(Object.fromEntries((data as any[]).map((l) => [l.id, { lat: l.lat, lng: l.lng, horario_funcionamento: l.horario_funcionamento }])));
    }, () => {});
    // Distância sem pedir permissão: só com a localização que o celular já liberou.
    (async () => {
      try {
        const p = await Location.getForegroundPermissionsAsync();
        if (p.status !== 'granted') return;
        const u = await Location.getLastKnownPositionAsync();
        if (vivo && u) setMinhaPos({ lat: u.coords.latitude, lng: u.coords.longitude });
      } catch {}
    })();
    return () => { vivo = false; };
  }, [idsCasas]);

  const cor = corDaMarca(a ? ({ cor: a.cor } as any) : null);

  if (a === undefined) {
    return <View style={[s.tela, s.centro]}><ActivityIndicator color={COR.rosa} /></View>;
  }
  if (a === null) {
    return (
      <View style={[s.tela, s.centro, { padding: 40, gap: 10 }]}>
        <Feather name="calendar" size={26} color={COR.fraco} />
        <Text style={s.vazioTxt}>Esta ação de marca já terminou ou não está mais no ar.</Text>
        <Pressable onPress={() => router.back()} style={{ minHeight: 44, justifyContent: 'center' }} accessibilityRole="button"><Text style={s.link}>Voltar</Text></Pressable>
      </View>
    );
  }

  const casas = casasDaAcao(a);
  const brinde = a.brinde || a.chamada || a.nome;
  const opcoes = a.brinde_opcoes || [];
  const modo = a.participacao || 'ambos';
  const comPresenca = modo !== 'foto' && casas.length > 0;
  const esgotado = a.restam != null && a.restam <= 0;
  // O total da ação nunca aparece para o público (lib/marcas.ts): com limite, só "Restam X"; sem limite, "Y já ganharam".
  const restamTxt = textoRestam(a);

  const distanciaDe = (localId: string) => {
    const e = extras[localId];
    return minhaPos && e?.lat != null && e?.lng != null ? distKm(minhaPos, { lat: e.lat, lng: e.lng }) : null;
  };

  // "Estou aqui · pegar meu brinde": mesmas regras do PresencaMarca, na casa mais perto.
  const confirmar = async (opcao?: string | null, alvo?: { localId: string; pos: { lat: number; lng: number } | null }) => {
    if (enviando) return;
    if (!user) {
      return Alert.alert('Entre na sua conta', 'Para ganhar o brinde, entre ou crie sua conta (é rapidinho).', [
        { text: 'Agora não', style: 'cancel' },
        { text: 'Entrar', onPress: () => router.push('/(tabs)/profile' as any) },
      ]);
    }
    if (opcoes.length && !(opcao ?? sabor)) return Alert.alert(a.brinde_pergunta || 'Escolha o sabor', 'Escolha uma opção do brinde antes de pegar.');
    setEnviando(true);
    try {
      let pos = alvo?.pos ?? null;
      let localId = alvo?.localId ?? null;
      if (!localId) {
        pos = await posicaoAgora();
        if (casas.length === 1) localId = casas[0].local_id;
        else if (pos) {
          const p = pos;
          const perto = casas
            .map((c) => ({ c, km: extras[c.local_id]?.lat != null ? distKm(p, { lat: extras[c.local_id].lat!, lng: extras[c.local_id].lng! }) : 9999 }))
            .sort((x, y) => x.km - y.km)[0];
          localId = perto?.c.local_id ?? null;
        }
      }
      if (!localId) return Alert.alert('Localização', 'Libere a localização para confirmar em qual casa você está.');
      const { data, error } = await supabase.rpc('registrar_presenca_marca', {
        p_acao: a.id, p_local: localId, p_lat: pos?.lat ?? null, p_lng: pos?.lng ?? null, p_opcao: (opcao ?? sabor) || null,
      });
      if (error) return Alert.alert('Check-in', error.message);
      const r = (data || {}) as { status: string; numero?: number; opcao?: string | null };
      if (r.status === 'ok' || r.status === 'ja') {
        setGanho({ numero: r.numero || 0, opcao: r.opcao ?? opcao ?? sabor ?? null, quando: new Date().toISOString() });
        void buscarMarcasAtivas(true);
        void buscar();
        return;
      }
      if (r.status === 'escolha') return setEscolher({ localId, pos });
      if (r.status === 'esgotado') { void buscar(); return Alert.alert('Acabou!', `Os brindes da ${a.marca} já foram todos. Fique de olho nas próximas ações.`); }
      if (r.status === 'fora_do_horario') return Alert.alert('Ainda não', 'Esta ação vale só no horário da festa. Volte quando ela começar.');
      if (r.status === 'sem_local') return Alert.alert('Localização', 'Libere a localização para confirmar que você está na casa.');
      if (r.status === 'longe') return Alert.alert('Check-in', 'Parece que você ainda não está numa das casas da lista. Tente quando chegar.');
    } finally {
      setEnviando(false);
    }
  };

  const rodape = comPresenca && !ganho
    ? esgotado
      ? null
      : { titulo: 'Fazer check-in · pegar meu brinde', acao: () => void confirmar() }
    : null;

  return (
    <View style={s.tela}>
      <ScrollView contentContainerStyle={{ paddingBottom: (rodape ? ALTURA_BOTAO_FIXO : 0) + insets.bottom + 32 }}>
        {/* Topo na cor da marca */}
        <View style={[s.topo, { paddingTop: insets.top + 10 }]}>
          <FundoCaixaDegrade id={`marca-${a.id}`} cores={[cor, COR.fundo]} />
          {/* 01/12/2026 — voltar em círculo de 36 (área de toque 44) e compartilhar à direita. Sem logo. */}
          <View style={s.topoBotoes}>
            <Pressable onPress={() => router.back()} style={s.voltar} hitSlop={4} accessibilityRole="button" accessibilityLabel="Voltar">
              <Feather name="chevron-left" size={22} color="#FFF" />
            </Pressable>
            <Pressable
              onPress={() => Share.share({ message: `Prove grátis · ${a.marca}: ${brinde}. Vi no app Dicas LGBT+ 🏳️‍🌈` }).catch(() => {})}
              style={s.voltar}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel="Compartilhar"
            >
              <Feather name="share-2" size={16} color="#FFF" />
            </Pressable>
          </View>
          <View style={s.topoLinha}>
            <View style={s.logo}>
              {a.logo_url ? <Image source={{ uri: a.logo_url }} style={s.logoImg} resizeMode="contain" accessibilityLabel={a.marca} /> : <Text style={[s.inicial, { color: cor }]}>{a.marca.slice(0, 1).toUpperCase()}</Text>}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.apoio}>PROVE GRÁTIS · {a.marca.toUpperCase()}</Text>
              <Text style={s.ganhe} accessibilityRole="header">Ganhe 1 {brinde}</Text>
            </View>
          </View>
          {!!a.chamada && a.chamada.trim() !== brinde.trim() && <Text style={s.chamada}>{a.chamada}</Text>}
          {!!restamTxt && (
            <View style={{ marginTop: 14 }}>
              <Text style={s.restam}>{restamTxt}</Text>
            </View>
          )}
          <Text style={s.periodo}>De {br(a.inicio)} a {br(a.fim)}{a.regra ? ` · ${a.regra}` : ''}</Text>
        </View>

        <View style={{ paddingHorizontal: 16 }}>
          {/* O vale, depois de ganhar: mostrar no balcão */}
          {ganho && (
            <View style={[s.vale, { borderColor: cor }]} accessible accessibilityLabel={`Você ganhou ${brinde}${ganho.opcao ? `, ${ganho.opcao}` : ''}. Vale número ${ganho.numero}. Mostre esta tela no balcão`}>
              <View style={[s.valeTopo, { backgroundColor: `${cor}33` }]}>
                <Feather name="check-circle" size={16} color="#FFF" />
                <Text style={s.valeTopoTxt}>Você ganhou! Mostre esta tela no balcão</Text>
              </View>
              <Text style={s.valeBrinde} numberOfLines={2}>{brinde}{ganho.opcao ? ` · ${ganho.opcao}` : ''}</Text>
              <Text style={s.valeInfo}>{a.marca} · nº {ganho.numero} · {valeHora(ganho.quando)}</Text>
            </View>
          )}

          {/* Como ganhar */}
          {comPresenca && (
            <>
              <Text style={s.secao}>COMO GANHAR</Text>
              <View style={s.passos}>
                {['Vá a uma casa da lista', 'Faça o check-in', 'Mostre o vale no balcão'].map((t, i) => (
                  <View key={t} style={s.passo}>
                    <Text style={s.passoN}>{i + 1}</Text>
                    <Text style={s.passoTxt}>{t}</Text>
                  </View>
                ))}
              </View>
            </>
          )}

          {/* Escolha o sabor (opções do brinde) */}
          {comPresenca && !ganho && opcoes.length > 0 && (
            <>
              <Text style={s.secao}>{(a.brinde_pergunta || 'Escolha o sabor').toUpperCase()}</Text>
              <View style={s.sabores} accessibilityRole="radiogroup">
                {opcoes.map((o) => {
                  const on = sabor === o;
                  return (
                    <Pressable key={o} onPress={() => setSabor(on ? null : o)} style={[s.sabor, on && s.saborOn]} accessibilityRole="radio" accessibilityState={{ selected: on }}>
                      <Text style={[s.saborTxt, on && { color: '#1C1530' }]} numberOfLines={1}>{o}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          {/* Foto com a moldura da marca (quando a marca escolheu foto) */}
          {!!user && modo !== 'checkin' && (
            <View style={{ marginTop: 14 }}>
              <FotoComMoldura acaoId={a.id} marca={a.marca} nome={a.nome} cor={cor} logoUrl={a.logo_url} molduraUrl={a.moldura_url} molduraTexto={a.moldura_texto} />
            </View>
          )}

          {/* Onde vale hoje */}
          {casas.length > 0 && (
            <>
              <Text style={s.secao}>ONDE VALE HOJE</Text>
              <View style={s.lista}>
                {casas
                  .map((c) => ({ c, km: distanciaDe(c.local_id), h: horarioHoje(extras[c.local_id]?.horario_funcionamento) }))
                  .sort((x, y) => Number(y.h.aberto) - Number(x.h.aberto) || (x.km ?? 9999) - (y.km ?? 9999))
                  .map(({ c, km, h }, i, arr) => {
                    const detalhe = [c.bairro || c.cidade, km != null && km < 200 ? textoDist(km) : null, h.txt].filter(Boolean).join(' · ');
                    return (
                      <Pressable
                        key={c.local_id}
                        style={({ pressed }) => [s.linha, i < arr.length - 1 && s.borda, pressed && { backgroundColor: '#2A2142' }]}
                        onPress={() => router.push(`/business/${c.local_id}` as any)}
                        accessibilityRole="button"
                        accessibilityLabel={`${c.local}. ${detalhe}${h.aberto ? '. Aberto agora' : ''}`}
                      >
                        <View style={s.thumb}>
                          {c.foto ? <Image source={{ uri: c.foto }} style={s.thumbImg} /> : <Text style={s.thumbIni}>{c.local.slice(0, 2).toUpperCase()}</Text>}
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={s.linhaTitulo} numberOfLines={1}>{c.local}</Text>
                          {c.cupons.length > 0 && <Text style={[s.cupom, { color: cor }]} numberOfLines={1}>{c.cupons.join(' · ')}</Text>}
                          {!!detalhe && <Text style={s.linhaSub} numberOfLines={1}>{detalhe}</Text>}
                        </View>
                        {!!h.direita && <Text style={[s.estado, h.aberto && { color: COR.verde }]}>{h.direita}</Text>}
                      </Pressable>
                    );
                  })}
              </View>
            </>
          )}

          {/* Festas da ação */}
          {a.festas.length > 0 && (
            <>
              <Text style={s.secao}>FESTAS</Text>
              <View style={s.lista}>
                {a.festas.map((f, i) => (
                  <Pressable key={f.id} style={({ pressed }) => [s.linha, i < a.festas.length - 1 && s.borda, pressed && { backgroundColor: '#2A2142' }]} onPress={() => router.push(`/evento/${f.id}` as any)} accessibilityRole="button">
                    <View style={s.thumb}>
                      {f.foto ? <Image source={{ uri: f.foto }} style={s.thumbImg} /> : <Feather name="music" size={18} color={cor} />}
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[s.cupom, { color: COR.rosa }]}>{quandoFesta(f.data_inicio)}</Text>
                      <Text style={s.linhaTitulo} numberOfLines={1}>{f.titulo}</Text>
                      <Text style={s.linhaSub} numberOfLines={1}>{[f.local, f.bairro].filter(Boolean).join(' · ')}</Text>
                    </View>
                    <Feather name="chevron-right" size={16} color={COR.fraco} />
                  </Pressable>
                ))}
              </View>
            </>
          )}

          {a.cupons.length === 0 && a.festas.length === 0 && casas.length === 0 && (
            <Text style={s.dica}>Em breve as casas e festas desta ação aparecem aqui.</Text>
          )}
          {esgotado && !ganho && <Text style={[s.dica, { color: COR.vermelho }]}>Os brindes desta ação acabaram.</Text>}

          <Text style={s.dica}>A marca recebe só números somados, nunca o seu nome ou contato.</Text>
        </View>
      </ScrollView>

      {rodape && (
        <BotaoFixoRodape titulo={rodape.titulo} icone="map-pin" onPress={rodape.acao} carregando={enviando} rotulo={`Fazer check-in: pegar ${brinde}`} />
      )}

      {escolher && (
        <EscolhaBrinde
          visivel
          marca={a.marca}
          pergunta={a.brinde_pergunta}
          opcoes={opcoes}
          cor={cor}
          aoEscolher={(o) => { const alvo = escolher; setEscolher(null); setSabor(o); void confirmar(o, alvo); }}
          aoFechar={() => setEscolher(null)}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: COR.fundo },
  centro: { alignItems: 'center', justifyContent: 'center' },
  vazioTxt: { color: COR.detalhe, fontSize: 14, textAlign: 'center' },
  link: { color: COR.rosa, fontSize: 15, fontWeight: '700' },
  topo: { paddingHorizontal: 16, paddingBottom: 20, overflow: 'hidden' },
  topoBotoes: { flexDirection: 'row', justifyContent: 'space-between' },
  voltar: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  topoLinha: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 },
  logo: { width: 58, height: 58, borderRadius: 16, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  logoImg: { width: 48, height: 48 },
  inicial: { fontSize: 24, fontWeight: '900' },
  apoio: { color: '#FFFFFF', opacity: 0.85, fontSize: 12, fontWeight: '800', letterSpacing: 0.8 },
  ganhe: { color: '#FFFFFF', fontSize: 24, lineHeight: 28, fontWeight: '800', marginTop: 2 },
  chamada: { color: '#E9E4F3', fontSize: 14, lineHeight: 20, marginTop: 10 },
  restam: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  periodo: { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 6 },
  vale: { marginTop: 16, borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 16, overflow: 'hidden', paddingBottom: 12, backgroundColor: COR.cartao },
  valeTopo: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8 },
  valeTopoTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '800', flex: 1 },
  valeBrinde: { color: '#FFFFFF', fontSize: 20, fontWeight: '900', paddingHorizontal: 12, marginTop: 8 },
  valeInfo: { color: COR.detalhe, fontSize: 13, paddingHorizontal: 12, marginTop: 2 },
  secao: { color: COR.detalhe, fontSize: 13, letterSpacing: 0.4, marginTop: 18, marginBottom: 8, marginHorizontal: 4 },
  passos: { flexDirection: 'row', gap: 8 },
  passo: { flex: 1, backgroundColor: COR.cartao, borderRadius: 14, padding: 10 },
  passoN: { color: COR.rosa, fontSize: 18, fontWeight: '800' },
  passoTxt: { color: '#FFFFFF', fontSize: 13, lineHeight: 17, marginTop: 2 },
  sabores: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sabor: { flexGrow: 1, minWidth: '30%', height: 44, borderRadius: 12, borderWidth: 1, borderColor: '#3B2F58', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  saborOn: { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' },
  saborTxt: { color: '#DCD5E8', fontSize: 14, fontWeight: '700' },
  lista: { backgroundColor: COR.cartao, borderRadius: 16, overflow: 'hidden' },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10, minHeight: 58 },
  borda: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COR.separador },
  thumb: { width: 36, height: 36, borderRadius: 9, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  thumbImg: { width: 36, height: 36 },
  thumbIni: { color: '#1C1530', fontSize: 11, fontWeight: '800' },
  linhaTitulo: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  cupom: { fontSize: 12.5, fontWeight: '700', marginTop: 1 },
  linhaSub: { color: COR.detalhe, fontSize: 12, marginTop: 1 },
  estado: { color: COR.detalhe, fontSize: 13, fontWeight: '700' },
  dica: { color: COR.detalhe, fontSize: 12, lineHeight: 17, marginTop: 12, marginHorizontal: 4 },
});
