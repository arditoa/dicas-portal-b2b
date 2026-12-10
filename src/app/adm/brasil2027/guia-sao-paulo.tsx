// Brasil 2027 — guia de São Paulo (prévia, só equipe).
// Mesma anatomia que as outras 7 cidades-sede vão seguir. Conteúdo em lib/brasil2027.ts (GUIA_SP).
// 09/12/2026 (tarde) — Andrea: "muito texto". Agora: topo do app (logo, segurança, idioma, busca), foto com o nome,
// 3 números (aeroporto · estádio · jogos), o jogo do Brasil, e as seções em ABAS (uma por vez, presas no topo ao rolar).
// Cada dica é uma linha: título em destaque + 2 linhas de detalhe; toque abre o texto inteiro. Sem parágrafo de abertura.
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import FundoCaixaDegrade from '../../../components/FundoCaixaDegrade';
import { C, MARGEM, SeloPrototipo, TopoBusca } from '../../../components/Brasil2027Ui';
import { dataCurta, GUIA_SP, JOGOS_BRASIL, SEDES, T, tx } from '../../../lib/brasil2027';
import { carregarDestinos, DESTINOS_PADRAO } from '../../../lib/destinos';
import { useI18n } from '../../../lib/i18n';

const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function GuiaSaoPaulo2027() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { idioma } = useI18n();
  const [aba, setAba] = useState(GUIA_SP.secoes[0].id);
  const [aberto, setAberto] = useState<Record<string, boolean>>({});
  const [busca, setBusca] = useState('');
  const [foto, setFoto] = useState<string | null>(DESTINOS_PADRAO.find((d) => d.slug === 'sao-paulo')?.foto_url || null);
  const jogoBrasil = JOGOS_BRASIL.find((j) => j.sede === 'sao-paulo')!;
  const sede = SEDES.find((x) => x.slug === 'sao-paulo')!;

  useEffect(() => {
    void carregarDestinos().then((l) => { const f = l.find((d) => d.slug === 'sao-paulo')?.foto_url; if (f) setFoto(f); }).catch(() => {});
  }, []);

  const q = norm(busca.trim());
  // Com busca: mostra as dicas de todas as seções que batem. Sem busca: só a aba escolhida.
  const secoes = q ? GUIA_SP.secoes : GUIA_SP.secoes.filter((s) => s.id === aba);
  const itensDe = (sec: (typeof GUIA_SP.secoes)[number]) =>
    sec.itens.filter((it) => !q || norm(`${it.titulo ? tx(it.titulo, idioma) : ''} ${tx(it.texto, idioma)} ${tx(sec.titulo, idioma)}`).includes(q));

  const fatos = [
    { icone: 'send', rotulo: tx(T.aeroporto, idioma), valor: 'GRU · CGH' },
    { icone: 'flag', rotulo: tx(T.estadio, idioma), valor: sede.curto || sede.estadio },
    { icone: 'calendar', rotulo: tx(T.jogosRot, idioma), valor: String(sede.jogos) },
  ];

  return (
    <View style={s.tela}>
      <TopoBusca placeholder={`${tx(T.buscarEm, idioma).replace('Brasil 2027', 'São Paulo')}`} valor={busca} onChange={setBusca} />
      <ScrollView stickyHeaderIndices={[1]} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* 0 — topo do guia */}
        <View style={{ paddingHorizontal: MARGEM }}>
          <View style={s.foto}>
            {foto ? <Image source={{ uri: foto }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <FundoCaixaDegrade id="b27-sp" cores={['#6D28D9', '#DB2777']} />}
            <View style={s.fotoRodape}>
              <SeloPrototipo />
              <Text style={s.fotoKicker}>{tx(T.nomeModulo, idioma).toUpperCase()}</Text>
              <Text style={s.h1}>{GUIA_SP.cidade}</Text>
            </View>
          </View>

          <View style={s.fatos}>
            {fatos.map((f, i) => (
              <View key={f.icone} style={[s.fato, i > 0 && s.fatoBorda]}>
                <Feather name={f.icone as any} size={15} color={C.rosa} />
                <Text style={s.fatoValor} numberOfLines={1}>{f.valor}</Text>
                <Text style={s.fatoRotulo}>{f.rotulo}</Text>
              </View>
            ))}
          </View>

          <TouchableOpacity style={s.jogo} onPress={() => router.push(`/adm/brasil2027/jogo/${jogoBrasil.id}` as any)} accessibilityRole="button">
            <Text style={{ fontSize: 22 }}>🇧🇷</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.jogoTit}>Brasil × {jogoBrasil.adversaria || tx(T.aDefinir, idioma)}</Text>
              <Text style={s.jogoSub}>{dataCurta(jogoBrasil.data, idioma)} · {jogoBrasil.estadio}</Text>
            </View>
            <Feather name="chevron-right" size={18} color={C.rosa} />
          </TouchableOpacity>
        </View>

        {/* 1 — abas (presas no topo ao rolar) */}
        <View style={s.abasFaixa}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: MARGEM }}>
            {GUIA_SP.secoes.map((sec) => {
              const on = !q && sec.id === aba;
              return (
                <Pressable key={sec.id} style={[s.aba, on && s.abaOn]} onPress={() => { setBusca(''); setAba(sec.id); }} accessibilityRole="tab" accessibilityState={{ selected: on }}>
                  <Feather name={sec.icone as any} size={13} color={on ? C.bg : C.rosa} />
                  <Text style={[s.abaTxt, on && s.abaTxtOn]}>{tx(sec.titulo, idioma)}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* 2 — conteúdo da aba */}
        <View style={{ paddingHorizontal: MARGEM, paddingTop: 4 }}>
          {secoes.map((sec) => {
            const itens = itensDe(sec);
            if (!itens.length) return null;
            return (
              <View key={sec.id} style={{ marginBottom: 12 }}>
                {!!q && <Text style={s.secTit}>{tx(sec.titulo, idioma)}</Text>}
                <View style={s.lista}>
                  {itens.map((it, i) => {
                    const k = `${sec.id}-${i}`;
                    const cheio = !!aberto[k];
                    return (
                      <Pressable key={k} onPress={() => setAberto((a) => ({ ...a, [k]: !cheio }))} style={[s.dica, i > 0 && s.dicaBorda]} accessibilityRole="button" accessibilityState={{ expanded: cheio }}>
                        <View style={s.dicaIcone}><Feather name={sec.icone as any} size={16} color={C.rosa} /></View>
                        <View style={{ flex: 1 }}>
                          {!!it.titulo && <Text style={s.dicaTit}>{tx(it.titulo, idioma)}</Text>}
                          <Text style={it.titulo ? s.dicaTxt : s.dicaTit} numberOfLines={cheio ? undefined : 2}>{tx(it.texto, idioma)}</Text>
                        </View>
                        <Feather name={cheio ? 'chevron-up' : 'chevron-down'} size={16} color={C.fraco} style={{ marginTop: 2 }} />
                      </Pressable>
                    );
                  })}
                </View>
                {!q && !!sec.botao && (
                  <TouchableOpacity style={s.botao} onPress={() => router.push(sec.botao!.rota as any)} accessibilityRole="button">
                    <Text style={s.botaoTxt}>{tx(sec.botao.rotulo, idioma)}</Text><Feather name="arrow-right" size={15} color={C.rosa} />
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
          {!!q && secoes.every((sec) => !itensDe(sec).length) && <Text style={s.vazio}>{tx(T.semResultado, idioma)}</Text>}
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: C.bg },
  foto: { height: 180, borderRadius: 18, overflow: 'hidden', backgroundColor: C.card, justifyContent: 'flex-end', marginTop: 4 },
  fotoRodape: { padding: 14, gap: 4, backgroundColor: 'rgba(0,0,0,0.4)' },
  fotoKicker: { color: '#FFD3E6', fontSize: 11, fontWeight: '800', letterSpacing: 1, marginTop: 4 },
  h1: { color: '#FFFFFF', fontSize: 28, fontWeight: '800', lineHeight: 33 },
  fatos: { flexDirection: 'row', backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.borda, marginTop: 10, paddingVertical: 12 },
  fato: { flex: 1, alignItems: 'center', gap: 3, paddingHorizontal: 6 },
  fatoBorda: { borderLeftWidth: 1, borderLeftColor: C.borda },
  fatoValor: { color: C.texto, fontSize: 14, fontWeight: '800' },
  fatoRotulo: { color: C.fraco, fontSize: 11.5 },
  jogo: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderWidth: 1, borderColor: C.rosa + '55', borderRadius: 16, padding: 14, marginTop: 10 },
  jogoTit: { color: C.texto, fontWeight: '700', fontSize: 15 },
  jogoSub: { color: C.dim, fontSize: 12.5, marginTop: 2 },
  abasFaixa: { backgroundColor: C.bg, paddingVertical: 12 },
  aba: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.card, borderWidth: 1, borderColor: C.borda, borderRadius: 999, paddingHorizontal: 13, minHeight: 36 },
  abaOn: { backgroundColor: C.rosa, borderColor: C.rosa },
  abaTxt: { color: C.texto, fontSize: 13, fontWeight: '700' },
  abaTxtOn: { color: C.bg },
  secTit: { color: C.texto, fontSize: 13, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase', marginBottom: 8 },
  lista: { backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.borda, paddingHorizontal: 12 },
  dica: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 12 },
  dicaBorda: { borderTopWidth: 1, borderTopColor: C.borda },
  dicaIcone: { width: 34, height: 34, borderRadius: 10, backgroundColor: C.rosa + '1F', alignItems: 'center', justifyContent: 'center' },
  dicaTit: { color: C.texto, fontSize: 14.5, fontWeight: '700', lineHeight: 20 },
  dicaTxt: { color: C.dim, fontSize: 13, lineHeight: 18, marginTop: 2 },
  botao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: C.rosa + '66', borderRadius: 14, minHeight: 46, paddingHorizontal: 14, marginTop: 10 },
  botaoTxt: { color: C.rosa, fontWeight: '700', fontSize: 14 },
  vazio: { color: C.dim, fontSize: 13.5, textAlign: 'center', marginTop: 24 },
});
