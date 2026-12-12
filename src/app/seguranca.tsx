// Segurança (migração 136): Cheguei bem, Me ajuda aqui, Emergência e contatos de confiança.
// O básico de segurança é sempre grátis. Emergência funciona até sem conta.
// dez/2026 (B11) — reorganizada (desenho "Segurança"), mesmas funções: cartão verde do Cheguei bem primeiro
// (tempos em pílulas, Começar a volta, "Vai avisar: … · Contatos"; volta em andamento com o tempo que falta,
// Cheguei bem / +15 / +30 / Cancelar), Me ajuda aqui, Emergência em 3 botões e a lista de ajuda.
// Espaço "com apoio de <marca>" no Cheguei bem: só aparece com banner de apoio na tela 'seguranca' (ApoioSeguranca).
// Versão anterior: _to_delete/antes-dez-2026/src__app__seguranca.tsx
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Alert } from '../lib/alertaWeb';
import ApoioSeguranca from '../components/ApoioSeguranca';
import TopoApp from '../components/TopoApp';
import { TituloTela } from '../components/CabecalhoTela';
import { TituloSecao } from '../components/publico/TituloSecao';
import { COR } from '../components/publico/tema';
import { useAuth } from '../lib/authContext';
import {
  abrirSms, abrirWhats, adicionarContato, casasPertoDeMim, estouAquiAgora, atualizarLocalDaVolta, cancelarVolta, CasaAjuda, casasParaPedirAjuda, chegueiBem, Contato,
  estenderVolta, iniciarVolta, linkMapa, meuPedidoDeAjuda, meusContatos, minhaPosicao, minhaVoltaAtiva, NUMEROS, PedidoAjuda, pedirAjuda,
  removerContato, telefoneBonito, textoVolta, Volta,
} from '../lib/seguranca';
import { abrirWhatsApp } from '../utils/abrirWhatsApp';

const C = { bg: COR.fundo, texto: '#FFFFFF', dim: COR.detalhe, fraco: COR.fraco, verde: COR.verde, amarelo: COR.dourado };
// O banco aceita de 10 minutos a 4 horas (iniciar_volta, migração 136).
const TEMPOS = [15, 30, 45, 60, 90];
const rotuloTempo = (m: number) => (m < 60 ? `${m} min` : m === 60 ? '1h' : `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`);
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
// 12/12/2026 — hora em que os contatos são avisados: 10 min depois do combinado (o servidor confere a cada 5 min).
const horaDoAviso = (iso: string) => hhmm(new Date(new Date(iso).getTime() + 10 * 60000).toISOString());

export default function Seguranca() {
  const router = useRouter();
  const { user } = useAuth();
  const [contatos, setContatos] = useState<Contato[]>([]);
  const [volta, setVolta] = useState<Volta | null>(null);
  const [casas, setCasas] = useState<CasaAjuda[]>([]);
  const [pedido, setPedido] = useState<PedidoAjuda | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [minutos, setMinutos] = useState(30);
  const [avisar, setAvisar] = useState(false);          // mostra a lista "avisar meus contatos" depois de começar
  const [msgAjuda, setMsgAjuda] = useState('');
  const [novoNome, setNovoNome] = useState('');
  const [novoTel, setNovoTel] = useState('');
  const [addAberto, setAddAberto] = useState(false);
  const [contatosAbertos, setContatosAbertos] = useState(false);
  const [comoAberto, setComoAberto] = useState(false);
  const insets = useSafeAreaInsets();
  // Relógio para o "Faltam N min" da volta em andamento.
  const [agoraMs, setAgoraMs] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setAgoraMs(Date.now()), 30000); return () => clearInterval(t); }, []);

  const carregar = useCallback(async () => {
    if (!user) { setCarregando(false); return; }
    const [c, v, k, p] = await Promise.all([meusContatos(), minhaVoltaAtiva(), casasParaPedirAjuda(), meuPedidoDeAjuda()]);
    setContatos(c); setVolta(v); setCasas(k); setPedido(p); setCarregando(false);
    if (v) void atualizarLocalDaVolta();
  }, [user?.id]);
  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));

  const rodar = async (chave: string, f: () => Promise<void>) => {
    setOcupado(chave);
    try { await f(); } catch (e: any) { Alert.alert('Não deu', e?.message || 'Tente de novo.'); } finally { setOcupado(null); }
  };

  // ── Cheguei bem
  // 02/12/2026 — sem contato não há a quem avisar: abre o cadastro de contato em vez de começar a volta.
  const comecar = () => (contatos.length === 0 ? (setAddAberto(true), Alert.alert('Falta um contato', 'Adicione pelo menos uma pessoa de confiança para ela receber o aviso se você não confirmar que chegou.')) : comecarVolta());
  const comecarVolta = () => rodar('comecar', async () => {
    await iniciarVolta(minutos, casas[0]?.id ?? null);
    await carregar();
    setAvisar(true);
  });
  const confirmar = () => rodar('chegou', async () => {
    await chegueiBem();
    setVolta(null); setAvisar(false);
    Alert.alert('Que bom! 💚', 'Quem te acompanha pelo app foi avisado. Se mandou o link, ele já mostra que você chegou bem.');
  });
  const estender = (m: number) => rodar('estender', async () => { const p = await estenderVolta(m); setVolta((v) => (v ? { ...v, previsao: p, status: 'a_caminho' } : v)); });
  const cancelar = () => Alert.alert('Cancelar a volta?', 'Seus amigos não vão receber alerta.', [
    { text: 'Voltar', style: 'cancel' },
    { text: 'Cancelar volta', style: 'destructive', onPress: () => rodar('cancelar', async () => { await cancelarVolta(); setVolta(null); setAvisar(false); }) },
  ]);
  const texto = volta ? textoVolta(volta.token, volta.previsao, volta.local_nome) : '';

  // ── Me ajuda aqui
  const chamarEquipe = (c: CasaAjuda) => Alert.alert(`Chamar a equipe do ${c.nome}?`, 'A equipe recebe um alerta com seu primeiro nome. Ninguém mais fica sabendo.', [
    { text: 'Voltar', style: 'cancel' },
    { text: 'Chamar', onPress: () => rodar('ajuda', async () => {
      const r = await pedirAjuda(c.id, msgAjuda);
      const texto = msgAjuda.trim();
      setMsgAjuda('');
      setPedido(await meuPedidoDeAjuda());
      // 03/12/2026 (migração 175) — além do push no app parceiro, a casa pode ter um WhatsApp da segurança:
      // a pessoa manda a mensagem pronta com um toque (o app não envia WhatsApp sozinho).
      const whats = r.whatsapp ? () => {
        const m = `🚨 Me ajuda aqui (Dicas LGBT+): estou no ${c.nome} e preciso de ajuda.${texto ? ` ${texto}` : ''}`;
        void abrirWhatsApp(r.whatsapp, m);
      } : null;
      const corpo = r.avisados === 0 && !whats
        ? 'A casa não está com notificações ligadas agora. Procure alguém da equipe ou, se for urgente, ligue 190.'
        : `${r.avisados ? 'A equipe recebeu o alerta no app. ' : ''}${whats ? 'Mande também no WhatsApp da segurança da casa. ' : ''}Fique num lugar com gente por perto. Você recebe um aviso quando alguém estiver indo até você.`;
      Alert.alert(r.repetido ? 'A equipe já foi chamada' : 'Equipe avisada', corpo, whats
        ? [{ text: 'Agora não', style: 'cancel' }, { text: 'Mandar no WhatsApp', onPress: whats }]
        : undefined);
    }) },
  ]);

  // 03/12/2026 — check-in direto do "Me ajuda aqui": casas parceiras a até 400 m
  const fazerCheckin = (c: { id: string; nome: string }) => rodar('casa', async () => {
    const r = await estouAquiAgora(c.id);
    if (r.status === 'longe') { Alert.alert('Longe da casa', `Você parece estar a ${r.metros} m do ${c.nome}. Chegue mais perto e tente de novo.`); return; }
    setCasas(await casasParaPedirAjuda());
  });
  const estouNaCasa = () => rodar('casa', async () => {
    const perto = await casasPertoDeMim();
    if (perto.length === 0) {
      Alert.alert('Nenhuma casa parceira aqui', 'Não achamos casa parceira do Dicas perto de você. Procure alguém da equipe do lugar ou, se for urgente, ligue 190.');
      return;
    }
    if (perto.length === 1) { await fazerCheckin(perto[0]); return; }
    Alert.alert('Em qual casa você está?', undefined, [
      ...perto.map((c) => ({ text: `${c.nome} · ${c.metros} m`, onPress: () => { void fazerCheckin(c); } })),
      { text: 'Voltar', style: 'cancel' as const },
    ]);
  });

  // ── Emergência
  const mandarLocalizacao = () => rodar('loc', async () => {
    if (contatos.length === 0) { setContatosAbertos(true); Alert.alert('Sem contatos', 'Cadastre um contato de confiança em Contatos, no Cheguei bem.'); return; }
    const pos = await minhaPosicao(true);
    const t = `🚨 Preciso de ajuda. ${pos ? `Estou aqui: ${linkMapa(pos.lat, pos.lng)}` : 'Não consegui pegar minha localização.'} Me liga.`;
    if (contatos.length === 1) { await abrirWhats(contatos[0].telefone, t); return; }
    Alert.alert('Mandar para quem?', 'Abre o WhatsApp com a mensagem pronta.', [
      ...contatos.map((c) => ({ text: c.nome, onPress: () => { void abrirWhats(c.telefone, t); } })),
      { text: 'Voltar', style: 'cancel' as const },
    ]);
  });

  // ── Contatos
  const salvarContato = () => rodar('contato', async () => {
    await adicionarContato(novoNome, novoTel);
    setNovoNome(''); setNovoTel(''); setAddAberto(false);
    setContatos(await meusContatos());
  });
  const apagarContato = (c: Contato) => Alert.alert(`Remover ${c.nome}?`, undefined, [
    { text: 'Voltar', style: 'cancel' },
    { text: 'Remover', style: 'destructive', onPress: () => rodar('rm', async () => { await removerContato(c.id); setContatos(await meusContatos()); }) },
  ]);

  // Tempo que falta (atualiza a cada 30 s com a tela aberta).
  const restante = (() => {
    if (!volta) return '';
    const min = Math.round((new Date(volta.previsao).getTime() - agoraMs) / 60000);
    if (min <= 0) return 'Passou do horário';
    return min >= 60 ? `Faltam ${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}` : `Faltam ${min} min`;
  })();
  const nomesAvisar = contatos.length === 0 ? 'ninguém ainda' : contatos.length === 1 ? contatos[0].nome : `${contatos.slice(0, -1).map((c) => c.nome).join(', ')} e ${contatos[contatos.length - 1].nome}`;
  const mostrarContatos = !!user && !carregando && (contatosAbertos || contatos.length === 0);

  return (
    <View style={s.tela}>
      {/* 03/12/2026 — mesmo topo das outras telas (logo + voltar) e título discreto com subtítulo */}
      <TopoApp voltar />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: insets.bottom + 48 }} keyboardShouldPersistTaps="handled">
        <View style={{ marginBottom: 14 }}><TituloTela titulo="Segurança" subtitulo="Volta para casa, ajuda na casa e emergência, num lugar só." discreto semMargem /></View>

        {/* CHEGUEI BEM — cartão verde principal */}
        <View style={[s.verde, volta?.status === 'atrasada' && { borderColor: C.amarelo }]}>
          <View style={s.cabeca}>
            <View style={s.verdeIcone}><Feather name="home" size={19} color="#0B2A1F" /></View>
            <Text style={s.verdeTit}>Cheguei bem</Text>
          </View>
          {!user ? (
            <>
              <Text style={s.verdeTexto}>Entre na sua conta para avisar seus contatos se você não chegar no horário.</Text>
              <Pressable style={s.verdeBtn} onPress={() => router.push('/(tabs)/profile' as any)} accessibilityRole="button"><Text style={s.verdeBtnTxt}>Entrar</Text></Pressable>
            </>
          ) : carregando ? (
            <ActivityIndicator color={C.verde} style={{ marginVertical: 18 }} />
          ) : volta ? (
            <>
              <Text style={[s.restante, volta.status === 'atrasada' && { color: C.amarelo }]}>{volta.status === 'atrasada' ? `Passou do horário (${hhmm(volta.previsao)})` : restante}</Text>
              <Text style={s.verdeTexto}>
                {volta.status === 'atrasada' ? 'Quem te acompanha já foi avisado. Confirme se chegou ou estenda o tempo.' : `Chegar até ${hhmm(volta.previsao)}. Se você não confirmar, seus contatos recebem o aviso às ${horaDoAviso(volta.previsao)}. Quem tem o app recebe no celular; quem só tem o link vê o aviso na página.`}
              </Text>
              <Pressable style={s.verdeBtn} onPress={confirmar} disabled={!!ocupado} accessibilityRole="button">
                {ocupado === 'chegou' ? <ActivityIndicator color="#0B2A1F" /> : <><Feather name="check" size={18} color="#0B2A1F" /><Text style={s.verdeBtnTxt}>Cheguei bem</Text></>}
              </Pressable>
              <View style={s.linha2}>
                <Pressable style={s.pilula} onPress={() => estender(15)} disabled={!!ocupado} accessibilityRole="button" accessibilityLabel="Mais 15 minutos"><Text style={s.pilulaTxt}>+15</Text></Pressable>
                <Pressable style={s.pilula} onPress={() => estender(30)} disabled={!!ocupado} accessibilityRole="button" accessibilityLabel="Mais 30 minutos"><Text style={s.pilulaTxt}>+30</Text></Pressable>
                <Pressable style={s.pilula} onPress={cancelar} disabled={!!ocupado} accessibilityRole="button" accessibilityLabel="Cancelar a volta"><Text style={s.pilulaTxt}>Cancelar</Text></Pressable>
              </View>
              <Pressable onPress={() => setAvisar(!avisar)} style={s.verdeLinha} accessibilityRole="button" accessibilityState={{ expanded: avisar }}>
                <Text style={s.verdeLinhaTxt}>Mandar o link para quem vai te acompanhar</Text>
                <Feather name={avisar ? 'chevron-up' : 'chevron-down'} size={16} color={C.verde} />
              </Pressable>
              {avisar && (
                <View style={s.avisar}>
                  {contatos.map((c) => (
                    <View key={c.id} style={s.contatoLinha}>
                      <Text style={[s.contatoNome, { flex: 1 }]}>{c.nome}</Text>
                      <Pressable style={[s.chip, { backgroundColor: '#25D366' }]} onPress={() => abrirWhats(c.telefone, texto)} accessibilityRole="button" accessibilityLabel={`Mandar pelo WhatsApp para ${c.nome}`}><Text style={s.chipTxt}>WhatsApp</Text></Pressable>
                      <Pressable style={s.chip} onPress={() => abrirSms(c.telefone, texto)} accessibilityRole="button" accessibilityLabel={`Mandar por SMS para ${c.nome}`}><Text style={s.chipTxt}>SMS</Text></Pressable>
                    </View>
                  ))}
                  <Pressable onPress={() => Share.share({ message: texto })} style={{ minHeight: 44, justifyContent: 'center' }} accessibilityRole="button"><Text style={s.link}>Mandar para outra pessoa</Text></Pressable>
                  <Text style={s.notaVerde}>Quem tem o app e abre o link recebe a notificação se você atrasar. O link some 12h depois.</Text>
                </View>
              )}
            </>
          ) : (
            <>
              {/* 03/12/2026 (Andrea: "achei confuso") — dois passos dentro do mesmo cartão: quem avisar e em quanto tempo.
                  Antes: texto longo, tempos e botão em cima e os contatos num cartão separado embaixo. */}
              <Text style={s.verdeTexto}>Se você não confirmar que chegou, avisamos quem você escolheu, com sua última localização.</Text>

              <View style={s.passo}>
                <View style={s.passoTopo}>
                  <View style={[s.passoNum, contatos.length > 0 && s.passoNumOk]}>{contatos.length > 0 ? <Feather name="check" size={12} color="#0B2A1F" /> : <Text style={s.passoNumTxt}>1</Text>}</View>
                  <Text style={s.passoTit}>Quem avisar</Text>
                  {contatos.length > 0 && (
                    <Pressable onPress={() => setContatosAbertos((v) => !v)} hitSlop={8} accessibilityRole="button" accessibilityState={{ expanded: mostrarContatos }}>
                      <Text style={[s.link, { color: C.verde }]}>{mostrarContatos ? 'Pronto' : 'Editar'}</Text>
                    </Pressable>
                  )}
                </View>
                {contatos.length > 0 && !mostrarContatos && <Text style={s.passoTxt} numberOfLines={2}>{nomesAvisar}</Text>}
                {mostrarContatos && (
                  <View style={{ marginTop: 4 }}>
                    {contatos.length === 0 && <Text style={s.passoTxt}>Até 3 pessoas de confiança (nome e celular com DDD).</Text>}
            {contatos.map((c) => (
                      <View key={c.id} style={s.contatoLinha}>
                        <View style={{ flex: 1 }}><Text style={s.contatoNome}>{c.nome}</Text><Text style={s.nota}>{telefoneBonito(c.telefone)}</Text></View>
                        <Pressable onPress={() => apagarContato(c)} style={s.icone44} accessibilityRole="button" accessibilityLabel={`Remover ${c.nome}`}><Feather name="trash-2" size={16} color={C.fraco} /></Pressable>
                      </View>
                    ))}
                    {contatos.length < 3 && (addAberto ? (
                      <View style={{ marginTop: 8 }}>
                        <TextInput value={novoNome} onChangeText={setNovoNome} placeholder="Nome" placeholderTextColor={C.fraco} style={s.input} maxLength={40} keyboardAppearance="dark" />
                        <TextInput value={novoTel} onChangeText={setNovoTel} placeholder="Celular com DDD" placeholderTextColor={C.fraco} style={s.input} keyboardType="phone-pad" maxLength={20} keyboardAppearance="dark" />
                        <Pressable style={[s.btn, { backgroundColor: COR.rosa }]} onPress={salvarContato} disabled={!!ocupado} accessibilityRole="button">
                          {ocupado === 'contato' ? <ActivityIndicator color={COR.textoSobreRosa} /> : <Text style={[s.btnTxt, { color: COR.textoSobreRosa }]}>Salvar contato</Text>}
                        </Pressable>
                      </View>
                    ) : (
                      <Pressable style={[s.btnSec, { marginTop: 10 }]} onPress={() => setAddAberto(true)} accessibilityRole="button"><Text style={s.btnSecTxt}>+ Adicionar contato</Text></Pressable>
                    ))}
                  </View>
                )}
              </View>

              <View style={[s.passo, contatos.length === 0 && { opacity: 0.45 }]}>
                <View style={s.passoTopo}>
                  <View style={s.passoNum}><Text style={s.passoNumTxt}>2</Text></View>
                  <Text style={s.passoTit}>Em quanto tempo chega em casa?</Text>
                </View>
                <View style={[s.tempos, { marginTop: 10 }]} accessibilityRole="radiogroup">
                  {TEMPOS.map((m) => {
                    const on = minutos === m;
                    return (
                      // 03/12/2026 — controle segmentado: número grande e unidade pequena embaixo; escolhido em verde
                      <Pressable key={m} style={[s.tempo, on && s.tempoOn]} onPress={() => setMinutos(m)} disabled={contatos.length === 0} accessibilityRole="radio" accessibilityState={{ selected: on, disabled: contatos.length === 0 }} accessibilityLabel={rotuloTempo(m)}>
                        <Text style={[s.tempoNum, on && { color: '#0B2A1F' }]}>{m < 60 ? m : m === 60 ? '1' : '1h30'}</Text>
                        <Text style={[s.tempoUni, on && { color: '#0B2A1F' }]}>{m < 60 ? 'min' : m === 60 ? 'hora' : ' '}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <Pressable style={[s.verdeBtn, { marginTop: 14 }, contatos.length === 0 && { opacity: 0.45 }]} onPress={contatos.length === 0 ? () => setAddAberto(true) : comecar} disabled={!!ocupado} accessibilityRole="button" accessibilityHint={contatos.length === 0 ? 'Adicione um contato primeiro' : undefined}>
                {ocupado === 'comecar' ? <ActivityIndicator color="#0B2A1F" /> : <><Feather name="navigation" size={17} color="#0B2A1F" /><Text style={s.verdeBtnTxt}>Começar a volta</Text></>}
              </Pressable>
            </>
          )}
          {/* Patrocínio do Cheguei bem: só aparece com banner de apoio no ar (banners_app, tela 'seguranca') */}
          <ApoioSeguranca />
        </View>

        {/* ME AJUDA AQUI — cartão próprio */}
        <View style={s.card}>
          <View style={s.cabeca}>
            <View style={[s.verdeIcone, { backgroundColor: COR.roxo }]}><Feather name="life-buoy" size={18} color="#FFF" /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.cardTit}>Me ajuda aqui</Text>
              <Text style={s.sub}>A equipe da casa vem até você, com discrição.</Text>
            </View>
          </View>
          {!user ? (
            <Text style={s.nota}>Entre na sua conta para chamar a equipe da casa.</Text>
          ) : (
            <>
              {pedido && (
                <View style={[s.status, { borderColor: (pedido.status === 'indo' ? C.verde : C.amarelo) + '88' }]}>
                  <Feather name={pedido.status === 'indo' ? 'user-check' : 'clock'} size={15} color={pedido.status === 'indo' ? C.verde : C.amarelo} />
                  <Text style={[s.sub, { marginTop: 0, flex: 1, color: C.texto }]}>{pedido.status === 'indo' ? `A equipe do ${pedido.casa} está indo até você.` : `Equipe do ${pedido.casa} avisada às ${hhmm(pedido.criado_em)}.`}</Text>
                </View>
              )}
              {casas.length === 0 ? (
                <>
                  {/* 03/12/2026 — o botão abria o Termômetro da noite. Agora acha a casa pela localização e faz o check-in aqui mesmo. */}
                  <Text style={s.nota}>Primeiro confirme em qual casa você está. Usamos sua localização só para isso.</Text>
                  <Pressable style={[s.btn, { backgroundColor: COR.roxo }]} onPress={estouNaCasa} disabled={!!ocupado} accessibilityRole="button">
                    {ocupado === 'casa' ? <ActivityIndicator color="#FFF" /> : <><Feather name="map-pin" size={16} color="#FFF" /><Text style={s.btnTxt}>Estou numa casa agora</Text></>}
                  </Pressable>
                </>
              ) : (
                <>
                  <TextInput value={msgAjuda} onChangeText={setMsgAjuda} placeholder="O que está acontecendo? (opcional)" placeholderTextColor={C.fraco} style={s.input} maxLength={140} keyboardAppearance="dark" />
                  {casas.map((c) => (
                    <Pressable key={c.id} style={[s.btn, { backgroundColor: COR.roxo }]} onPress={() => chamarEquipe(c)} disabled={!!ocupado} accessibilityRole="button">
                      {ocupado === 'ajuda' ? <ActivityIndicator color="#FFF" /> : <Text style={s.btnTxt}>Chamar a equipe do {c.nome}</Text>}
                    </Pressable>
                  ))}
                </>
              )}
            </>
          )}
        </View>

        {/* EMERGÊNCIA — 3 botões grandes, sempre visíveis (até sem conta) */}
        <TituloSecao texto="Emergência" />
        <View style={s.emergencia}>
          {[
            { n: '190', r: 'Polícia', url: NUMEROS.policia, forte: true },
            { n: '192', r: 'SAMU', url: NUMEROS.samu, forte: true },
            { n: '100', r: 'Direitos Humanos', url: NUMEROS.disque100, forte: false },
          ].map((e) => (
            <Pressable key={e.n} style={[s.emerg, e.forte && s.emergForte]} onPress={() => Linking.openURL(e.url)} accessibilityRole="button" accessibilityLabel={`Ligar ${e.n}, ${e.r}`}>
              <Text style={[s.emergN, e.forte && { color: '#FF6B81' }]}>{e.n}</Text>
              <Text style={[s.emergR, e.forte && { color: '#F3C2CB' }]} numberOfLines={1} adjustsFontSizeToFit>{e.r}</Text>
            </Pressable>
          ))}
        </View>

        {/* LISTA */}
        <View style={[s.lista, { marginTop: 12 }]}>
          {[
            ...(user ? [{ icone: 'send', cor: '#22A06B', txt: 'Mandar minha localização', go: mandarLocalizacao, carregando: ocupado === 'loc' }] : []),
            { icone: 'file-text', cor: '#E5484D', txt: 'Registrar uma ocorrência', go: () => router.push('/denunciar' as any) },
            { icone: 'help-circle', cor: '#6D5BD0', txt: 'Como funciona o Cheguei bem', go: () => setComoAberto((v) => !v), aberto: comoAberto },
            { icone: 'map', cor: '#3B82F6', txt: 'Serviços LGBT+ perto de você', go: () => router.push('/servicos' as any) },
            { icone: 'message-circle', cor: '#25A35A', txt: 'Disque 100 no WhatsApp', go: () => Linking.openURL(NUMEROS.disque100Whats) },
          ].map((l: any, i, arr) => (
            <View key={l.txt}>
              <Pressable style={({ pressed }) => [s.listaLinha, i < arr.length - 1 && !l.aberto && s.listaBorda, pressed && { backgroundColor: '#2A2142' }]} onPress={l.go} disabled={!!l.carregando} accessibilityRole="button" accessibilityState={l.aberto !== undefined ? { expanded: !!l.aberto } : undefined}>
                <View style={[s.listaIcone, { backgroundColor: l.cor || '#2E2545' }]}><Feather name={l.icone} size={16} color="#FFF" /></View>
                <Text style={s.listaTxt}>{l.txt}</Text>
                {l.carregando ? <ActivityIndicator color={C.texto} /> : <Feather name={l.aberto !== undefined ? (l.aberto ? 'chevron-up' : 'chevron-down') : 'chevron-right'} size={16} color={C.fraco} />}
              </Pressable>
              {l.aberto && (
                <View style={[s.como, i < arr.length - 1 && s.listaBorda]}>
                  <Text style={s.comoTxt}>1. Em Contatos, adicione até 3 pessoas (nome e celular com DDD).</Text>
                  <Text style={s.comoTxt}>2. Ao sair, escolha o tempo e toque em Começar a volta. Mande o link para elas pelo WhatsApp.</Text>
                  <Text style={s.comoTxt}>3. Chegou? Toque em Cheguei bem. Se não confirmar, elas recebem o aviso com sua última localização.</Text>
                </View>
              )}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: C.bg },
  voltar: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44, alignSelf: 'flex-start' },
  voltarTxt: { color: COR.rosa, fontSize: 16 },
  titulo: { color: C.texto, fontSize: 32, lineHeight: 38, fontWeight: '800', marginTop: 2, marginBottom: 14 },
  verde: { borderRadius: 18, padding: 16, backgroundColor: '#11261F', borderWidth: 1, borderColor: '#1D4A39', marginBottom: 12 },
  verdeIcone: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.verde, alignItems: 'center', justifyContent: 'center' },
  verdeTit: { color: C.texto, fontSize: 18, fontWeight: '800' },
  verdeTexto: { color: '#BFE9D6', fontSize: 14, lineHeight: 20, marginTop: 8, marginBottom: 12 },
  restante: { color: C.verde, fontSize: 24, fontWeight: '800', marginTop: 10 },
  verdeBtn: { flexDirection: 'row', gap: 8, height: 52, borderRadius: 14, backgroundColor: C.verde, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  verdeBtnTxt: { color: '#0B2A1F', fontSize: 17, fontWeight: '800' },
  verdeLinha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 44, marginTop: 6 },
  verdeLinhaTxt: { flex: 1, color: '#BFE9D6', fontSize: 14 },
  notaVerde: { color: '#9FD3BC', fontSize: 12, lineHeight: 17, marginTop: 4 },
  tempos: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 14, backgroundColor: '#0A1D16', borderWidth: 1, borderColor: '#1D4A39' },
  tempo: { flex: 1, height: 50, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  tempoOn: { backgroundColor: C.verde },
  tempoNum: { color: '#FFFFFF', fontSize: 17, fontWeight: '800', lineHeight: 20 }, // 1h30 fica sem unidade embaixo (o espaço mantém o alinhamento)
  tempoUni: { color: '#9FD3BC', fontSize: 11, fontWeight: '600', marginTop: 1 },
  tempoTxt: { color: '#DFF5EA', fontSize: 14, fontWeight: '700' },
  linha2: { flexDirection: 'row', gap: 8, marginTop: 8 },
  passo: { marginTop: 12, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#1D4A39' },
  passoTopo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  passoNum: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: C.verde, alignItems: 'center', justifyContent: 'center' },
  passoNumOk: { backgroundColor: C.verde },
  passoNumTxt: { color: C.verde, fontSize: 12, fontWeight: '800' },
  passoTit: { flex: 1, color: C.texto, fontSize: 15, fontWeight: '700' },
  passoTxt: { color: '#BFE9D6', fontSize: 13.5, lineHeight: 19, marginTop: 6, marginLeft: 32 },
  pilula: { flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: '#2E6B53', alignItems: 'center', justifyContent: 'center' },
  pilulaTxt: { color: '#DFF5EA', fontSize: 14, fontWeight: '700' },
  avisar: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#1F5A43', paddingTop: 4 },
  card: { backgroundColor: COR.cartao, borderRadius: 18, padding: 14, marginBottom: 12 },
  cabeca: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardTit: { color: C.texto, fontSize: 16, fontWeight: '800' },
  sub: { color: C.dim, fontSize: 13, lineHeight: 18, marginTop: 2 },
  nota: { color: C.dim, fontSize: 12, lineHeight: 17, marginTop: 8 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, minHeight: 48, marginTop: 8 },
  btnTxt: { color: '#FFF', fontSize: 15, fontWeight: '800' },
  btnSec: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COR.separador, borderRadius: 12, minHeight: 44 },
  btnSecTxt: { color: C.texto, fontSize: 14, fontWeight: '700' },
  link: { color: COR.rosa, fontSize: 14, fontWeight: '700' },
  contatoLinha: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  contatoNome: { color: C.texto, fontSize: 15, fontWeight: '700' },
  chip: { borderRadius: 10, paddingHorizontal: 12, minHeight: 44, justifyContent: 'center', backgroundColor: '#2A2938' },
  chipTxt: { color: '#FFF', fontSize: 13, fontWeight: '800' },
  icone44: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  input: { backgroundColor: COR.fundo, borderRadius: 12, color: C.texto, paddingHorizontal: 12, minHeight: 46, fontSize: 15, marginTop: 8 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 12, padding: 10, marginTop: 10 },
  secao: { color: C.dim, fontSize: 13, letterSpacing: 0.4, marginTop: 8, marginBottom: 8, marginHorizontal: 4 },
  emergencia: { flexDirection: 'row', gap: 8 },
  emerg: { flex: 1, height: 72, borderRadius: 16, backgroundColor: COR.cartao, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  emergForte: { backgroundColor: '#3A1220' },
  emergN: { color: C.texto, fontSize: 22, fontWeight: '800' },
  emergR: { color: C.dim, fontSize: 12 },
  lista: { backgroundColor: COR.cartao, borderRadius: 16, overflow: 'hidden' },
  listaLinha: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 58 },
  listaIcone: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  listaBorda: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COR.separador },
  listaTxt: { flex: 1, color: C.texto, fontSize: 15, fontWeight: '600' },
  como: { paddingHorizontal: 16, paddingBottom: 12, gap: 6 },
  comoTxt: { color: C.dim, fontSize: 13, lineHeight: 18 },
});
