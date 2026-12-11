// 11/12/2026 — Modo equipe · Vitrine > Home: quais faixas de benefícios aparecem na Home ("Ganhe mais saindo com o Dicas").
// Até 5 ativas ao mesmo tempo. Setas mudam a ordem. Tabela home_faixas_beneficios (migração 184).
import { Feather } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { CA, sa } from './TelaAdm';

const LIMITE = 5;
type Faixa = { chave: string; titulo: string; botao: string; icone: string; ordem: number; ativo: boolean };

export default function FaixasBeneficiosAdm() {
  const [faixas, setFaixas] = useState<Faixa[] | null>(null);
  const [semTabela, setSemTabela] = useState(false);
  // Últimos 30 dias, por faixa: vistas (exibição) e toques (clique), vindos de vitrine_eventos (secao 'beneficio:<chave>').
  const [numeros, setNumeros] = useState<Record<string, { v: number; c: number }>>({});

  const carregar = useCallback(async () => {
    const { data, error } = await (supabase.from('home_faixas_beneficios') as any).select('chave, titulo, botao, icone, ordem, ativo').order('ordem');
    if (error) { setSemTabela(true); setFaixas([]); return; }
    setSemTabela(false);
    setFaixas((data as Faixa[]) || []);
    const desde = new Date(Date.now() - 30 * 86400e3).toISOString();
    const ev = await (supabase.from('vitrine_eventos') as any).select('secao, tipo').like('secao', 'beneficio:%').gte('created_at', desde).limit(20000);
    const n: Record<string, { v: number; c: number }> = {};
    for (const e of ((ev?.data as { secao: string; tipo: string }[]) || [])) {
      const k = e.secao.slice('beneficio:'.length);
      n[k] = n[k] || { v: 0, c: 0 };
      if (e.tipo === 'clique') n[k].c += 1; else n[k].v += 1;
    }
    setNumeros(n);
  }, []);
  useEffect(() => { void carregar(); }, [carregar]);

  const lista = faixas || [];
  const ativas = lista.filter((f) => f.ativo).length;

  const ligar = async (f: Faixa, v: boolean) => {
    if (v && ativas >= LIMITE) return Alert.alert('Faixas de benefícios', `Já tem ${LIMITE} faixas ativas. Desligue uma antes de ligar outra.`);
    setFaixas(lista.map((x) => (x.chave === f.chave ? { ...x, ativo: v } : x)));
    const { error } = await (supabase.from('home_faixas_beneficios') as any).update({ ativo: v, updated_at: new Date().toISOString() }).eq('chave', f.chave);
    if (error) { Alert.alert('Faixas de benefícios', error.message); void carregar(); }
  };

  const mover = async (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= lista.length) return;
    const a = lista[i]; const b = lista[j];
    const nova = lista.map((x, k) => (k === i ? { ...b, ordem: a.ordem } : k === j ? { ...a, ordem: b.ordem } : x));
    setFaixas(nova);
    const r1 = await (supabase.from('home_faixas_beneficios') as any).update({ ordem: b.ordem }).eq('chave', a.chave);
    const r2 = await (supabase.from('home_faixas_beneficios') as any).update({ ordem: a.ordem }).eq('chave', b.chave);
    if (r1.error || r2.error) { Alert.alert('Faixas de benefícios', (r1.error || r2.error).message); void carregar(); }
  };

  return (
    <View>
      <View style={m.topo}>
        <Text style={m.tit}>Faixas de benefícios da Home</Text>
        <Text style={[m.cont, ativas >= LIMITE && { color: CA.verde }]}>{ativas} de {LIMITE} ativas</Text>
      </View>
      <Text style={[sa.sub, { marginBottom: 8 }]}>Os cartões "Ganhe mais saindo com o Dicas". Ligue até {LIMITE}; as setas mudam a ordem.</Text>
      <View style={sa.lista}>
        {lista.map((f, i) => (
          <View key={f.chave} style={i < lista.length - 1 ? sa.borda : undefined}>
            <View style={sa.linha}>
              <View style={m.ico}><Feather name={f.icone as any} size={15} color={f.ativo ? '#FFF' : CA.fraco} /></View>
              <View style={{ flex: 1 }}>
                <Text style={[sa.tit, !f.ativo && { color: CA.fraco }]} numberOfLines={2}>{f.titulo}</Text>
                <Text style={sa.sub}>Botão "{f.botao}"{f.chave === 'conta' ? ' · muda sozinho (Entrar / Ativar) e some quando a pessoa já ligou tudo' : ''}</Text>
                <Text style={sa.sub}>
                  {numeros[f.chave] ? `30 dias: ${numeros[f.chave].v} vistas · ${numeros[f.chave].c} toques${numeros[f.chave].v ? ` (${Math.round((numeros[f.chave].c / numeros[f.chave].v) * 100)}%)` : ''}` : '30 dias: sem dados ainda'}
                </Text>
              </View>
              <TouchableOpacity onPress={() => void mover(i, -1)} hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }} accessibilityRole="button" accessibilityLabel={`Subir ${f.titulo}`}><Feather name="chevron-up" size={18} color={i === 0 ? '#3A3950' : CA.dim} /></TouchableOpacity>
              <TouchableOpacity onPress={() => void mover(i, 1)} hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }} accessibilityRole="button" accessibilityLabel={`Descer ${f.titulo}`}><Feather name="chevron-down" size={18} color={i === lista.length - 1 ? '#3A3950' : CA.dim} /></TouchableOpacity>
              <Switch value={f.ativo} onValueChange={(v) => void ligar(f, v)} trackColor={{ true: CA.verde, false: '#3A3950' }} thumbColor="#FFF" />
            </View>
          </View>
        ))}
        {faixas && !lista.length && <Text style={[sa.vazio, { padding: 12 }]}>{semTabela ? 'Rode a migração 184 no Supabase para controlar as faixas por aqui. Enquanto isso o app mostra a lista padrão (5 faixas).' : 'Nenhuma faixa cadastrada.'}</Text>}
      </View>
    </View>
  );
}

const m = StyleSheet.create({
  topo: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 22, marginBottom: 4 },
  tit: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  cont: { color: CA.dim, fontSize: 13, fontWeight: '600' },
  ico: { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
});
