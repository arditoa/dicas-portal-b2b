// Modo parceiro (dez/2026) — "Quanto você apareceu": o recibo de entrega da própria casa (migração 181).
// Para cada espaço pago (banner da Home, banner da categoria, cupom…) mostra quantas vezes a casa foi vista e os toques,
// e se está no ritmo combinado com as outras casas do mesmo espaço. Abaixo do combinado, o Resumo da equipe já avisa.
import { Feather } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COR_SINAL_CLARO, LinhaEntrega, buscarMinhaEntrega, espacoDividido, nomeEspaco, sinalDe } from '../../lib/entrega';
import { CP, ESP, RAIO } from './TelaParceiro';

const TXT: Record<string, string> = {
  verde: 'No ritmo combinado', acima: 'Acima do combinado', amarelo: 'Um pouco abaixo · a equipe foi avisada',
  vermelho: 'Abaixo do combinado · a equipe foi avisada', poucos: 'Começando a contar',
};

export default function ReciboEntrega({ localId }: { localId: string }) {
  const [dias, setDias] = useState<7 | 30>(30);
  const [linhas, setLinhas] = useState<LinhaEntrega[] | null>(null);
  const [erro, setErro] = useState('');
  useEffect(() => {
    let vivo = true;
    setLinhas(null);
    void buscarMinhaEntrega(localId, dias).then((r) => { if (vivo) { setLinhas(r.linhas); setErro(r.erro); } });
    return () => { vivo = false; };
  }, [localId, dias]);

  if (erro) return null; // sem a migração 181 (ou sem permissão de resultados): a tela segue sem o bloco
  const total = (linhas || []).reduce((s, l) => s + l.exibicoes, 0);
  const toques = (linhas || []).reduce((s, l) => s + l.cliques, 0);

  return (
    <View style={s.card}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={[s.tit, { flex: 1 }]}>Quanto você apareceu</Text>
        {([7, 30] as const).map((d) => (
          <TouchableOpacity key={d} style={[s.chip, dias === d && s.chipOn]} onPress={() => setDias(d)} accessibilityRole="button" accessibilityState={{ selected: dias === d }}>
            <Text style={[s.chipTxt, dias === d && { color: '#FFF' }]}>{d} dias</Text>
          </TouchableOpacity>
        ))}
      </View>
      {linhas === null ? <ActivityIndicator color={CP.rosa} style={{ marginVertical: ESP.m }} /> : linhas.length === 0 ? (
        <Text style={s.sub}>Ainda não há banner ou cupom seu no ar neste período.</Text>
      ) : (
        <>
          <View style={s.numeros}>
            <View style={{ flex: 1 }}><Text style={s.num}>{total.toLocaleString('pt-BR')}</Text><Text style={s.sub}>vezes na tela</Text></View>
            <View style={{ flex: 1 }}><Text style={s.num}>{toques.toLocaleString('pt-BR')}</Text><Text style={s.sub}>toques</Text></View>
          </View>
          {linhas.map((l) => {
            const sinal = espacoDividido(l.secao) ? sinalDe(l) : 'verde';
            return (
              <View key={l.secao} style={s.linha}>
                <View style={{ flex: 1 }}>
                  <Text style={s.linhaTit}>{nomeEspaco(l.secao)}</Text>
                  <Text style={s.sub}>{l.exibicoes} na tela · {l.cliques} toques</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: 150 }}>
                  <Feather name={sinal === 'amarelo' || sinal === 'vermelho' ? 'alert-circle' : 'check-circle'} size={13} color={COR_SINAL_CLARO[sinal]} />
                  <Text style={[s.sinal, { color: COR_SINAL_CLARO[sinal] }]}>{espacoDividido(l.secao) ? TXT[sinal] : 'Fixo, só seu'}</Text>
                </View>
              </View>
            );
          })}
          <Text style={[s.sub, { marginTop: ESP.s }]}>Cada pessoa conta uma vez por espaço a cada vez que abre o app. “No ritmo” = a mesma parte das outras casas do mesmo espaço.</Text>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: CP.card, borderColor: CP.borda, borderWidth: 1, borderRadius: RAIO.m, padding: ESP.l, marginTop: ESP.l },
  tit: { color: CP.texto, fontSize: 16, fontWeight: '700' },
  sub: { color: CP.dim, fontSize: 12, lineHeight: 17 },
  chip: { borderWidth: 1, borderColor: CP.borda, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, marginLeft: 6 },
  chipOn: { backgroundColor: CP.rosa, borderColor: CP.rosa },
  chipTxt: { color: CP.texto, fontSize: 12, fontWeight: '600' },
  numeros: { flexDirection: 'row', gap: ESP.m, marginTop: ESP.m, marginBottom: ESP.s },
  num: { color: CP.texto, fontSize: 26, fontWeight: '800', fontVariant: ['tabular-nums'] },
  linha: { flexDirection: 'row', alignItems: 'center', gap: ESP.s, paddingVertical: ESP.s, borderTopWidth: 1, borderTopColor: CP.borda },
  linhaTit: { color: CP.texto, fontSize: 14, fontWeight: '600' },
  sinal: { fontSize: 11.5, fontWeight: '700', textAlign: 'right' },
});
