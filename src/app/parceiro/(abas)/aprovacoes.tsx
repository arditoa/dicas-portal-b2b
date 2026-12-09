// Rodada 145 — aba Aprovações: a ÚNICA tela de operação do parceiro, para não confundir.
// Tudo o que o cliente mostra ou pede passa por aqui: QR da Lista VIP, código de check-in/cupom,
// porta da festa de hoje, pedidos de Lista VIP e check-ins a confirmar. Pensada para a noite corrida do bar.
// 01/12/2026 — redesenho estilo Apple (desenho "Aprovações" do Modo parceiro): mesmas ações, layout novo.
//   Ordem: título · Ler QR · Código · Lista VIP esperando · Reservas · Check-ins a confirmar · Entraram hoje · Em análise.
//   Versão anterior: _to_delete/antes-dez-2026/src__app__parceiro__(abas)__aprovacoes.tsx
import { pedidoFeitoEm } from '../../../lib/pedidoFeitoEm';
import { Feather, Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, StyleSheet, Text, TextInput, Vibration, View } from 'react-native';
import { BotaoPrincipal } from '../../../components/parceiro/BotaoPrincipal';
import { LinhaLista } from '../../../components/parceiro/LinhaLista';
import { ListaGrupo } from '../../../components/parceiro/ListaGrupo';
import { TelaTema } from '../../../components/parceiro/TelaTema';
import { CoresParceiro, MEDIDA, TIPO, useTemaParceiro } from '../../../components/parceiro/tema';
import { TituloGrande } from '../../../components/parceiro/TituloGrande';
import { useModoParceiro } from '../../../lib/modoParceiro';
import { PedidoVip, ReservaPendente, responderPedido, responderReserva, usePendencias } from '../../../lib/pendencias';
import { supabase } from '../../../lib/supabase';

const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
// "23h" / "23h30"
const horaCurta = (iso: string) => {
  const d = new Date(iso);
  const m = d.getMinutes();
  return `${d.getHours()}h${m ? String(m).padStart(2, '0') : ''}`;
};
const dia = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '');
const iniciais = (nome: string) => {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  const ini = partes.length > 1 ? partes[0][0] + partes[partes.length - 1][0] : (partes[0] || '?').slice(0, 2);
  return ini.toUpperCase();
};
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
// Linha de apoio do pedido: "+1 acompanhante · 4 visitas" / "Primeira vez". Sem a migração 165, só acompanhante.
const apoioDoPedido = (p: PedidoVip) => {
  const partes: string[] = [];
  if (p.acompanhantes > 0) partes.push(`+${plural(p.acompanhantes, 'acompanhante', 'acompanhantes')}`);
  if (p.visitas === 0) partes.push('Primeira vez');
  else if (p.visitas != null) partes.push(plural(p.visitas, 'visita', 'visitas'));
  return partes.length ? partes.join(' · ') : `Pediu ${dia(p.criado_em)} · ${hora(p.criado_em)}`;
};

export default function Aprovacoes() {
  const router = useRouter();
  const c = useTemaParceiro();
  const { localAtivo, pode } = useModoParceiro();
  const P = usePendencias(localAtivo, pode, 30000);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [atualizando, setAtualizando] = useState(false);
  const [camera, setCamera] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [validando, setValidando] = useState(false);
  const [permissao, pedirPermissao] = useCameraPermissions();
  const lido = useRef<string | null>(null);

  useFocusEffect(useCallback(() => { void P.recarregar(); }, [P.recarregar])); // eslint-disable-line react-hooks/exhaustive-deps

  if (!localAtivo) return null;

  const podeLista = pode('porta') || pode('lista_vip');

  // ---------- validar: QR da Lista VIP, código (pedido da festa de hoje ou check-in/cupom) ou nome ----------
  const abrirPedido = (id: string) => router.push({ pathname: '/parceiro/porta', params: { pedido: id } });
  // Nome: abre a lista da festa de hoje já filtrada (a busca é a da tela da porta).
  const podeBuscarNome = podeLista && !!P.festaHoje;
  const buscarNome = (nome: string) => {
    setCodigo(''); setCamera(false);
    router.push({ pathname: '/parceiro/porta', params: { busca: nome } });
  };
  const validar = async (bruto: string) => {
    const txt = (bruto || '').trim();
    if (!txt) return;
    const qr = /^dicasvip:([0-9a-f-]{36})$/i.exec(txt);
    if (qr) { Vibration.vibrate(60); setCamera(false); return abrirPedido(qr[1].toLowerCase()); }
    const c6 = txt.replace(/[^0-9a-z]/gi, '').toUpperCase();
    const soLetras = /^[A-Za-zÀ-ÖØ-öø-ÿ\s.'-]+$/.test(txt);
    // Não tem cara de código (6 letras e números)? Se for nome, procura na lista da festa de hoje.
    if (c6.length !== 6 || /\s/.test(txt)) {
      if (soLetras && txt.length >= 2) {
        if (podeBuscarNome) return buscarNome(txt);
        return Alert.alert('Sem festa hoje', 'A busca por nome é na Lista VIP da festa de hoje. Para check-in e cupom, digite o código de 6 letras e números.');
      }
      return Alert.alert('Código', 'O código tem 6 letras e números.');
    }
    setValidando(true);
    try {
      // 1) pedido de Lista VIP da festa de hoje (código = 6 primeiros caracteres do pedido)
      if (P.festaHoje) {
        const { data } = await supabase.from('listas_vip_solicitacoes').select('id, listas_vip!inner(evento_id)').eq('listas_vip.evento_id', P.festaHoje.id);
        const achado = ((data as { id: string }[]) || []).find((x) => x.id.replace(/-/g, '').slice(0, 6).toUpperCase() === c6);
        if (achado) { setCodigo(''); setCamera(false); Vibration.vibrate(60); return abrirPedido(achado.id); }
      }
      // 2) check-in (com ou sem cupom)
      if (!pode('checkins')) {
        if (soLetras && podeBuscarNome) return buscarNome(txt);
        return Alert.alert('Código não encontrado', 'Não achei este código na Lista VIP de hoje.');
      }
      const { data, error } = await supabase.rpc('validar_checkin', { p_codigo: c6 });
      if (error) {
        const m = error.message || '';
        // "THIAGO" tem 6 letras: se não for código, tenta como nome.
        if (/não encontrado/i.test(m) && soLetras && podeBuscarNome) return buscarNome(txt);
        return Alert.alert('Não foi possível validar',
          /não encontrado/i.test(m) ? 'Código não encontrado. Confira as letras e números.'
          : /já foi usado/i.test(m) ? 'Este código já foi usado.'
          : /expirado/i.test(m) ? 'Este código expirou. Peça para o cliente gerar outro no app.'
          : /cancelado/i.test(m) ? 'Este check-in foi cancelado.'
          : /permissão/i.test(m) ? 'Este código é de outro local.' : m);
      }
      Vibration.vibrate(120);
      setCodigo(''); setCamera(false);
      Alert.alert('Check-in confirmado ✔', (data as { cupom_id?: string | null })?.cupom_id ? 'Cupom liberado para o cliente e visita somada no cartão fidelidade.' : 'Visita somada no cartão fidelidade.');
      void P.recarregar();
    } finally { setValidando(false); }
  };
  const aoLerQR = ({ data }: { data: string }) => {
    if (lido.current === data) return;
    lido.current = data; setTimeout(() => { lido.current = null; }, 2500);
    void validar(data);
  };
  const abrirCamera = async () => {
    if (!permissao?.granted) {
      const r = await pedirPermissao();
      if (!r.granted) return Alert.alert('Câmera bloqueada', 'Libere a câmera para o Dicas LGBT+ nos Ajustes do celular. Enquanto isso, digite o código.');
    }
    setCamera(true);
  };

  const responder = async (ped: PedidoVip, status: 'aprovada' | 'rejeitada') => {
    setOcupado(ped.id);
    const r = await responderPedido(ped.id, status);
    setOcupado(null);
    if (r === 'cheia') return Alert.alert('Lista cheia', 'A Lista VIP desta festa já atingiu o limite de vagas.');
    if (r === 'sem_permissao') return Alert.alert('Sem permissão', 'O seu acesso não permite responder a Lista VIP agora.');
    if (r === 'erro') return Alert.alert('Não foi possível', 'Tente de novo em instantes.');
    Vibration.vibrate(30);
    void P.recarregar();
  };

  const aprovarTodos = (festaId: string, titulo: string, lista: PedidoVip[]) =>
    Alert.alert('Aprovar todos', `Aprovar os ${lista.length} pedidos de "${titulo}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Aprovar todos',
        onPress: async () => {
          setOcupado(festaId);
          let cheia = false;
          for (const p of lista) { const r = await responderPedido(p.id, 'aprovada'); if (r === 'cheia') { cheia = true; break; } }
          setOcupado(null);
          if (cheia) Alert.alert('Lista cheia', 'Parte dos pedidos foi aprovada; a lista atingiu o limite de vagas.');
          void P.recarregar();
        },
      },
    ]);

  const confirmarCheckin = async (codigoCheckin: string, id: string) => {
    setOcupado(id);
    const { error } = await supabase.rpc('validar_checkin', { p_codigo: codigoCheckin });
    setOcupado(null);
    if (error) return Alert.alert('Não foi possível', error.message.includes('expirado') ? 'Este código já expirou.' : error.message);
    Vibration.vibrate(30);
    void P.recarregar();
  };
  const cancelarCheckin = (id: string) =>
    Alert.alert('Cancelar check-in', 'A visita não conta no cartão fidelidade e o cupom volta para o cliente.', [
      { text: 'Voltar', style: 'cancel' },
      { text: 'Cancelar check-in', style: 'destructive', onPress: async () => { setOcupado(id); await supabase.rpc('cancelar_checkin_local', { p_checkin_id: id }); setOcupado(null); void P.recarregar(); } },
    ]);

  // pedidos agrupados por festa (a de hoje primeiro: a lista já vem por data)
  const porFesta = P.vip.reduce<Record<string, { titulo: string; data: string; itens: PedidoVip[] }>>((acc, p) => {
    (acc[p.festa.id] ||= { titulo: p.festa.titulo, data: p.festa.data_inicio, itens: [] }).itens.push(p);
    return acc;
  }, {});
  const tudoEmDia = !P.vip.length && !P.checkins.length && !P.reservas.length;
  const OCASIAO: Record<string, string> = { date: 'date', aniversario: 'aniversário', amigos: 'amigos', trabalho: 'trabalho', outro: 'outro' };
  const diaReserva = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '');
  const tratarReserva = async (rv: ReservaPendente, status: 'confirmada' | 'recusada') => {
    setOcupado(rv.id);
    const erro = await responderReserva(rv.id, status);
    setOcupado(null);
    if (erro) return Alert.alert('Não foi possível', erro);
    Vibration.vibrate(30);
    void P.recarregar();
  };
  const abrirDetalheReserva = (rv: ReservaPendente) =>
    Alert.alert(
      `${rv.nome} · ${rv.pessoas} pessoa${rv.pessoas > 1 ? 's' : ''}`,
      `${rv.area} · ${diaReserva(rv.data)} às ${rv.horario}${rv.ocasiao ? `\nOcasião: ${OCASIAO[rv.ocasiao] || rv.ocasiao}` : ''}${rv.observacao ? `\n“${rv.observacao}”` : ''}`,
      [
        { text: 'Fechar', style: 'cancel' },
        ...(rv.telefone ? [{ text: 'Chamar no WhatsApp', onPress: () => void Linking.openURL(`https://api.whatsapp.com/send?phone=${rv.telefone!.replace(/\D/g, '').replace(/^(?!55)/, '55')}`) }] : []),
      ],
    );

  const atualizar = async () => { setAtualizando(true); await P.recarregar(); setAtualizando(false); };
  const temValidar = pode('porta') || pode('lista_vip') || pode('checkins');
  const temEntraram = P.validadosHoje != null || (!!P.festaHoje && podeLista);

  return (
    <TelaTema atualizando={atualizando} aoAtualizar={atualizar}>
      <TituloGrande titulo="Aprovações" complemento="hoje" />

      {/* Validar: um lugar só para QR da Lista VIP, código de check-in/cupom e nome */}
      {temValidar && (
        <View style={{ marginTop: 8 }}>
          {camera ? (
            <View style={st.cameraCaixa}>
              <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={aoLerQR} />
              <View style={st.mira} pointerEvents="none" />
              <Pressable style={st.fecharCamera} onPress={() => setCamera(false)} accessibilityRole="button" accessibilityLabel="Fechar câmera">
                <Feather name="x" size={20} color="#FFF" />
              </Pressable>
              <Text style={st.cameraDica}>Aponte para o QR no celular do cliente</Text>
            </View>
          ) : (
            <BotaoPrincipal titulo="Ler QR do cliente" icone="maximize" onPress={() => void abrirCamera()} />
          )}
          <View style={[st.codigoBloco, { backgroundColor: c.bloco }]}>
            <Text style={[TIPO.texto, { color: c.secundario }]}>Código</Text>
            <TextInput
              style={[TIPO.texto, st.codigoInput, { color: c.texto }]}
              value={codigo}
              onChangeText={setCodigo}
              placeholder={podeLista ? 'Digite o código ou o nome' : 'Digite o código'}
              placeholderTextColor={c.secundario}
              autoCapitalize="words"
              autoCorrect={false}
              maxLength={40}
              returnKeyType="search"
              onSubmitEditing={() => void validar(codigo)}
              accessibilityLabel="Código do cliente ou nome"
              keyboardAppearance={c.escuro ? 'dark' : 'light'}
            />
            {validando ? (
              <ActivityIndicator color={c.rosa} style={st.codigoAcao} />
            ) : !!codigo.trim() && (
              <Pressable onPress={() => void validar(codigo)} style={st.codigoAcao} accessibilityRole="button" accessibilityLabel="Validar">
                {({ pressed }) => <Text style={[TIPO.textoForte, { color: c.rosa, opacity: pressed ? 0.5 : 1 }]}>Validar</Text>}
              </Pressable>
            )}
          </View>
        </View>
      )}

      {P.carregando && tudoEmDia && !P.emAnalise.length ? <ActivityIndicator color={c.rosa} style={{ marginTop: 24 }} /> : null}

      {/* Lista VIP esperando: um grupo por festa */}
      {Object.entries(porFesta).map(([fid, f]) => {
        const ehHoje = P.festaHoje?.id === fid;
        const todos = pode('lista_vip') && f.itens.length > 1;
        return (
          <ListaGrupo
            key={fid}
            titulo={ehHoje ? 'Lista VIP · esperando' : `Lista VIP · ${dia(f.data)}`}
            direita={<Text style={[TIPO.legenda, { color: c.rosa, fontWeight: '600' }]}>{f.itens.length}</Text>}
            explicacao={`${ehHoje ? 'Festa de hoje' : `Festa de ${dia(f.data)}`}: ${f.titulo}, ${horaCurta(f.data)}. Quem for aprovado recebe o QR no app.`}
          >
            {f.itens.map((p, i) => (
              <LinhaPedido
                key={p.id}
                c={c}
                nome={p.nome}
                apoio={apoioDoPedido(p)}
                ultimo={!todos && i === f.itens.length - 1}
                ocupado={ocupado === p.id}
                aoRecusar={() => void responder(p, 'rejeitada')}
                aoAprovar={() => void responder(p, 'aprovada')}
                rotuloRecusar={`Recusar ${p.nome}`}
                rotuloAprovar={`Aprovar ${p.nome}`}
              />
            ))}
            {todos ? (
              <Pressable
                onPress={() => aprovarTodos(fid, f.titulo, f.itens)}
                disabled={ocupado === fid}
                accessibilityRole="button"
                accessibilityLabel={`Aprovar todos os ${f.itens.length} pedidos`}
                style={({ pressed }) => [st.linhaAcao, pressed && { backgroundColor: c.tocando }]}
              >
                <Text style={[TIPO.texto, { color: c.rosa }]}>{ocupado === fid ? 'Aprovando…' : `Aprovar todos (${f.itens.length})`}</Text>
              </Pressable>
            ) : null}
          </ListaGrupo>
        );
      })}

      {/* Reservas esperando confirmação (Rodada 146) */}
      {P.reservas.length > 0 && (
        <ListaGrupo
          titulo="Reservas a confirmar"
          direita={<Text style={[TIPO.legenda, { color: c.rosa, fontWeight: '600' }]}>{P.reservas.length}</Text>}
          explicacao="Toque no nome para ver os detalhes."
        >
          {P.reservas.map((rv, i) => (
            <LinhaPedido
              key={rv.id}
              c={c}
              nome={`${rv.nome} · ${rv.pessoas}p`}
              apoio={`${rv.area} · ${diaReserva(rv.data)} às ${rv.horario}${rv.ocasiao ? ` · ${OCASIAO[rv.ocasiao] || rv.ocasiao}` : ''}${rv.observacao ? ' · com recado' : ''}${rv.pedidoEm ? ` · pedido ${pedidoFeitoEm(rv.pedidoEm)}` : ''}`}
              ultimo={i === P.reservas.length - 1}
              ocupado={ocupado === rv.id}
              aoAbrir={() => abrirDetalheReserva(rv)}
              aoRecusar={() => void tratarReserva(rv, 'recusada')}
              aoAprovar={() => void tratarReserva(rv, 'confirmada')}
              rotuloRecusar={`Recusar reserva de ${rv.nome}`}
              rotuloAprovar={`Confirmar reserva de ${rv.nome}`}
            />
          ))}
        </ListaGrupo>
      )}

      {/* Check-ins a confirmar */}
      {P.checkins.length > 0 && (
        <ListaGrupo
          titulo="Check-ins a confirmar"
          direita={<Text style={[TIPO.legenda, { color: c.rosa, fontWeight: '600' }]}>{P.checkins.length}</Text>}
          explicacao="Confirmam sozinhos às 6h."
        >
          {P.checkins.map((ck, i) => (
            <LinhaPedido
              key={ck.id}
              c={c}
              nome={ck.cliente}
              apoio={`${hora(ck.criado_em)} · código ${ck.codigo}${ck.cupom ? ` · cupom ${ck.cupom}` : ''}${ck.distancia != null ? ` · a ${ck.distancia} m` : ''}`}
              ultimo={i === P.checkins.length - 1}
              ocupado={ocupado === ck.id}
              aoRecusar={() => cancelarCheckin(ck.id)}
              aoAprovar={() => void confirmarCheckin(ck.codigo, ck.id)}
              rotuloRecusar={`Cancelar check-in de ${ck.cliente}`}
              rotuloAprovar={`Confirmar check-in de ${ck.cliente}`}
            />
          ))}
        </ListaGrupo>
      )}

      {/* Tudo em dia */}
      {tudoEmDia && !P.carregando && (
        <View style={st.emDia} accessible accessibilityLabel="Tudo em dia por aqui. Nada esperando resposta.">
          <Ionicons name="checkmark-circle" size={52} color={c.verde} />
          <Text style={[TIPO.textoForte, { color: c.texto, marginTop: 8 }]}>Tudo em dia por aqui</Text>
          <Text style={[TIPO.detalhe, st.emDiaSub, { color: c.secundario }]}>Nada esperando resposta. A tela se atualiza sozinha.</Text>
        </View>
      )}

      {/* Entraram hoje */}
      {temEntraram && (
        <ListaGrupo titulo="Entraram hoje">
          {P.validadosHoje != null ? <LinhaLista nome="Check-ins validados" valor={P.validadosHoje} /> : null}
          {P.festaHoje && podeLista ? (
            <LinhaLista
              nome="Lista da festa"
              detalhe={`${P.festaHoje.entraram} entraram · ${P.festaHoje.faltam} faltam`}
              onPress={() => router.push('/parceiro/porta')}
            />
          ) : null}
        </ListaGrupo>
      )}

      {/* Festas em análise (só informação) */}
      {P.emAnalise.length > 0 && (
        <ListaGrupo titulo="Em análise pela equipe Dicas" explicacao="Aparecem no app depois da aprovação.">
          {P.emAnalise.map((f) => (
            <LinhaLista key={f.id} icone="clock" corIcone="#8E8E93" nome={f.titulo} detalhe={`${dia(f.data_inicio)} · ${hora(f.data_inicio)}`} />
          ))}
        </ListaGrupo>
      )}
    </TelaTema>
  );
}

// Linha de pedido: iniciais em círculo, nome, linha de apoio e botões redondos ✕ (cinza) e ✓ (verde).
// Botões desenhados com 34 px, mas a área de toque tem 44 px.
function LinhaPedido({
  c, nome, apoio, ultimo, ocupado, aoAbrir, aoRecusar, aoAprovar, rotuloRecusar, rotuloAprovar,
}: {
  c: CoresParceiro; nome: string; apoio: string; ultimo: boolean; ocupado: boolean;
  aoAbrir?: () => void; aoRecusar: () => void; aoAprovar: () => void; rotuloRecusar: string; rotuloAprovar: string;
}) {
  const textos = (
    <>
      <Text style={[TIPO.texto, { color: c.texto }]} numberOfLines={1}>{nome}</Text>
      <Text style={[TIPO.legenda, { color: c.secundario }]} numberOfLines={1}>{apoio}</Text>
    </>
  );
  return (
    <View style={st.pedido}>
      <View style={[st.avatar, { backgroundColor: c.barraAtiva }]} accessible={false}>
        <Text style={[st.avatarTxt, { color: c.escuro ? '#E5E5EA' : '#3A3A3C' }]}>{iniciais(nome)}</Text>
      </View>
      <View style={[st.pedidoMiolo, !ultimo && { borderBottomColor: c.separador, borderBottomWidth: StyleSheet.hairlineWidth }]}>
        {aoAbrir ? (
          <Pressable style={{ flex: 1 }} onPress={aoAbrir} accessibilityRole="button" accessibilityLabel={`${nome}. ${apoio}. Ver detalhes`}>
            {textos}
          </Pressable>
        ) : (
          <View style={{ flex: 1 }} accessible accessibilityLabel={`${nome}. ${apoio}`}>{textos}</View>
        )}
        {ocupado ? (
          <ActivityIndicator color={c.rosa} style={{ width: 92 }} />
        ) : (
          <>
            <Pressable onPress={aoRecusar} style={st.toque} accessibilityRole="button" accessibilityLabel={rotuloRecusar}>
              {({ pressed }) => (
                <View style={[st.redondo, { backgroundColor: c.barraAtiva, opacity: pressed ? 0.6 : 1 }]}>
                  <Feather name="x" size={16} color={c.secundario} />
                </View>
              )}
            </Pressable>
            <Pressable onPress={aoAprovar} style={st.toque} accessibilityRole="button" accessibilityLabel={rotuloAprovar}>
              {({ pressed }) => (
                <View style={[st.redondo, { backgroundColor: c.verde, opacity: pressed ? 0.7 : 1 }]}>
                  <Feather name="check" size={18} color="#FFFFFF" />
                </View>
              )}
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  cameraCaixa: { height: 280, borderRadius: MEDIDA.canto, overflow: 'hidden', backgroundColor: '#000' },
  mira: { position: 'absolute', left: '18%', right: '18%', top: '14%', bottom: '24%', borderWidth: 3, borderColor: 'rgba(255,255,255,0.9)', borderRadius: 16 },
  fecharCamera: { position: 'absolute', top: 10, right: 10, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  cameraDica: { position: 'absolute', bottom: 12, left: 0, right: 0, textAlign: 'center', color: '#FFF', fontSize: 13, fontWeight: '600' },

  codigoBloco: {
    flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10, borderRadius: MEDIDA.canto,
    paddingLeft: MEDIDA.margem, paddingRight: 6, minHeight: MEDIDA.linhaMin,
  },
  codigoInput: { flex: 1, minWidth: 0, paddingVertical: 12 },
  codigoAcao: { minHeight: 44, minWidth: 44, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },

  pedido: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14 },
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  avatarTxt: { fontSize: 14, fontWeight: '600' },
  pedidoMiolo: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingVertical: 6, paddingRight: 8 },
  toque: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  redondo: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  linhaAcao: { minHeight: MEDIDA.linhaMin, justifyContent: 'center', paddingHorizontal: MEDIDA.margem },

  emDia: { alignItems: 'center', paddingTop: 36, paddingBottom: 12, paddingHorizontal: 20 },
  emDiaSub: { textAlign: 'center', marginTop: 4 },
});
