// Modo equipe · Números (dez/2026): o painel da equipe, filtrado por cidade e período.
// Casas no ar, esperando, novas no período, festas próximas, check-ins e planos pagos; cadastros por categoria
// e por plano; ranking de cidades. Tocar numa categoria ou cidade abre a aba Casas já filtrada.
// A cidade vem do campo livre do cadastro: o painel junta grafias iguais sem acento/maiúscula ("SAO PAULO" = "São Paulo").
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import TelaAdm, { CA, sa } from '../../../components/adm/TelaAdm';
import { CATEGORIA_REAL_LABEL } from '../../../lib/categorias';
import { supabase } from '../../../lib/supabase';

type Casa = { id: string; cidade: string | null; categoria: string | null; status: string; plano_comercial: string | null; plano_comercial_status: string | null; created_at: string };
type Festa = { id: string; local_id: string | null; data_inicio: string; status: string };
type Check = { local_id: string; created_at: string };
type Periodo = 7 | 30 | 0;

const SEM_CIDADE = '__sem__';
const chaveCidade = (c: string | null) => {
  const t = (c || '').trim();
  return t ? t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase() : SEM_CIDADE;
};
const nomeCategoria = (c: string | null) => (c === 'lugares' ? 'Bares & Vida Noturna' : (c && CATEGORIA_REAL_LABEL[c]) || c || 'Sem categoria');
const NOME_PLANO: Record<string, string> = { fundador: 'Fundador', premium: 'Premium', intermediario: 'Intermediário', starter: 'Starter', freemium: 'Gratuito' };
const ORDEM_PLANO = ['fundador', 'premium', 'intermediario', 'starter', 'freemium'];
const pago = (c: Casa) => ['fundador', 'premium', 'intermediario'].includes(c.plano_comercial || '') && (c.plano_comercial_status ?? 'ativo') === 'ativo';

export default function NumerosAdm() {
  const router = useRouter();
  const [casas, setCasas] = useState<Casa[] | null>(null);
  const [festas, setFestas] = useState<Festa[]>([]);
  const [checks, setChecks] = useState<Check[]>([]);
  const [usuarios, setUsuarios] = useState<{ total: number; novos: number } | null>(null);
  const [cidade, setCidade] = useState<string>(''); // '' = todas
  const [periodo, setPeriodo] = useState<Periodo>(30);
  const [atualizando, setAtualizando] = useState(false);

  const carregar = useCallback(async () => {
    const desde = new Date(Date.now() - 30 * 864e5).toISOString();
    const [c, f, k, u, u7] = await Promise.all([
      supabase.from('locais').select('id, cidade, categoria, status, plano_comercial, plano_comercial_status, created_at').limit(5000),
      supabase.from('eventos').select('id, local_id, data_inicio, status').eq('status', 'aprovado').gte('data_inicio', new Date().toISOString()).limit(2000),
      supabase.from('checkins').select('local_id, created_at').gte('created_at', desde).is('cancelado_em', null).limit(10000),
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase.from('profiles').select('id', { count: 'exact', head: true }).gte('created_at', new Date(Date.now() - (periodo || 3650) * 864e5).toISOString()),
    ]);
    setCasas((c.data as Casa[]) || []);
    setFestas((f.data as Festa[]) || []);
    setChecks((k.data as Check[]) || []);
    setUsuarios(u.error ? null : { total: u.count || 0, novos: u7.count || 0 });
  }, [periodo]);
  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));

  // Cidades (nome mais usado de cada grupo), da que tem mais casas para a que tem menos.
  const cidades = useMemo(() => {
    const m = new Map<string, { nome: string; total: number; noAr: number; pagos: number; grafias: Map<string, number> }>();
    for (const c of casas || []) {
      if (c.status === 'rejeitado') continue;
      const k = chaveCidade(c.cidade);
      const g = m.get(k) || { nome: '', total: 0, noAr: 0, pagos: 0, grafias: new Map() };
      g.total += 1;
      if (c.status === 'aprovado') g.noAr += 1;
      if (c.status === 'aprovado' && pago(c)) g.pagos += 1;
      const n = (c.cidade || '').trim() || 'Sem cidade';
      g.grafias.set(n, (g.grafias.get(n) || 0) + 1);
      m.set(k, g);
    }
    return Array.from(m.entries()).map(([k, g]) => ({ chave: k, nome: Array.from(g.grafias.entries()).sort((a, b) => b[1] - a[1])[0][0], total: g.total, noAr: g.noAr, pagos: g.pagos }))
      .sort((a, b) => (a.chave === SEM_CIDADE ? 1 : b.chave === SEM_CIDADE ? -1 : b.total - a.total));
  }, [casas]);

  const naCidade = useCallback((c: Casa) => !cidade || chaveCidade(c.cidade) === cidade, [cidade]);
  const dados = useMemo(() => {
    const todas = (casas || []).filter((c) => c.status !== 'rejeitado' && naCidade(c));
    const ids = new Set(todas.map((c) => c.id));
    const corte = periodo ? Date.now() - periodo * 864e5 : 0;
    const noAr = todas.filter((c) => c.status === 'aprovado');
    const porCat = new Map<string, { noAr: number; esperando: number }>();
    for (const c of todas) {
      const k = c.categoria || '';
      const g = porCat.get(k) || { noAr: 0, esperando: 0 };
      if (c.status === 'aprovado') g.noAr += 1; else if (c.status === 'pendente') g.esperando += 1;
      porCat.set(k, g);
    }
    const porPlano = new Map<string, number>();
    for (const c of noAr) { const k = c.plano_comercial || 'freemium'; porPlano.set(k, (porPlano.get(k) || 0) + 1); }
    return {
      noAr: noAr.length,
      esperando: todas.filter((c) => c.status === 'pendente').length,
      novas: todas.filter((c) => new Date(c.created_at).getTime() >= corte).length,
      pagos: noAr.filter(pago).length,
      festas: festas.filter((f) => f.local_id && ids.has(f.local_id)).length,
      checkins: checks.filter((k) => ids.has(k.local_id) && new Date(k.created_at).getTime() >= (periodo ? corte : 0)).length,
      porCat: Array.from(porCat.entries()).map(([k, g]) => ({ chave: k, nome: nomeCategoria(k || null), ...g })).sort((a, b) => b.noAr + b.esperando - (a.noAr + a.esperando)),
      porPlano: ORDEM_PLANO.filter((p) => porPlano.has(p)).map((p) => ({ plano: p, n: porPlano.get(p) || 0 })),
    };
  }, [casas, festas, checks, naCidade, periodo]);

  const nomeCidade = cidade ? cidades.find((c) => c.chave === cidade)?.nome || '' : '';
  const maxCat = Math.max(1, ...dados.porCat.map((c) => c.noAr + c.esperando));
  const abrirCasas = (extra: Record<string, string>) => {
    const p = new URLSearchParams({ ...(cidade && cidade !== SEM_CIDADE ? { cidade: nomeCidade } : {}), ...extra }).toString();
    router.push(`/adm/locais?${p}` as any);
  };
  const rotPeriodo = periodo === 7 ? 'em 7 dias' : periodo === 30 ? 'em 30 dias' : 'desde o início';

  return (
    <TelaAdm titulo="Números" subtitulo={cidade ? `${nomeCidade} · ${rotPeriodo}` : `Todas as cidades · ${rotPeriodo}`} atualizando={atualizando}
      aoAtualizar={async () => { setAtualizando(true); await carregar(); setAtualizando(false); }}>
      {/* Filtro de cidade */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 10 }}>
        <TouchableOpacity style={[e.chip, !cidade && e.chipOn]} onPress={() => setCidade('')} accessibilityRole="button" accessibilityState={{ selected: !cidade }}>
          <Text style={[e.chipTxt, !cidade && e.chipTxtOn]}>Todas · {cidades.reduce((s, c) => s + c.total, 0)}</Text>
        </TouchableOpacity>
        {cidades.map((c) => (
          <TouchableOpacity key={c.chave} style={[e.chip, cidade === c.chave && e.chipOn]} onPress={() => setCidade(cidade === c.chave ? '' : c.chave)} accessibilityRole="button" accessibilityState={{ selected: cidade === c.chave }}>
            <Text style={[e.chipTxt, cidade === c.chave && e.chipTxtOn]}>{c.nome} · {c.total}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      {/* Período */}
      <View style={e.segmento}>
        {([[7, '7 dias'], [30, '30 dias'], [0, 'Tudo']] as const).map(([v, r]) => (
          <TouchableOpacity key={v} style={[e.segBtn, periodo === v && e.segAtivo]} onPress={() => setPeriodo(v)} accessibilityRole="tab" accessibilityState={{ selected: periodo === v }}>
            <Text style={[e.segTxt, periodo === v && e.segTxtAtivo]}>{r}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {casas === null ? <ActivityIndicator color={CA.rosa} style={{ marginTop: 20 }} /> : (
        <>
          <View style={[e.grade, { marginTop: 12 }]}>
            {[
              { v: dados.noAr, r: 'casas no ar', ir: () => abrirCasas({}) },
              { v: dados.esperando, r: 'esperando aprovação', ir: () => router.push('/adm/aprovar' as any), cor: dados.esperando ? CA.amarelo : undefined },
              { v: `+${dados.novas}`, r: `cadastros novos ${rotPeriodo}`, cor: CA.verde },
              { v: dados.pagos, r: 'com plano pago', ir: () => abrirCasas({ plano: 'pagos' }) },
              { v: dados.festas, r: 'festas marcadas', ir: null },
              { v: dados.checkins, r: periodo === 0 ? 'check-ins em 30 dias' : `check-ins ${rotPeriodo}`, ir: null },
            ].map((x) => (
              <TouchableOpacity key={x.r} style={e.caixa} disabled={!x.ir} onPress={() => x.ir?.()} accessibilityRole={x.ir ? 'button' : undefined}>
                <Text style={[e.valor, x.cor ? { color: x.cor } : null]}>{x.v}</Text>
                <Text style={e.rot}>{x.r}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={sa.secao}>CADASTROS POR CATEGORIA</Text>
          {dados.porCat.length === 0 ? <Text style={sa.vazio}>Nenhuma casa nesta cidade ainda.</Text> : (
            <View style={sa.lista}>
              {dados.porCat.map((c, i) => (
                <TouchableOpacity key={c.chave} style={[e.linhaCat, i < dados.porCat.length - 1 && sa.borda]} onPress={() => abrirCasas({ categoria: c.chave || '__vazia' })} accessibilityRole="button" accessibilityLabel={`${c.nome}: ${c.noAr} no ar, ${c.esperando} esperando`}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <Text style={[sa.tit, { fontSize: 13.5 }]}>{c.nome}</Text>
                      <Text style={[sa.tit, { fontSize: 13.5 }]}>{c.noAr}{c.esperando ? <Text style={{ color: CA.amarelo, fontWeight: '700' }}> +{c.esperando}</Text> : null}</Text>
                    </View>
                    <View style={e.barraFundo}>
                      <View style={[e.barra, { width: `${(c.noAr / maxCat) * 100}%` }]} />
                      {c.esperando > 0 && <View style={[e.barra, { width: `${(c.esperando / maxCat) * 100}%`, backgroundColor: CA.amarelo }]} />}
                    </View>
                  </View>
                  <Feather name="chevron-right" size={15} color={CA.fraco} />
                </TouchableOpacity>
              ))}
            </View>
          )}
          <Text style={[sa.vazio, { marginTop: -2 }]}>Rosa: no ar · amarelo: esperando aprovação. Conta a categoria principal da casa.</Text>

          <Text style={sa.secao}>CASAS NO AR POR PLANO</Text>
          <View style={sa.lista}>
            {dados.porPlano.map((p, i) => (
              <TouchableOpacity key={p.plano} style={[sa.linha, i < dados.porPlano.length - 1 && sa.borda]} onPress={() => abrirCasas({ plano: p.plano })} accessibilityRole="button">
                <Text style={[sa.tit, { flex: 1, fontSize: 13.5 }]}>{NOME_PLANO[p.plano] || p.plano}</Text>
                <Text style={[sa.tit, { fontSize: 13.5 }]}>{p.n}</Text>
                <Feather name="chevron-right" size={15} color={CA.fraco} />
              </TouchableOpacity>
            ))}
          </View>

          {!cidade && (
            <>
              <Text style={sa.secao}>CIDADES</Text>
              <View style={sa.lista}>
                {cidades.map((c, i) => (
                  <TouchableOpacity key={c.chave} style={[sa.linha, i < cidades.length - 1 && sa.borda]} onPress={() => setCidade(c.chave)} accessibilityRole="button">
                    <Text style={[sa.tit, { flex: 1, fontSize: 13.5 }, c.chave === SEM_CIDADE && { color: CA.amarelo }]}>{c.nome}</Text>
                    <Text style={[sa.sub, { fontSize: 12, marginRight: 6 }]}>{c.noAr} no ar · {c.pagos} pagos</Text>
                    <Text style={[sa.tit, { fontSize: 13.5 }]}>{c.total}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              {cidades.some((c) => c.chave === SEM_CIDADE) && <Text style={[sa.vazio, { marginTop: -2 }]}>"Sem cidade" não aparece no filtro de cidade do app: vale completar o cadastro.</Text>}
            </>
          )}

          {usuarios && (
            <>
              <Text style={sa.secao}>PÚBLICO (APP TODO)</Text>
              <View style={e.grade}>
                <View style={e.caixa}><Text style={e.valor}>{usuarios.total}</Text><Text style={e.rot}>pessoas com conta</Text></View>
                <View style={e.caixa}><Text style={[e.valor, { color: CA.verde }]}>+{usuarios.novos}</Text><Text style={e.rot}>contas novas {rotPeriodo}</Text></View>
              </View>
              <Text style={[sa.vazio, { marginTop: 4 }]}>A conta da pessoa não guarda cidade, então este número é do app todo.</Text>
            </>
          )}
        </>
      )}
    </TelaAdm>
  );
}

const e = StyleSheet.create({
  chip: { borderWidth: 1, borderColor: CA.borda, borderRadius: 999, paddingHorizontal: 12, minHeight: 34, justifyContent: 'center', backgroundColor: CA.card },
  chipOn: { backgroundColor: CA.rosa, borderColor: CA.rosa },
  chipTxt: { color: CA.texto, fontSize: 13, fontWeight: '600' },
  chipTxtOn: { color: '#FFF', fontWeight: '800' },
  segmento: { flexDirection: 'row', backgroundColor: CA.card, borderWidth: 1, borderColor: CA.borda, borderRadius: 12, padding: 3 },
  segBtn: { flex: 1, minHeight: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  segAtivo: { backgroundColor: '#2A2838' },
  segTxt: { color: CA.dim, fontSize: 13, fontWeight: '600' },
  segTxtAtivo: { color: CA.texto, fontWeight: '800' },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  caixa: { width: '48.5%', backgroundColor: CA.card, borderWidth: 1, borderColor: CA.borda, borderRadius: 14, padding: 12 },
  valor: { color: CA.texto, fontSize: 22, fontWeight: '900' },
  rot: { color: CA.dim, fontSize: 12, marginTop: 2 },
  linhaCat: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 11 },
  barraFundo: { flexDirection: 'row', height: 6, borderRadius: 3, backgroundColor: '#232230', overflow: 'hidden', marginTop: 6 },
  barra: { height: 6, backgroundColor: CA.rosa },
});
