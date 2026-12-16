// Rodada 145 — aba Meu espaço. Sem preço nem pagamento no app (regra Apple): plano se conversa com a equipe no WhatsApp.
// 01/12/2026 — redesenho estilo Apple (desenho "Meu espaço"):
//   Cartão da casa (estilo Apple ID) · Sua casa no app · Integrações · Equipe · Aparência · Ajuda · Conta.
//   Mercado Pago e Instagram viraram linhas (mesmas ações dos cartões, que continuam na tela Ingressos).
// Versões anteriores: _to_delete/antes-dez-2026/src__app__parceiro__(abas)__espaco*.tsx
import { Feather, Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Image, Linking, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import FundoCaixaDegrade from '../../../components/FundoCaixaDegrade';
import { BotaoPrincipal } from '../../../components/parceiro/BotaoPrincipal';
import { conectarMercadoPago, useStatusMercadoPago } from '../../../components/parceiro/CartaoMercadoPago';
import { LinhaLista } from '../../../components/parceiro/LinhaLista';
import { InterruptorEquipeIg, useChaveEquipeIg } from '../../../components/parceiro/ChaveEquipeIg';
import { ListaGrupo } from '../../../components/parceiro/ListaGrupo';
import { TelaTema } from '../../../components/parceiro/TelaTema';
import { CoresParceiro, MEDIDA, TIPO, useTelaEscura, useTemaParceiro } from '../../../components/parceiro/tema';
import { TituloGrande } from '../../../components/parceiro/TituloGrande';
import { useAuth } from '../../../lib/authContext';
import { useIntegracaoLigada } from '../../../lib/integracoes';
import { LocalDoParceiro, NOME_PAPEL, recursosDaCategoria, useModoParceiro } from '../../../lib/modoParceiro';
import { listarEquipe } from '../../../lib/parceiro/equipe';
import { conectarInstagram, desconectarInstagram, useStatusInstagram, validadeIg } from '../../../lib/parceiro/instagram';
import ConectarIngresso from '../../../components/parceiro/ConectarIngresso';
import { FonteStatus, fontesDaCasa, NOME_PLATAFORMA } from '../../../lib/parceiro/fontesIngresso';
import { abrirItem, falarComEquipe, ItemParceiro, itensDaAba, nivelDoPlano, URL_PORTAL } from '../../../lib/parceiroMenu';
import { supabase } from '../../../lib/supabase';

const PLANO: Record<string, { nome: string; cores: [string, string]; inclui: string[] }> = {
  fundador: { nome: 'Fundador', cores: ['#C8853C', '#7A3E8E'], inclui: ['Selo de Membro Fundador na Home', 'Banner na Home e na categoria', '4 destaques por mês em Eventos (festa ou agenda)', 'Cupom a cada 7 dias'] },
  premium: { nome: 'Premium', cores: ['#AF52DE', '#D0206F'], inclui: ['Banner na Home e na categoria', '4 destaques por mês em Eventos (festa ou agenda)', 'Cupom a cada 7 dias'] },
  intermediario: { nome: 'Intermediário', cores: ['#3FA0A7', '#4B5BD6'], inclui: ['Página completa da casa', 'Cupom a cada 14 dias', 'Festas e agenda na aba Eventos'] },
  gratuito: { nome: 'Gratuito', cores: ['#8E8E93', '#636366'], inclui: ['Página da casa na busca e no mapa', 'Festas e agenda na aba Eventos'] },
};
const STATUS: Record<string, string> = { interesse: 'em conversa', aguardando_pagamento: 'aguardando pagamento', cancelado: 'cancelado' };
const LOGOS: Record<string, string | null> = {};
const iniciais = (n: string) => {
  const p = n.trim().split(/\s+/).filter((x) => x.length > 2);
  return (p.length > 1 ? p[0][0] + p[1][0] : n.trim().slice(0, 2)).toUpperCase();
};

export default function MeuEspaco() {
  const router = useRouter();
  const c = useTemaParceiro();
  const { signOut } = useAuth();
  const { localAtivo, pode, definirModo } = useModoParceiro();
  const [telaEscura, definirTelaEscura] = useTelaEscura();
  const [pessoas, setPessoas] = useState<number | null>(null);
  const [reservasLigadas, setReservasLigadas] = useState<boolean | null>(null);
  const localId = localAtivo?.local_id ?? '';
  const dono = localAtivo?.papel === 'dono';
  const r = recursosDaCategoria(localAtivo?.categoria ?? '');
  const nivel = nivelDoPlano(localAtivo?.plano_comercial);

  // Número de pessoas da equipe (sem os aparelhos da porta) e se as reservas estão ligadas. Só o dono vê essas linhas.
  const lerNumeros = useCallback(async () => {
    if (!localId || !dono) return;
    listarEquipe(localId).then((l) => setPessoas(l.length)).catch(() => setPessoas(null));
    if (r.reservas && nivel !== 'gratuito') {
      const { data, error } = await supabase.from('reserva_config').select('modo').eq('local_id', localId).maybeSingle();
      if (!error) setReservasLigadas(!!(data as { modo: string } | null)?.modo && (data as { modo: string }).modo !== 'desligado');
    }
  }, [localId, dono, r.reservas, nivel]);
  useFocusEffect(useCallback(() => { void lerNumeros(); }, [lerNumeros]));

  if (!localAtivo) return null;
  const itens = itensDaAba('espaco', localAtivo, pode);
  const item = (chave: string) => itens.find((i) => i.chave === chave);
  const fotos = itensDaAba('fidelizar', localAtivo, pode).find((i) => i.chave === 'fotos');
  const abrir = (i: ItemParceiro) => abrirItem(router, i, localAtivo.nome);
  const porta = localAtivo.papel === 'porta_pin';

  const pagina = item('pagina');
  const cardapio = item('cardapio');
  const reservas = item('reservas');
  const produtos = item('produtos');
  const pacotes = item('pacotes');
  const hospedagem = item('hospedagem');
  const equipe = item('equipe');
  const senha = item('senha');
  const treinamento = item('treinamento');
  const ajuda = item('ajuda');
  const temCasa = !!(pagina || cardapio || reservas || fotos || produtos || pacotes || hospedagem);
  const temIntegracoes = dono || pode('festa');

  const sair = () =>
    Alert.alert('Sair da conta', 'Você vai precisar entrar de novo com WhatsApp ou e-mail e senha.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: () => { void signOut(); router.replace('/(tabs)'); } },
    ]);

  return (
    <TelaTema>
      <View style={{ height: 26 }} />
      <TituloGrande titulo="Meu espaço" semLocal />

      <CartaoDaCasa c={c} local={localAtivo} dono={dono} />

      {/* 14/12/2026 — Conexões no topo: é o que faz a agenda se preencher sozinha */}
      {temIntegracoes && <Integracoes c={c} localId={localAtivo.local_id} dono={dono} />}

      {temCasa && (
        <ListaGrupo titulo="Sua casa no app">
          {pagina ? <LinhaLista icone="eye" corIcone={c.rosa} nome={pagina.titulo} onPress={() => abrir(pagina)} /> : null}
          {cardapio ? <LinhaLista icone="book-open" corIcone="#FF9500" nome={cardapio.titulo} onPress={() => abrir(cardapio)} /> : null}
          {reservas ? (
            <LinhaLista
              icone="calendar"
              corIcone="#34C759"
              nome="Reservas"
              detalhe={reservasLigadas == null ? undefined : reservasLigadas ? 'Ligadas' : 'Desligadas'}
              bloqueado={reservas.bloqueado}
              onPress={() => abrir(reservas)}
            />
          ) : null}
          {fotos ? <LinhaLista icone="camera" corIcone="#AF52DE" nome={fotos.titulo} bloqueado={fotos.bloqueado} onPress={() => abrir(fotos)} /> : null}
          {produtos ? <LinhaLista icone="package" corIcone="#FFCC00" nome={produtos.titulo} onPress={() => abrir(produtos)} /> : null}
          {pacotes ? <LinhaLista icone="map" corIcone="#30B0C7" nome={pacotes.titulo} onPress={() => abrir(pacotes)} /> : null}
          {hospedagem ? <LinhaLista icone="home" corIcone="#5856D6" nome={hospedagem.titulo} onPress={() => abrir(hospedagem)} /> : null}
        </ListaGrupo>
      )}

      {(equipe || senha || treinamento) && (
        <ListaGrupo titulo="Equipe">
          {equipe ? (
            <LinhaLista icone="users" corIcone="#5E5CE6" nome={equipe.titulo} detalhe={pessoas != null ? String(pessoas) : undefined} onPress={() => abrir(equipe)} />
          ) : null}
          {senha ? <LinhaLista icone="lock" corIcone="#8E8E93" nome={senha.titulo} onPress={() => abrir(senha)} /> : null}
          {treinamento ? <LinhaLista icone="award" corIcone="#34C759" nome={treinamento.titulo} onPress={() => abrir(treinamento)} /> : null}
        </ListaGrupo>
      )}

      {/* app.json fica "dark" por causa do app do público; aqui o Modo parceiro é claro e o escuro é escolha deste aparelho. */}
      <ListaGrupo titulo="Aparência" explicacao="Para a porta à noite. Vale só neste aparelho.">
        <LinhaLista
          icone="moon"
          corIcone="#5856D6"
          nome="Tela escura"
          acessorio={
            <Switch
              value={telaEscura}
              onValueChange={definirTelaEscura}
              trackColor={{ false: c.escuro ? '#39393D' : '#E9E9EA', true: c.verde }}
              thumbColor="#FFFFFF"
              ios_backgroundColor={c.escuro ? '#39393D' : '#E9E9EA'}
              accessibilityLabel="Tela escura"
            />
          }
        />
      </ListaGrupo>

      <ListaGrupo titulo="Ajuda">
        <LinhaLista
          icone="message-circle"
          corIcone="#30B0C7"
          nome="Falar com a equipe Dicas"
          onPress={() => void falarComEquipe(`Olá! Sou do ${localAtivo.nome} e preciso de ajuda com o app (Modo parceiro).`)}
        />
        {!porta ? <LinhaLista icone="monitor" corIcone="#007AFF" nome="Abrir no portal web" onPress={() => void Linking.openURL(URL_PORTAL)} /> : null}
        {ajuda ? <LinhaLista icone="help-circle" corIcone="#8E8E93" nome="Passo a passo" onPress={() => abrir(ajuda)} /> : null}
      </ListaGrupo>

      <ListaGrupo>
        <LinhaLista icone="smartphone" corIcone="#007AFF" nome="Ver o app como cliente" onPress={() => { definirModo('cliente'); router.replace('/(tabs)'); }} />
        <LinhaLista icone="log-out" corIcone="#FF3B30" nome="Sair da conta" corNome={c.escuro ? '#FF453A' : '#FF3B30'} semSeta onPress={sair} />
      </ListaGrupo>
    </TelaTema>
  );
}

// Cartão da casa (estilo Apple ID): logo ou iniciais num círculo escuro, nome e o plano com bolinha em degradê.
// O dono toca para ver o que o plano inclui e falar com a equipe (sem preço — regra Apple).
function CartaoDaCasa({ c, local, dono }: { c: CoresParceiro; local: LocalDoParceiro; dono: boolean }) {
  const [aberto, setAberto] = useState(false);
  const [logo, setLogo] = useState<string | null>(LOGOS[local.local_id] ?? null);
  useEffect(() => {
    const id = local.local_id;
    if (id in LOGOS) { setLogo(LOGOS[id]); return; }
    void supabase.from('locais').select('logo_url, foto_capa_url').eq('id', id).maybeSingle().then(({ data }) => {
      const l = data as { logo_url: string | null; foto_capa_url: string | null } | null;
      LOGOS[id] = l?.logo_url || l?.foto_capa_url || null;
      setLogo(LOGOS[id]);
    });
  }, [local.local_id]);

  const chave = local.plano_comercial && PLANO[local.plano_comercial] ? local.plano_comercial : 'gratuito';
  const plano = PLANO[chave];
  const topo = nivelDoPlano(local.plano_comercial) === 'premium';
  // Plano contratado que ainda não vale (interesse, aguardando pagamento, cancelado): o app trata como Gratuito.
  const contratado = local.plano_contratado && local.plano_contratado !== local.plano_comercial && PLANO[local.plano_contratado]
    ? `${PLANO[local.plano_contratado].nome} ${STATUS[local.plano_comercial_status || ''] || 'ainda não ativo'}`
    : null;

  const miolo = (
    <>
      <View style={[cc.avatar, { backgroundColor: c.escuro ? '#3A3A3C' : '#1C1C1E' }]}>
        {logo ? <Image source={{ uri: logo }} style={cc.logo} resizeMode="cover" accessibilityIgnoresInvertColors /> : <Text style={cc.avatarTxt}>{iniciais(local.nome)}</Text>}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[cc.nome, { color: c.texto }]} numberOfLines={1}>{local.nome}</Text>
        {dono ? (
          <View style={cc.planoLinha}>
            <View style={cc.bolinha}><FundoCaixaDegrade id={`bolinha-${chave}`} cores={plano.cores} /></View>
            <Text style={[TIPO.detalhe, { color: c.secundario, flexShrink: 1 }]} numberOfLines={1}>Plano {plano.nome} · O que inclui</Text>
          </View>
        ) : (
          <Text style={[TIPO.detalhe, { color: c.secundario, marginTop: 2 }]}>{NOME_PAPEL[local.papel] || 'Equipe'}</Text>
        )}
      </View>
      {dono && <Ionicons name={aberto ? 'chevron-up' : 'chevron-forward'} size={18} color={c.seta} />}
    </>
  );

  return (
    <View style={[cc.cartao, { backgroundColor: c.bloco }]}>
      {dono ? (
        <Pressable
          onPress={() => setAberto((v) => !v)}
          accessibilityRole="button"
          accessibilityState={{ expanded: aberto }}
          accessibilityLabel={`${local.nome}. Plano ${plano.nome}. ${aberto ? 'Fechar' : 'Ver o que inclui'}`}
          style={({ pressed }) => [cc.topo, pressed && { backgroundColor: c.tocando }]}
        >
          {miolo}
        </Pressable>
      ) : (
        <View style={cc.topo} accessible accessibilityLabel={`${local.nome}. ${NOME_PAPEL[local.papel] || 'Equipe'}`}>{miolo}</View>
      )}
      {dono && aberto && (
        <View style={[cc.inclui, { borderTopColor: c.separador }]}>
          {!!contratado && <Text style={[TIPO.legenda, { color: c.secundario, marginBottom: 4 }]}>Contratado: {contratado}</Text>}
          {plano.inclui.map((t) => (
            <View key={t} style={cc.incluiLinha}>
              <Feather name="check" size={15} color={c.verde} />
              <Text style={[TIPO.detalhe, { color: c.texto, flex: 1 }]}>{t}</Text>
            </View>
          ))}
          <View style={{ marginTop: 12 }}>
            <BotaoPrincipal
              titulo={topo ? 'Falar com a equipe' : 'Quero mais destaque'}
              icone="message-circle"
              onPress={() => void falarComEquipe(`Olá! Sou do ${local.nome} e queria conversar sobre o meu plano no Dicas LGBT+.`)}
            />
          </View>
        </View>
      )}
    </View>
  );
}

// Mercado Pago (ingressos) e Instagram (flyers): mesmas ações dos cartões antigos, em forma de linha.
function Integracoes({ c, localId, dono }: { c: CoresParceiro; localId: string; dono: boolean }) {
  const [fontes, setFontes] = useState<FonteStatus[]>([]);
  const [abrirIngresso, setAbrirIngresso] = useState(false);
  const lerFontes = useCallback(async () => { setFontes(await fontesDaCasa(localId)); }, [localId]);
  useEffect(() => { void lerFontes(); }, [lerFontes]);
  const ingressoTexto = fontes.length ? fontes.map((f) => NOME_PLATAFORMA[f.plataforma]).join(' e ') : 'Shotgun, Sympla';
  const { mp, recarregar: lerMp } = useStatusMercadoPago(localId);
  const mpLigado = useIntegracaoLigada('mp');
  const igLigado = useIntegracaoLigada('ig');
  const { st: ig, ler: lerIg } = useStatusInstagram(localId);
  const chaveEquipe = useChaveEquipeIg(localId, ig, lerIg);

  const igOk = !!ig?.conectado && !ig.vencido;
  const igTexto = igLigado === false && !ig?.conectado ? 'Em breve'
    : ig === undefined ? '…' : igOk ? (ig?.username ? `@${ig.username}` : 'Conectado') /* 14/12: curto, para caber na linha; a validade aparece ao tocar e no Início */ : ig?.vencido ? 'Vencida' : 'Conectar';
  const tocarIg = () => {
    if (igLigado === false && !ig?.conectado) {
      return Alert.alert('Instagram da casa', 'Em breve você conecta o Instagram e puxa o flyer direto dos seus posts. Por enquanto, suba a arte pela galeria.');
    }
    if (igOk) {
      return Alert.alert('Instagram da casa', `Conectado${ig?.username ? ` como @${ig.username}` : ''}${validadeIg(ig) ? `, válido até ${validadeIg(ig)} (depois é só reconectar em 1 toque)` : ''}. Ao criar uma festa, toque em "Puxar do Instagram". O app só lê seus posts; nunca publica nada.`, [
        { text: 'Fechar', style: 'cancel' },
        { text: 'Desconectar', style: 'destructive', onPress: async () => { await desconectarInstagram(localId); await lerIg(); } },
      ]);
    }
    Alert.alert('Instagram da casa', 'Conecte uma vez e puxe o flyer direto dos seus posts. Precisa ser conta profissional (Empresa ou Criador). O app só lê seus posts; nunca publica nada.', [
      { text: 'Agora não', style: 'cancel' },
      { text: ig?.vencido ? 'Conectar de novo' : 'Conectar', onPress: async () => { try { await conectarInstagram(localId); } catch (e: any) { Alert.alert('Instagram', e?.message); } } },
    ]);
  };

  const mpEmBreve = mpLigado === false && !mp?.conectado;
  const mpTexto = mpEmBreve ? 'Em breve' : mp === null ? '…' : mp.conectado ? 'Conectado' : 'Não conectado';
  const tocarMp = () => {
    if (mpEmBreve) {
      return Alert.alert('Mercado Pago', 'Em breve você vende ingressos pelo app, com o dinheiro caindo direto na sua conta. Enquanto isso, use a Lista VIP ou o link de ingresso da festa.', [
        { text: 'Agora não', style: 'cancel' },
        { text: 'Quero ser avisado', onPress: () => void falarComEquipe('Olá! Quero vender ingressos pelo app Dicas LGBT+ com o Mercado Pago.') },
      ]);
    }
    const desde = mp?.desde ? ` desde ${new Date(mp.desde).toLocaleDateString('pt-BR')}` : '';
    const texto = mp?.conectado
      ? `Conectado${desde}. O dinheiro dos ingressos cai direto na conta Mercado Pago da casa; o app nunca segura o seu dinheiro.`
      : 'Conecte uma vez para vender ingressos pelo app. O dinheiro cai direto na sua conta Mercado Pago; o app nunca segura o seu dinheiro.';
    if (!dono) return Alert.alert('Mercado Pago', mp?.conectado ? texto : `${texto}\n\nSó o dono da casa conecta a conta.`);
    Alert.alert('Mercado Pago', texto, [
      { text: 'Agora não', style: 'cancel' },
      { text: mp?.conectado ? 'Trocar a conta' : 'Conectar', onPress: async () => { await conectarMercadoPago(localId); void lerMp(); } },
    ]);
  };

  return (
    <>
    <ListaGrupo titulo="Conexões" explicacao="Conecte uma vez e suas festas e flyers entram sozinhos para você confirmar no Início. Mercado Pago: receber os ingressos vendidos no app.">
      {ig !== null ? <LinhaLista icone="instagram" corIcone="#C13584" nome="Instagram" detalhe={igTexto} onPress={tocarIg} /> : null}
      {igOk ? <LinhaLista icone="users" corIcone="#C13584" nome="Dicas sobe se eu esquecer" acessorio={<InterruptorEquipeIg valor={chaveEquipe.valor} mudar={chaveEquipe.mudar} corLigado={c.verde} />} /> : null}
      <LinhaLista icone="tag" corIcone="#C13584" nome="Ingressos" detalhe={ingressoTexto} onPress={() => setAbrirIngresso(true)} />
      <LinhaLista icone="credit-card" corIcone="#009EE3" nome="Mercado Pago" detalhe={mpTexto} onPress={tocarMp} />
    </ListaGrupo>
      <ConectarIngresso visivel={abrirIngresso} localId={localId} aoFechar={() => setAbrirIngresso(false)} aoMudar={() => void lerFontes()} />
    </>
  );
}

const cc = StyleSheet.create({
  cartao: { borderRadius: MEDIDA.canto, overflow: 'hidden', marginTop: 8 },
  topo: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, paddingVertical: 12, minHeight: 80 },
  avatar: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  logo: { width: '100%', height: '100%' },
  avatarTxt: { color: '#FFFFFF', fontSize: 19, fontWeight: '700' },
  nome: { fontSize: 20, lineHeight: 25, fontWeight: '600' },
  planoLinha: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  bolinha: { width: 10, height: 10, borderRadius: 5, overflow: 'hidden' },
  inclui: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: MEDIDA.margem, paddingTop: 12, paddingBottom: 16, gap: 8 },
  incluiLinha: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
});
