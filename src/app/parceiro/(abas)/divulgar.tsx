// Rodada 145 — aba Divulgar: tudo o que faz o local aparecer mais no app.
// 01/12/2026 — redesenho estilo Apple (desenho "Divulgar"): três grupos, cada um com uma frase do que é.
//   Eventos        → aba Eventos do app (subir festa, minhas festas, agenda da semana, ingressos)
//   Vitrine do app → onde o público vê a casa sem procurar (banner, cupons, festa em destaque, reservas, enquete, no ar agora)
//   Seu plano      → ação de marca (Premium/Fundador), o que cada plano mostra, tamanho das imagens, quero aparecer mais
// Sem preço nem botão de pagamento (regra Apple): para mudar de plano, a casa fala com a equipe pelo WhatsApp.
// Versão anterior: _to_delete/antes-dez-2026/src__app__parceiro__(abas)__divulgar.tsx
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinhaLista } from '../../../components/parceiro/LinhaLista';
import SemanaAgenda from '../../../components/parceiro/SemanaAgenda';
import { ListaGrupo } from '../../../components/parceiro/ListaGrupo';
import { TelaTema } from '../../../components/parceiro/TelaTema';
import { CoresParceiro, MEDIDA, TIPO, useTemaParceiro } from '../../../components/parceiro/tema';
import { TituloGrande } from '../../../components/parceiro/TituloGrande';
import { recursosDaCategoria, useModoParceiro } from '../../../lib/modoParceiro';
import { abrirItem, falarComEquipe, ItemParceiro, itensDaAba, NivelPlano, nivelDoPlano } from '../../../lib/parceiroMenu';
import { useStatusDivulgar } from '../../../lib/statusDivulgar';

type Linha = { titulo: string; onde: string; gratuito: string | boolean; intermediario: string | boolean; premium: string | boolean };
const QUADRO: Linha[] = [
  { titulo: 'Página da casa', onde: 'Busca, mapa e categoria', gratuito: true, intermediario: true, premium: true },
  { titulo: 'Festas e agenda', onde: 'Aba Eventos', gratuito: true, intermediario: true, premium: true },
  { titulo: 'Cupons', onde: 'Página da casa e busca', gratuito: false, intermediario: '1 a cada 14 dias', premium: '1 a cada 7 dias' },
  { titulo: 'Destaques', onde: 'Topo de Eventos · festa ou agenda', gratuito: 'Avulso', intermediario: 'Avulso', premium: '4 por mês' },
  { titulo: 'Banner', onde: 'Home e topo da categoria', gratuito: false, intermediario: false, premium: true },
  { titulo: 'Selo Fundador', onde: 'Membros Fundadores na Home', gratuito: false, intermediario: false, premium: 'Só Fundador' },
];
const COLUNAS: NivelPlano[] = ['gratuito', 'intermediario', 'premium'];
const CURTO: Record<NivelPlano, string> = { gratuito: 'Grátis', intermediario: 'Interm.', premium: 'Premium' };
const NOME_PLANO: Record<string, string> = { fundador: 'Fundador', premium: 'Premium', intermediario: 'Intermediário' };

// 18/11: guia de imagens do parceiro (tamanhos recomendados conforme o espaço que cada uma ocupa no app).
const GUIA_IMAGENS: { titulo: string; tamanho: string; texto: string; rota: string }[] = [
  { titulo: 'Logo', tamanho: '500 × 500', texto: 'Quadrado, fundo liso. Mapa, lista e topo da página.', rota: '/parceiro/pagina' },
  { titulo: 'Foto de capa', tamanho: '1200 × 600', texto: 'Horizontal, o principal no centro. Topo da página.', rota: '/parceiro/pagina' },
  { titulo: 'Banner', tamanho: '1200 × 450', texto: 'Monte no app ou use foto sem texto. Home e categoria.', rota: '/parceiro/banner' },
  { titulo: 'Flyer da festa', tamanho: '1080 × 1080', texto: 'Quadrado. Aba Eventos e página da festa.', rota: '/parceiro/festas' },
  { titulo: 'Cartaz da semana', tamanho: '1080 × 1350', texto: 'Em pé, igual post do Instagram.', rota: '/parceiro/agenda' },
  { titulo: 'Cupom', tamanho: '1080 × 1080', texto: 'Cor do app ou foto (ganha véu escuro).', rota: '/parceiro/cupons' },
];

export default function Divulgar() {
  const { localAtivo, pode } = useModoParceiro();
  const router = useRouter();
  const c = useTemaParceiro();
  const [verPlanos, setVerPlanos] = useState(false);
  const [verImagens, setVerImagens] = useState(false);
  const st = useStatusDivulgar(localAtivo, pode);
  useFocusEffect(useCallback(() => { void st.recarregar(); }, [st.recarregar])); // eslint-disable-line react-hooks/exhaustive-deps
  if (!localAtivo) return null;

  const itens = itensDaAba('divulgar', localAtivo, pode);
  const item = (chave: string) => itens.find((i) => i.chave === chave);
  // Reservas mora em Meu espaço na lista de itens; aqui entra como linha da Vitrine (mesma regra de quem vê).
  const reservas = itensDaAba('espaco', localAtivo, pode).find((i) => i.chave === 'reservas');
  const abrir = (i: ItemParceiro) => abrirItem(router, i, localAtivo.nome);
  const r = recursosDaCategoria(localAtivo.categoria);
  const nivel = nivelDoPlano(localAtivo.plano_comercial); // plano efetivo (só conta pago com status ativo)
  const premium = nivel === 'premium';
  const nomePlano = NOME_PLANO[localAtivo.plano_comercial || ''] || 'Gratuito';

  const festa = item('festa');
  const eventos = item('eventos');
  const agenda = item('agenda');
  const ingressos = item('ingressos');
  const banner = item('banner');
  const cupons = item('cupons');
  const enquetes = item('enquetes');
  const marcas = item('marcas');
  const temDestaque = pode('festa') && r.eventos;

  const temEventos = !!(festa || eventos || agenda || ingressos);
  const temVitrine = !!(banner || cupons || temDestaque || reservas || enquetes);

  return (
    <TelaTema>
      <TituloGrande titulo="Agenda" complemento={`Plano ${nomePlano}`} />

      {/* 14/12/2026 — a semana numa faixa + o dia a dia (festas e agenda do bar juntas), com "Subir festa" grande */}
      {(festa || agenda) && <SemanaAgenda localId={localAtivo.local_id} categoria={localAtivo.categoria} c={c} />}

      {temEventos && (
        <ListaGrupo titulo="Festas e agenda" explicacao="Aparece na aba Eventos, onde o público procura o que fazer hoje e na semana.">
          {festa && !agenda && !eventos ? <LinhaLista icone="plus" corIcone={c.rosa} nome="Subir festa" onPress={() => abrir(festa)} /> : null}
          {eventos ? (
            <LinhaLista
              icone="music"
              corIcone="#FF2D55"
              nome={eventos.titulo}
              detalhe={st.festasAtivas != null ? `${st.festasAtivas} ${st.festasAtivas === 1 ? 'ativa' : 'ativas'}` : undefined}
              onPress={() => abrir(eventos)}
            />
          ) : null}
          {agenda ? (
            <LinhaLista icone="calendar" corIcone="#FF9500" nome="Agenda da semana" detalhe={st.itens.agenda?.txt} onPress={() => abrir(agenda)} />
          ) : null}
          {ingressos ? <LinhaLista icone="credit-card" corIcone="#007AFF" nome="Ingressos" onPress={() => abrir(ingressos)} /> : null}
        </ListaGrupo>
      )}

      {temVitrine && (
        <ListaGrupo titulo="Vitrine do app" explicacao="Onde o público vê a casa sem estar procurando: Home, categorias e busca.">
          {banner ? (
            <LinhaLista icone="image" corIcone="#AF52DE" nome="Banner" detalhe="Incluído" bloqueado={banner.bloqueado} onPress={() => abrir(banner)} />
          ) : null}
          {cupons ? (
            <LinhaLista
              icone="tag"
              corIcone="#34C759"
              nome={cupons.titulo}
              detalhe={premium ? '1 a cada 7 dias' : '1 a cada 14 dias'}
              bloqueado={cupons.bloqueado}
              onPress={() => abrir(cupons)}
            />
          ) : null}
          {temDestaque ? (
            <LinhaLista
              icone="star"
              corIcone="#FFCC00"
              nome="Festa em destaque"
              // Premium/Fundador: 4 por mês. Intermediário de Festas tem vagas do plano (migração 157); os demais, avulso.
              detalhe={premium ? '4 por mês' : st.eventos && st.eventos.limite > 0 ? `${st.eventos.limite} por mês` : 'Avulso'}
              onPress={() => router.push('/parceiro/festas')}
            />
          ) : null}
          {reservas ? (
            <LinhaLista
              icone="bookmark"
              corIcone="#5856D6"
              nome="Reservas"
              detalhe={st.itens.reservas?.txt}
              bloqueado={reservas.bloqueado}
              onPress={() => abrir(reservas)}
            />
          ) : null}
          {enquetes ? (
            <LinhaLista icone="message-square" corIcone="#30B0C7" nome={enquetes.titulo} bloqueado={enquetes.bloqueado} onPress={() => abrir(enquetes)} />
          ) : null}
          <LinhaLista icone="radio" corIcone="#32ADE6" nome="No ar agora" detalhe="Tudo visível" onPress={() => router.push('/parceiro/no-ar' as never)} />
        </ListaGrupo>
      )}

      <ListaGrupo titulo="Seu plano">
        {/* Ação de marca: só Premium/Fundador (no Gratuito e no Intermediário a linha não aparece) */}
        {marcas && premium ? <LinhaLista icone="award" corIcone="#FF9500" nome="Ação de marca" onPress={() => abrir(marcas)} /> : null}
        <LinhaLista icone="bar-chart-2" corIcone="#5E5CE6" nome="O que cada plano mostra" expandido={verPlanos} onPress={() => setVerPlanos((v) => !v)} />
        <LinhaLista icone="crop" corIcone="#8E8E93" nome="Tamanho das imagens" expandido={verImagens} onPress={() => setVerImagens((v) => !v)} />
        <LinhaLista
          icone="message-circle"
          corIcone="#30B0C7"
          nome="Quero aparecer mais"
          corNome={c.rosa}
          onPress={() => void falarComEquipe(`Olá! Sou do ${localAtivo.nome} e quero aparecer mais no app (banner, cupons e festas em destaque).`)}
        />
      </ListaGrupo>

      {verPlanos && <QuadroPlanos c={c} nivel={nivel} />}

      {verImagens && (
        <ListaGrupo titulo="Tamanho das imagens" explicacao="JPG ou PNG. Foto maior tudo bem: o app recorta e comprime. Evite texto escrito na foto.">
          {GUIA_IMAGENS.map((g) => (
            <LinhaImagem key={g.titulo} c={c} titulo={g.titulo} tamanho={g.tamanho} texto={g.texto} onPress={() => router.push(g.rota as never)} />
          ))}
        </ListaGrupo>
      )}
    </TelaTema>
  );
}

// Linha do guia de imagens: nome + tamanho à direita, explicação curta embaixo.
function LinhaImagem({ c, titulo, tamanho, texto, onPress }: { c: CoresParceiro; titulo: string; tamanho: string; texto: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${titulo}, ${tamanho} pixels. ${texto}`}
      style={({ pressed }) => [q.imagem, pressed && { backgroundColor: c.tocando }]}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Text style={[TIPO.texto, { color: c.texto }]}>{titulo}</Text>
        <Text style={[TIPO.detalhe, { color: c.secundario }]}>{tamanho} px</Text>
      </View>
      <Text style={[TIPO.legenda, { color: c.secundario }]}>{texto}</Text>
    </Pressable>
  );
}

// "O que cada plano mostra": quadro com a coluna do plano atual marcada. Sem preço (regra Apple).
function QuadroPlanos({ c, nivel }: { c: CoresParceiro; nivel: NivelPlano }) {
  const atual = { backgroundColor: c.escuro ? '#FF4FA31A' : '#D0206F0F' };
  return (
    <View style={[q.quadro, { backgroundColor: c.bloco }]} accessibilityLabel="Quadro do que cada plano mostra no app">
      <View style={[q.linha, { minHeight: 36 }]}>
        <View style={q.item}><Text style={[TIPO.legenda, { color: c.secundario }]}>NO APP</Text></View>
        {COLUNAS.map((col) => (
          <View key={col} style={[q.cel, col === nivel && atual]}>
            <Text style={[TIPO.legenda, { color: col === nivel ? c.rosa : c.secundario, fontWeight: '600' }]}>{CURTO[col]}</Text>
          </View>
        ))}
      </View>
      {QUADRO.map((l) => (
        <View key={l.titulo} style={[q.linha, { borderTopColor: c.separador, borderTopWidth: StyleSheet.hairlineWidth }]}>
          <View style={q.item}>
            <Text style={[TIPO.detalhe, { color: c.texto }]}>{l.titulo}</Text>
            <Text style={[TIPO.legenda, { color: c.secundario }]}>{l.onde}</Text>
          </View>
          {COLUNAS.map((col) => (
            <View key={col} style={[q.cel, col === nivel && atual]}>
              {l[col] === true ? <Feather name="check" size={16} color={c.verde} accessibilityLabel="Incluído" />
                : l[col] === false ? <Feather name="lock" size={13} color={c.secundario} accessibilityLabel="Não incluído" />
                : <Text style={[q.valor, { color: c.texto }]}>{l[col] as string}</Text>}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const q = StyleSheet.create({
  quadro: { marginTop: 10, borderRadius: MEDIDA.canto, overflow: 'hidden' },
  linha: { flexDirection: 'row', alignItems: 'stretch', minHeight: 50 },
  item: { flex: 1.6, paddingHorizontal: MEDIDA.margem, paddingVertical: 8, justifyContent: 'center' },
  cel: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  valor: { fontSize: 11, fontWeight: '600', textAlign: 'center' },
  imagem: { paddingHorizontal: MEDIDA.margem, paddingVertical: 10, minHeight: 56, gap: 2 },
});
