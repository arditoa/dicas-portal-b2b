// 03/12/2026 — Porta: lista da noite da AGENDA do bar (quem pediu "Nome na lista" pelo app). Marca quem chegou.
// Some quando ninguém pediu. Sem a migração 174, não aparece.
import { Feather } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { listaDaNoite, marcarChegada, NomeNaLista } from '../../lib/listaAgenda';

export default function ListaAgendaPorta({ localId }: { localId: string }) {
  const [lista, setLista] = useState<NomeNaLista[] | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const carregar = useCallback(() => { void listaDaNoite(localId).then(setLista); }, [localId]);
  useEffect(() => { carregar(); }, [carregar]);
  if (!lista || lista.length === 0) return null;
  const chegaram = lista.filter((x) => x.chegou_em).length;
  const pessoas = lista.reduce((n, x) => n + 1 + (x.acompanhantes || 0), 0);
  const alternar = async (x: NomeNaLista) => {
    setOcupado(x.presenca_id);
    try { await marcarChegada(x.presenca_id, !x.chegou_em); carregar(); }
    catch (e: any) { Alert.alert('Lista da noite', e?.message || 'Não deu agora.'); }
    finally { setOcupado(null); }
  };
  return (
    <View style={s.caixa}>
      <View style={s.topo}>
        <Text style={s.titulo}>Lista da noite · agenda</Text>
        <Text style={s.qtd}>{chegaram}/{lista.length} chegaram · {pessoas} pessoas</Text>
      </View>
      {lista.map((x) => (
        <View key={x.presenca_id} style={s.linha}>
          <View style={{ flex: 1 }}>
            <Text style={s.nome}>{x.nome}{x.acompanhantes ? ` +${x.acompanhantes}` : ''}</Text>
            {!!x.atracao && x.atracao !== 'Programação do dia' && <Text style={s.sub}>{x.atracao}</Text>}
          </View>
          <TouchableOpacity onPress={() => void alternar(x)} disabled={ocupado === x.presenca_id} style={[s.botao, !!x.chegou_em && s.botaoOk]} accessibilityRole="button">
            {ocupado === x.presenca_id ? <ActivityIndicator color="#FFF" size="small" /> : (
              <>
                <Feather name={x.chegou_em ? 'check' : 'log-in'} size={14} color="#FFF" />
                <Text style={s.botaoTxt}>{x.chegou_em ? 'Chegou' : 'Entrar'}</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  caixa: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, marginTop: 12, borderWidth: 1, borderColor: '#E5E5EA' },
  topo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  titulo: { fontSize: 15, fontWeight: '800', color: '#1C1C1E' },
  qtd: { fontSize: 12, color: '#6E6E73', fontWeight: '600' },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E5E5EA' },
  nome: { fontSize: 15, fontWeight: '700', color: '#1C1C1E' },
  sub: { fontSize: 12, color: '#6E6E73', marginTop: 1 },
  botao: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: '#C2185B' },
  botaoOk: { backgroundColor: '#34C759' },
  botaoTxt: { color: '#FFF', fontSize: 13, fontWeight: '800' },
});
