// dez/2026 (B2) — quadro fixo dos Membros Fundadores no pé da Home (no lugar da faixa de logos que rodava).
// Grade de 2 colunas, até 6 cartões: logo em quadrado branco, "Nº 0X" dourado (migração 166; sem número, some),
// nome e "tipo · bairro". Mesma regra de quem é fundador da Home: selo real em local_badges ("fundador", ativo).
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { CATEGORIA_REAL_LABEL } from '../../lib/categorias';
import { supabase } from '../../lib/supabase';
import { formatarNome } from '../../lib/texto';
import { TituloSecao } from './TituloSecao';
import { COR, RAIO } from './tema';

type Fundador = { id: string; nome: string; logo: string | null; linha: string; numero: number | null };

type Props = {
  titulo: string;
  frase: string;
  textoVerTodos: string;
  textoSejaParceiro: string;
  aoVerTodos: () => void;
  aoSejaParceiro: () => void;
};

export default function QuadroFundadores({ titulo, frase, textoVerTodos, textoSejaParceiro, aoVerTodos, aoSejaParceiro }: Props) {
  const router = useRouter();
  const [lista, setLista] = useState<Fundador[] | null>(null);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const { data, error } = await supabase
        .from('local_badges')
        .select('locais!inner(id, nome, categoria, subcategoria, logo_url, foto_capa_url, bairro, bairro_exibicao, cidade, status)')
        .ilike('rotulo', '%fundador%')
        .eq('ativo', true)
        .eq('locais.status', 'aprovado')
        .limit(100);
      if (!vivo) return;
      if (error) { setLista([]); return; }
      const mapa = new Map<string, any>();
      ((data as any[]) || []).map((r) => r.locais).filter(Boolean).forEach((l) => mapa.set(l.id, l));
      const ids = Array.from(mapa.keys());
      // Nº do fundador (migração 166). Sem a coluna, a consulta falha e os cartões ficam sem número.
      const numeros = new Map<string, number>();
      if (ids.length) {
        const r = await (supabase.from('locais') as any).select('id, fundador_numero').in('id', ids);
        if (!r.error) ((r.data as any[]) || []).forEach((x) => { if (x.fundador_numero) numeros.set(x.id, x.fundador_numero); });
      }
      if (!vivo) return;
      const out: Fundador[] = Array.from(mapa.values()).map((l) => ({
        id: l.id,
        nome: formatarNome(l.nome),
        logo: l.logo_url || l.foto_capa_url || null,
        linha: [l.subcategoria || CATEGORIA_REAL_LABEL[l.categoria] || '', l.bairro_exibicao || l.bairro || l.cidade || ''].filter(Boolean).join(' · '),
        numero: numeros.get(l.id) ?? null,
      }));
      out.sort((a, b) => (a.numero ?? 9999) - (b.numero ?? 9999) || a.nome.localeCompare(b.nome, 'pt-BR'));
      setLista(out);
    })().catch(() => { if (vivo) setLista([]); });
    return () => { vivo = false; };
  }, []);

  if (!lista || lista.length === 0) return null;
  return (
    <View style={{ marginHorizontal: 16 }}>
      <TituloSecao texto={titulo} />
      <Text style={s.frase}>{frase}</Text>
      <View style={s.grade}>
        {lista.slice(0, 6).map((f) => (
          <Pressable
            key={f.id}
            style={({ pressed }) => [s.card, pressed && { opacity: 0.8 }]}
            onPress={() => router.push(`/business/${f.id}` as any)}
            accessibilityRole="button"
            accessibilityLabel={`${f.numero ? `Fundador número ${f.numero}. ` : ''}${f.nome}. ${f.linha}`}
          >
            <View style={s.logo}>
              {f.logo ? <Image source={{ uri: f.logo }} style={s.logoImg} resizeMode="contain" /> : <Text style={s.logoIni}>{f.nome.slice(0, 2).toUpperCase()}</Text>}
            </View>
            {!!f.numero && <Text style={s.numero}>Nº {String(f.numero).padStart(2, '0')}</Text>}
            <Text style={s.nome} numberOfLines={2}>{f.nome}</Text>
            {!!f.linha && <Text style={s.linha} numberOfLines={1}>{f.linha}</Text>}
          </Pressable>
        ))}
      </View>
      <Pressable style={({ pressed }) => [s.botao, pressed && { opacity: 0.8 }]} onPress={aoVerTodos} accessibilityRole="button">
        <Text style={s.botaoTxt}>{textoVerTodos}</Text>
      </Pressable>
      <Pressable style={s.parceiro} onPress={aoSejaParceiro} accessibilityRole="link">
        <Text style={s.parceiroTxt}>{textoSejaParceiro}</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  frase: { color: COR.detalhe, fontSize: 14, lineHeight: 20, marginTop: -4, marginBottom: 12, marginHorizontal: 2 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { width: '48%', flexGrow: 1, backgroundColor: COR.cartao, borderRadius: RAIO.bloco, padding: 12, minHeight: 150 },
  logo: { width: 56, height: 56, borderRadius: 14, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', padding: 5 },
  logoImg: { width: '100%', height: '100%' },
  logoIni: { color: '#1C1530', fontSize: 18, fontWeight: '800' },
  numero: { color: COR.dourado, fontSize: 12, fontWeight: '800', marginTop: 10 },
  nome: { color: COR.texto, fontSize: 15, fontWeight: '700', lineHeight: 19, marginTop: 2 },
  linha: { color: COR.detalhe, fontSize: 12, marginTop: 2 },
  botao: { marginTop: 12, minHeight: 48, borderRadius: RAIO.botao, borderWidth: 1, borderColor: COR.separador, alignItems: 'center', justifyContent: 'center' },
  botaoTxt: { color: COR.texto, fontSize: 15, fontWeight: '700' },
  parceiro: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  parceiroTxt: { color: COR.rosa, fontSize: 14, fontWeight: '600', textAlign: 'center' },
});
