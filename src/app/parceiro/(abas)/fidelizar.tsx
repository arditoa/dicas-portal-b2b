// Rodada 145 — aba Fidelizar: quem são os clientes que voltam (VIPs e aniversariantes) + ferramentas.
// 01/12/2026 — redesenho estilo Apple (desenho "Fidelizar"):
//   3 números (Clientes · VIPs · Aniversários) · Próximo aniversário · Ferramentas · Resultados.
//   Aniversário: só dia/mês e só de quem autorizou na Conta (clientes_vip_do_local, migração 100) — nunca ano nem idade.
// Versão anterior: _to_delete/antes-dez-2026/src__app__parceiro__(abas)__fidelizar.tsx
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinhaLista } from '../../../components/parceiro/LinhaLista';
import { ListaGrupo } from '../../../components/parceiro/ListaGrupo';
import { TelaTema } from '../../../components/parceiro/TelaTema';
import { CoresParceiro, MEDIDA, TIPO, useTemaParceiro } from '../../../components/parceiro/tema';
import { TituloGrande } from '../../../components/parceiro/TituloGrande';
import { ClienteVip, quandoAniversario, useClientesVip } from '../../../lib/clientesVip';
import { recursosDaCategoria, useModoParceiro } from '../../../lib/modoParceiro';
import { obterPrograma } from '../../../lib/parceiro/fidelidade';
import { abrirItem, ItemParceiro, itensDaAba } from '../../../lib/parceiroMenu';

// "Lucas Martins" → "Lucas M." · "Lucas" → "Lucas"
const nomeCurto = (n: string) => {
  const p = n.trim().split(/\s+/).filter(Boolean);
  return p.length > 1 ? `${p[0]} ${p[p.length - 1][0].toUpperCase()}.` : p[0] || 'Cliente';
};
const iniciais = (n: string) => {
  const p = n.trim().split(/\s+/).filter(Boolean);
  return (p.length > 1 ? p[0][0] + p[p.length - 1][0] : (p[0] || '?').slice(0, 2)).toUpperCase();
};
const visitas = (n: number) => `${n} ${n === 1 ? 'visita' : 'visitas'}`;

export default function Fidelizar() {
  const router = useRouter();
  const c = useTemaParceiro();
  const { localAtivo, pode } = useModoParceiro();
  const podeVer = pode('resultados');
  const { clientes, vips, aniversariantes, carregando, erro, recarregar } = useClientesVip(podeVer ? localAtivo?.local_id : undefined);
  // Cartão fidelidade: "Ativo" / "Pausado" / "Criar" (só o dono vê a linha; mesma leitura da tela do cartão).
  const [cartao, setCartao] = useState<'ativo' | 'pausado' | 'criar' | null>(null);
  const dono = localAtivo?.papel === 'dono';
  const localId = localAtivo?.local_id;
  const lerCartao = useCallback(async () => {
    if (!localId || !dono) return;
    try {
      const p = await obterPrograma(localId);
      setCartao(!p.id ? 'criar' : p.ativo ? 'ativo' : 'pausado');
    } catch { setCartao(null); }
  }, [localId, dono]);
  useFocusEffect(useCallback(() => { void lerCartao(); }, [lerCartao]));
  if (!localAtivo) return null;

  const itens = itensDaAba('fidelizar', localAtivo, pode);
  const item = (chave: string) => itens.find((i) => i.chave === chave);
  const abrir = (i: ItemParceiro) => abrirItem(router, i, localAtivo.nome);
  const verClientes = (filtro?: string) => router.push({ pathname: '/parceiro/clientes', params: filtro ? { filtro } : {} });
  const r = recursosDaCategoria(localAtivo.categoria);

  const clientesItem = item('clientes');
  const fidelidade = item('fidelidade'); // "Nível VIP" abre a mesma tela: fica dentro do cartão
  const fotos = item('fotos');
  const presente = item('aniversario');
  const historico = item('checkins');
  const publico = item('publico');
  const fechamento = item('fechamento');
  const temListaVip = r.listaVip && (pode('lista_vip') || pode('porta'));
  const proximo = aniversariantes[0] as ClienteVip | undefined;
  const textoCartao = cartao === 'ativo' ? 'Ativo' : cartao === 'pausado' ? 'Pausado' : cartao === 'criar' ? 'Criar' : undefined;

  const atualizar = async () => { await Promise.all([recarregar(), lerCartao()]); };

  return (
    <TelaTema atualizando={podeVer && carregando && clientes.length > 0} aoAtualizar={() => void atualizar()}>
      <TituloGrande titulo="Fidelizar" complemento={podeVer ? 'últimos 90 dias' : undefined} />

      {podeVer && (erro === 'atualizar' ? (
        <Text style={[TIPO.detalhe, st.aviso, { color: c.secundario, backgroundColor: c.bloco }]}>A lista de clientes chega com a próxima atualização do sistema.</Text>
      ) : (
        <>
          <View style={[st.numeros, { backgroundColor: c.bloco }]}>
            <Numero c={c} valor={clientes.length} rotulo="Clientes" falado="clientes com visita nos últimos 90 dias" onPress={() => verClientes()} />
            <View style={[st.divisoria, { backgroundColor: c.separador }]} />
            <Numero c={c} valor={vips.length} rotulo="VIPs" falado="clientes VIP" cor={c.rosa} onPress={() => verClientes('vip')} />
            <View style={[st.divisoria, { backgroundColor: c.separador }]} />
            <Numero c={c} valor={aniversariantes.length} rotulo="Aniversários" falado="aniversários nos próximos 30 dias" onPress={() => verClientes('aniversario')} />
          </View>
          <Text style={[TIPO.legenda, st.rodape, { color: c.secundario }]}>
            VIP é quem volta: 3 visitas em 90 dias, ou a meta do seu cartão fidelidade.
          </Text>
          {!carregando && clientes.length === 0 && (
            <Text style={[TIPO.legenda, st.rodape, { color: c.secundario }]}>
              Quando o público fizer check-in ou entrar pela Lista VIP, os clientes aparecem aqui.
            </Text>
          )}
        </>
      ))}

      {podeVer && (proximo || presente) && (
        <ListaGrupo
          titulo="Próximo aniversário"
          explicacao={proximo ? 'Só dia e mês, de quem autorizou na Conta do app. Use para um mimo da casa, nunca repasse a lista.' : undefined}
        >
          {proximo ? <LinhaAniversario c={c} cliente={proximo} onPress={() => verClientes('aniversario')} ultimo={!presente && aniversariantes.length < 2} /> : null}
          {aniversariantes.length > 1 ? (
            <LinhaLista nome={`Ver os ${aniversariantes.length} aniversários`} onPress={() => verClientes('aniversario')} ultimo={!presente} />
          ) : null}
          {presente ? (
            <LinhaLista icone="gift" corIcone="#AF52DE" nome={presente.titulo} bloqueado={presente.bloqueado} onPress={() => abrir(presente)} />
          ) : null}
        </ListaGrupo>
      )}

      {(clientesItem || fidelidade || temListaVip || fotos || (!podeVer && presente)) && (
        <ListaGrupo titulo="Ferramentas">
          {clientesItem ? (
            <LinhaLista icone="users" corIcone={c.rosa} nome="Clientes VIP" detalhe={podeVer && erro !== 'atualizar' ? String(vips.length) : undefined} onPress={() => abrir(clientesItem)} />
          ) : null}
          {fidelidade ? (
            <LinhaLista icone="credit-card" corIcone="#FF9500" nome="Cartão fidelidade" detalhe={textoCartao} bloqueado={fidelidade.bloqueado} onPress={() => abrir(fidelidade)} />
          ) : null}
          {temListaVip ? <LinhaLista icone="maximize" corIcone="#5E5CE6" nome="Lista VIP com QR" onPress={() => router.push('/parceiro/aprovacoes')} /> : null}
          {fotos ? <LinhaLista icone="camera" corIcone="#FF2D55" nome={fotos.titulo} bloqueado={fotos.bloqueado} onPress={() => abrir(fotos)} /> : null}
          {!podeVer && presente ? (
            <LinhaLista icone="gift" corIcone="#AF52DE" nome={presente.titulo} bloqueado={presente.bloqueado} onPress={() => abrir(presente)} />
          ) : null}
        </ListaGrupo>
      )}

      {(publico || historico || fechamento) && (
        <ListaGrupo titulo="Resultados">
          {publico ? <LinhaLista icone="pie-chart" corIcone="#007AFF" nome={publico.titulo} bloqueado={publico.bloqueado} onPress={() => abrir(publico)} /> : null}
          {historico ? <LinhaLista icone="clock" corIcone="#34C759" nome={historico.titulo} bloqueado={historico.bloqueado} onPress={() => abrir(historico)} /> : null}
          {fechamento ? <LinhaLista icone="moon" corIcone="#5856D6" nome={fechamento.titulo} onPress={() => abrir(fechamento)} /> : null}
        </ListaGrupo>
      )}
    </TelaTema>
  );
}

function Numero({ c, valor, rotulo, falado, cor, onPress }: { c: CoresParceiro; valor: number; rotulo: string; falado: string; cor?: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${valor} ${falado}. Ver lista`}
      style={({ pressed }) => [st.numero, pressed && { opacity: 0.5 }]}
    >
      <Text style={[st.numeroValor, { color: cor || c.texto }]}>{valor}</Text>
      <Text style={[TIPO.legenda, { color: c.secundario }]} numberOfLines={1}>{rotulo}</Text>
    </Pressable>
  );
}

// Próximo aniversário: iniciais, primeiro nome + inicial, "VIP · N visitas" e "Em N dias" em rosa.
function LinhaAniversario({ c, cliente, onPress, ultimo }: { c: CoresParceiro; cliente: ClienteVip; onPress: () => void; ultimo: boolean }) {
  const nome = nomeCurto(cliente.nome);
  const apoio = `${cliente.vip ? 'VIP · ' : ''}${visitas(cliente.visitas_total)}`;
  const quando = quandoAniversario(cliente.dias_para_aniversario);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${nome}, ${apoio}. Aniversário ${quando.toLowerCase()}. Ver aniversários`}
      style={({ pressed }) => [st.niver, pressed && { backgroundColor: c.tocando }]}
    >
      <View style={[st.avatar, { backgroundColor: c.escuro ? '#3A1A2A' : '#FFE4EF' }]}>
        <Text style={[st.avatarTxt, { color: c.rosa }]}>{iniciais(cliente.nome)}</Text>
      </View>
      <View style={[st.niverMiolo, !ultimo && { borderBottomColor: c.separador, borderBottomWidth: StyleSheet.hairlineWidth }]}>
        <View style={{ flex: 1 }}>
          <Text style={[TIPO.texto, { color: c.texto }]} numberOfLines={1}>{nome}</Text>
          <Text style={[TIPO.legenda, { color: c.secundario }]} numberOfLines={1}>{apoio}</Text>
        </View>
        <Text style={[TIPO.detalhe, { color: c.rosa, fontWeight: '600' }]}>{quando}</Text>
      </View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  aviso: { borderRadius: MEDIDA.canto, padding: 14, marginTop: 8 },
  numeros: { flexDirection: 'row', alignItems: 'stretch', borderRadius: MEDIDA.canto, paddingVertical: 6, marginTop: 8 },
  numero: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 64, paddingVertical: 6 },
  numeroValor: { fontSize: 26, lineHeight: 32, fontWeight: '700' },
  divisoria: { width: StyleSheet.hairlineWidth, marginVertical: 8 },
  rodape: { marginTop: 7, marginHorizontal: MEDIDA.margem },
  niver: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  avatarTxt: { fontSize: 15, fontWeight: '700' },
  niverMiolo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 64, paddingVertical: 10, paddingRight: MEDIDA.margem },
});
