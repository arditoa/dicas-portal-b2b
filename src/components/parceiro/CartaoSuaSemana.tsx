// 12/12/2026 — Início do parceiro (casas com Agenda do bar): "Sua semana". Mostra os próximos dias sem nada no ar e resolve em 1 toque:
// "Repetir a semana passada" (nome, hora e entrada; sem o flyer antigo) ou "Abrir a agenda". Some quando a semana está completa.
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { DiaVazio, diasSemAgenda, repetirSemanaPassada } from '../../lib/parceiro/agendaRepetir';
import { recursosDaCategoria } from '../../lib/modoParceiro';
import { TIPO } from './tema';
import type { CoresParceiro } from './tema';

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const rotulo = (v: DiaVazio) => `${DIAS[v.diaSemana]} ${v.chave.slice(8, 10)}/${v.chave.slice(5, 7)}`;

export default function CartaoSuaSemana({ localId, categoria, c }: { localId?: string; categoria: string; c: CoresParceiro }) {
  const router = useRouter();
  const r = recursosDaCategoria(categoria);
  const [vazios, setVazios] = useState<DiaVazio[] | null>(null);
  const [fazendo, setFazendo] = useState(false);

  const carregar = useCallback(async () => {
    if (!localId || !r.agenda) return;
    try { setVazios(await diasSemAgenda(localId, 7)); } catch { setVazios(null); }
  }, [localId, r.agenda]);
  useEffect(() => { void carregar(); }, [carregar]);

  if (!r.agenda || !vazios || vazios.length === 0) return null;
  // Só incomoda quando falta algo nos próximos 4 dias; a semana mais distante não vira cobrança.
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const limite = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 3);
  const urgentes = vazios.filter((v) => { const [a, m, d] = v.chave.split('-').map(Number); return new Date(a, m - 1, d) <= limite; });
  if (urgentes.length === 0) return null;
  const copiaveis = vazios.filter((v) => v.origem);

  const repetir = async () => {
    if (!localId || fazendo) return;
    setFazendo(true);
    try {
      const n = await repetirSemanaPassada(localId, vazios);
      Alert.alert('Pronto', `${n} ${n === 1 ? 'dia entrou' : 'dias entraram'} na agenda. Abra a agenda para trocar o flyer e ajustar o que mudou.`);
      await carregar();
    } catch (e: any) {
      Alert.alert('Não deu certo', e?.message || 'Tente de novo.');
    } finally { setFazendo(false); }
  };

  return (
    <View style={[s.cartao, { backgroundColor: c.bloco, borderColor: c.separador }]}>
      <View style={s.linha}>
        <Feather name="calendar" size={18} color={c.rosa} />
        <Text style={[TIPO.textoForte, { color: c.texto, flex: 1 }]}>
          {urgentes.length === 1 ? 'Falta agenda em 1 dia' : `Faltam ${urgentes.length} dias na sua agenda`}
        </Text>
      </View>
      <Text style={[TIPO.detalhe, { color: c.secundario }]}>
        {/* 14/12: lista só os dias que o título conta (antes listava 5 e o título dizia 4) */}{urgentes.map(rotulo).join(' · ')}. Quem abre o app procura o que fazer hoje.
      </Text>
      <View style={s.botoes}>
        {copiaveis.length > 0 && (
          <TouchableOpacity style={[s.botao, { backgroundColor: c.rosa }]} onPress={() => void repetir()} disabled={fazendo} accessibilityRole="button" accessibilityLabel="Repetir a semana passada">
            {fazendo ? <ActivityIndicator color="#fff" /> : <Text style={s.botaoTxt}>Repetir semana passada ({copiaveis.length})</Text>}
          </TouchableOpacity>
        )}
        <TouchableOpacity style={[s.botao, { borderColor: c.separador, borderWidth: 1 }]} onPress={() => router.push('/parceiro/agenda' as any)} accessibilityRole="button" accessibilityLabel="Abrir a agenda">
          <Text style={[s.botaoTxt, { color: c.texto }]}>Abrir a agenda</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  cartao: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 8, marginBottom: 12 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  botoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  botao: { minHeight: 44, borderRadius: 12, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  botaoTxt: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
