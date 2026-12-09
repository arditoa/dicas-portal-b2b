// Modo equipe · Recibo de entrega (dez/2026): cada casa paga apareceu o que devia?
// Para cada espaço (banner da Home, banner da categoria, cupom…) mostra quantas vezes a casa foi vista, os toques e a
// parte justa: em cada dia, as exibições do espaço divididas pelas casas que estavam nele. Abaixo do justo = sinal amarelo
// ou vermelho, e a equipe pode Compensar (cartão extra no carrossel por alguns dias) ou mandar o recibo no WhatsApp.
// Migração 181. Contagem: 1 exibição por pessoa, por espaço, a cada vez que ela abre o app.
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import TelaAdm, { CA, sa } from '../../components/adm/TelaAdm';
import { dataCurta } from '../../lib/adm/vencimento';
import {
  COR_SINAL, LinhaEntrega, Sinal, TXT_SINAL, buscarEntregaEquipe, compensar, espacoDividido, nomeEspaco, pararCompensacao, pctJusto, piorSinal, sinalDe, textoRecibo,
} from '../../lib/entrega';
import { supabase } from '../../lib/supabase';

const PAGOS = ['fundador', 'premium', 'intermediario'];
const NOME_PLANO: Record<string, string> = { fundador: 'Fundador', premium: 'Premium', intermediario: 'Intermediário', freemium: 'Gratuito' };
const ORDEM: Sinal[] = ['vermelho', 'amarelo', 'verde', 'acima', 'poucos'];

function linkWhats(tel: string, texto: string) {
  let n = (tel || '').replace(/\D/g, '');
  if (n.length === 10 || n.length === 11) n = '55' + n;
  return `https://api.whatsapp.com/send?phone=${n}&text=${encodeURIComponent(texto)}`;
}

export default function ReciboDeEntrega() {
  const router = useRouter();
  const [dias, setDias] = useState<7 | 30>(30);
  const [linhas, setLinhas] = useState<LinhaEntrega[] | null>(null);
  const [erro, setErro] = useState('');
  const [todas, setTodas] = useState(false);
  const [tels, setTels] = useState<Record<string, string | null>>({});
  const [atualizando, setAtualizando] = useState(false);

  const carregar = useCallback(async () => {
    const r = await buscarEntregaEquipe(dias);
    setErro(r.erro);
    setLinhas(r.linhas);
    const ids = Array.from(new Set(r.linhas.map((l) => l.local_id)));
    if (ids.length) {
      const { data } = await supabase.from('locais').select('id, contato_telefone').in('id', ids);
      setTels(Object.fromEntries(((data as any[]) || []).map((x) => [x.id, x.contato_telefone])));
    }
  }, [dias]);
  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));

  const casas = useMemo(() => {
    const m = new Map<string, LinhaEntrega[]>();
    for (const l of linhas || []) {
      if (!todas && !(PAGOS.includes(l.plano || '') && (l.plano_status ?? 'ativo') === 'ativo')) continue;
      m.set(l.local_id, [...(m.get(l.local_id) || []), l]);
    }
    return Array.from(m.entries()).map(([id, ls]) => ({ id, ls: ls.sort((a, b) => b.exibicoes - a.exibicoes), sinal: piorSinal(ls), nome: ls[0].nome || '', plano: ls[0].plano || '', cidade: ls[0].cidade || '' }))
      .sort((a, b) => ORDEM.indexOf(a.sinal) - ORDEM.indexOf(b.sinal) || a.nome.localeCompare(b.nome));
  }, [linhas, todas]);
  const contagem = useMemo(() => ORDEM.map((s) => ({ s, n: casas.filter((c) => c.sinal === s).length })).filter((x) => x.n > 0), [casas]);

  const pedirCompensar = (id: string, nome: string, l: LinhaEntrega) => Alert.alert(`Compensar ${nome}?`,
    `Durante os próximos dias, a casa ganha um cartão extra, sempre na frente, em ${nomeEspaco(l.secao)}. Ninguém perde a vez: o carrossel fica com um cartão a mais.`, [
      { text: 'Voltar', style: 'cancel' },
      ...[3, 7].map((d) => ({ text: `${d} dias`, onPress: async () => {
        const e = await compensar(id, l.secao, d, `Entrega ${pctJusto(l) ?? 0}% do justo em ${dias} dias`);
        if (e) Alert.alert('Compensar', e); else { Alert.alert('Pronto', `${nome} fica na frente por ${d} dias.`); void carregar(); }
      } })),
    ]);

  return (
    <TelaAdm titulo="Recibo de entrega" subtitulo={`Cada casa paga apareceu o combinado? · ${dias} dias`} voltar atualizando={atualizando}
      aoAtualizar={async () => { setAtualizando(true); await carregar(); setAtualizando(false); }}>
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
        {([7, 30] as const).map((d) => (
          <TouchableOpacity key={d} style={[e.chip, dias === d && e.chipOn]} onPress={() => { setDias(d); setLinhas(null); }} accessibilityRole="button" accessibilityState={{ selected: dias === d }}>
            <Text style={[e.chipTxt, dias === d && e.chipTxtOn]}>{d} dias</Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity style={[e.chip, todas && e.chipOn]} onPress={() => setTodas(!todas)} accessibilityRole="button" accessibilityState={{ selected: todas }}>
          <Text style={[e.chipTxt, todas && e.chipTxtOn]}>{todas ? 'Todas as casas' : 'Só planos pagos'}</Text>
        </TouchableOpacity>
      </View>

      <View style={[sa.card, { marginTop: 12 }]}>
        <Text style={sa.tit}>Como contamos</Text>
        <Text style={sa.sub}>Parte justa = em cada dia, as vezes que o espaço apareceu divididas pelas casas que estavam nele. Casa que entrou no meio do período só conta a partir do dia em que entrou. Verde: 80% ou mais do justo. Amarelo: 50 a 79%. Vermelho: menos de 50%.</Text>
        <Text style={[sa.sub, { marginTop: 4 }]}>O contrato promete posição e horas no ar, não número de visualizações: o recibo serve para a equipe agir antes de a casa sentir.</Text>
      </View>

      {!!erro && <Text style={[sa.sub, { color: CA.amarelo }]}>{erro}</Text>}
      {linhas === null ? <ActivityIndicator color={CA.rosa} style={{ marginTop: 16 }} /> : (
        <>
          {contagem.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 }}>
              {contagem.map((x) => (
                <View key={x.s} style={[e.resumo, { borderColor: COR_SINAL[x.s] }]}><View style={[e.ponto, { backgroundColor: COR_SINAL[x.s] }]} /><Text style={e.resumoTxt}>{x.n} · {TXT_SINAL[x.s]}</Text></View>
              ))}
            </View>
          )}
          {casas.length === 0 && !erro && <Text style={sa.vazio}>Nenhuma casa paga apareceu nos espaços vendidos neste período.</Text>}
          {casas.map((c) => {
            const pior = c.ls.filter((l) => espacoDividido(l.secao)).sort((a, b) => (pctJusto(a) ?? 999) - (pctJusto(b) ?? 999))[0];
            const comp = c.ls.find((l) => l.compensando_ate)?.compensando_ate;
            return (
              <View key={c.id} style={[sa.card, { borderColor: c.sinal === 'vermelho' ? COR_SINAL.vermelho : CA.borda }]}>
                <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }} onPress={() => router.push(`/adm/local/${c.id}` as any)} accessibilityRole="button">
                  <View style={[e.ponto, { backgroundColor: COR_SINAL[c.sinal] }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={[sa.tit, { fontSize: 14 }]}>{c.nome}</Text>
                    <Text style={sa.sub}>{[NOME_PLANO[c.plano] || 'Gratuito', c.cidade, TXT_SINAL[c.sinal]].filter(Boolean).join(' · ')}</Text>
                  </View>
                  <Feather name="chevron-right" size={16} color={CA.fraco} />
                </TouchableOpacity>
                <View style={{ marginTop: 8 }}>
                  {c.ls.map((l) => {
                    const s = espacoDividido(l.secao) ? sinalDe(l) : 'poucos';
                    const p = pctJusto(l);
                    return (
                      <View key={l.secao} style={e.linha}>
                        <View style={{ flex: 1 }}>
                          <Text style={sa.tit}>{nomeEspaco(l.secao)}</Text>
                          <Text style={sa.sub}>{l.exibicoes} na tela · {l.cliques} toques{espacoDividido(l.secao) ? ` · justo ${Math.round(l.justo)} em ${l.dias} dias` : ' · espaço fixo, só dela'}</Text>
                        </View>
                        {espacoDividido(l.secao) && p !== null && <Text style={[e.pct, { color: COR_SINAL[s] }]}>{p}%</Text>}
                      </View>
                    );
                  })}
                </View>
                {!!comp && <Text style={[sa.sub, { color: CA.verde, marginTop: 6 }]}>Compensando até {dataCurta(comp)}</Text>}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                  {pior && (c.sinal === 'vermelho' || c.sinal === 'amarelo') && !comp && (
                    <TouchableOpacity style={[sa.botaoSec, { borderColor: CA.rosa }]} onPress={() => pedirCompensar(c.id, c.nome, pior)} accessibilityRole="button">
                      <Feather name="trending-up" size={13} color={CA.rosa} /><Text style={[sa.botaoSecTxt, { color: CA.rosa }]}>Compensar</Text>
                    </TouchableOpacity>
                  )}
                  {!!comp && (
                    <TouchableOpacity style={sa.botaoSec} onPress={async () => { const e = await pararCompensacao(c.id); if (e) Alert.alert('Compensar', e); void carregar(); }} accessibilityRole="button">
                      <Text style={sa.botaoSecTxt}>Parar compensação</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity style={sa.botaoSec} accessibilityRole="button" onPress={() => {
                    const texto = textoRecibo(c.nome, c.ls, dias);
                    const tel = tels[c.id];
                    if (tel) Linking.openURL(linkWhats(tel, texto)).catch(() => {});
                    else Alert.alert('Sem WhatsApp', 'Esta casa não tem WhatsApp do responsável na ficha.');
                  }}>
                    <Feather name="message-circle" size={13} color={CA.texto} /><Text style={sa.botaoSecTxt}>Mandar recibo</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </>
      )}
    </TelaAdm>
  );
}

const e = StyleSheet.create({
  chip: { borderWidth: 1, borderColor: CA.borda, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: CA.card },
  chipOn: { backgroundColor: CA.texto, borderColor: CA.texto },
  chipTxt: { color: CA.texto, fontSize: 12.5, fontWeight: '600' },
  chipTxtOn: { color: CA.bg },
  ponto: { width: 10, height: 10, borderRadius: 5 },
  resumo: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  resumoTxt: { color: CA.texto, fontSize: 12, fontWeight: '600' },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7, borderTopWidth: 1, borderTopColor: CA.borda },
  pct: { fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
