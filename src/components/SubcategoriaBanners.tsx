// Corpo de TODA página de categoria (out/2026): em vez de despejar a lista de locais, mostra banners
// segmentados — um por subcategoria — com a foto de um local da própria subcategoria e a contagem.
// Tocar abre a lista só daquela subcategoria. As subcategorias vêm dos próprios locais (texto livre do
// cadastro), agrupadas sem diferenciar maiúscula/minúscula; quem não informou cai em "Outros".
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { type ComponentRef, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';

import { useAuth } from '../lib/authContext';
import { registrarAviso } from '../lib/avisos';
import { useI18n } from '../lib/i18n';
import { SubDef, subcategoriaFixa } from '../lib/subcategorias';

const C = { card: '#161520', border: '#232230', text: '#FFFFFF', dim: '#A0A0B2', pink: '#E1306C', purple: '#7E57C2' };

export const chaveSubcategoria = (s?: string | null) => (s || '').trim().toLowerCase();

export type GrupoSub = { chave: string; rotulo: string; qtd: number; foto: string | null };

// Chave da subcategoria de um local: com lista fixa da categoria, a da subcategoria que ele encaixa ('' = Outros);
// sem lista fixa, o próprio texto livre normalizado.
export function chaveDoLocal(l: { subcategoria?: string | null }, defs?: SubDef[]): string {
  if (!defs) return chaveSubcategoria(l.subcategoria);
  return subcategoriaFixa(defs, l.subcategoria)?.chave ?? '';
}

// 02/12/2026 — o local pode ter várias subcategorias (migration 171: `subcategorias`). Devolve TODAS as chaves
// dele (sem repetir); sem a lista, usa a `subcategoria` de sempre.
export function chavesDoLocal(l: { subcategoria?: string | null; subcategorias?: string[] | null }, defs?: SubDef[]): string[] {
  const textos = l.subcategorias && l.subcategorias.length ? l.subcategorias : [l.subcategoria ?? null];
  const out: string[] = [];
  for (const t of textos) {
    const k = chaveDoLocal({ subcategoria: t }, defs);
    if (!out.includes(k)) out.push(k);
  }
  // Com alguma subcategoria reconhecida, não conta também em "Outros".
  return out.length > 1 ? out.filter((k) => k !== '') : out;
}

/** O local está nesta subcategoria (qualquer uma das dele)? */
export const localNaSubcategoria = (l: { subcategoria?: string | null; subcategorias?: string[] | null }, chave: string, defs?: SubDef[]) =>
  chavesDoLocal(l, defs).includes(chave);

export function agruparSubcategorias(
  locais: { subcategoria?: string | null; subcategorias?: string[] | null; foto_capa_url?: string | null }[],
  defs?: SubDef[]
): GrupoSub[] {
  const m = new Map<string, GrupoSub>();
  // Com lista fixa, todas as subcategorias aparecem (mesmo com 0 locais), na ordem definida.
  if (defs) for (const d of defs) m.set(d.chave, { chave: d.chave, rotulo: d.rotulo, qtd: 0, foto: null });
  for (const l of locais) {
    // um local com 2 subcategorias conta uma vez em cada uma
    for (const chave of chavesDoLocal(l, defs)) {
      const textoLivre = (l.subcategorias || []).find((t) => chaveSubcategoria(t) === chave) ?? l.subcategoria ?? '';
      const rotulo = defs ? (defs.find((d) => d.chave === chave)?.rotulo ?? 'Outros') : chave ? textoLivre.trim() : 'Outros';
      const g = m.get(chave) || { chave, rotulo, qtd: 0, foto: null };
      g.qtd += 1;
      if (!g.foto && l.foto_capa_url) g.foto = l.foto_capa_url;
      m.set(chave, g);
    }
  }
  const lista = Array.from(m.values());
  if (defs) {
    // Ordem definida: abertas, depois as "em breve"; "Outros" por último.
    const breve = (g: GrupoSub) => !!defs.find((d) => d.chave === g.chave)?.breve;
    return [
      ...lista.filter((g) => g.chave !== '' && !breve(g)),
      ...lista.filter((g) => g.chave !== '' && breve(g)),
      ...lista.filter((g) => g.chave === ''),
    ];
  }
  // Sem lista fixa: maiores primeiro; "Outros" sempre por último.
  return lista.sort((a, b) => (a.chave === '' ? 1 : b.chave === '' ? -1 : b.qtd - a.qtd || a.rotulo.localeCompare(b.rotulo, 'pt-BR')));
}

type Props = { grupos: GrupoSub[]; onAbrir: (chave: string) => void; defs?: SubDef[]; selecionada?: string | null; compacto?: boolean; cor?: string; largura?: number; categoriaAviso?: string; estado?: { breve: Set<string>; ativas: Set<string> } }; // categoriaAviso = prefixo do "avise-me" das subcategorias em breve; cor = a do ícone da categoria na Home; estado = "Em breve"/"Ativar" escolhido no /admin

// Ícones redondos no mesmo desenho das categorias da Home (círculo 46, legenda de até 2 linhas, rolagem lateral).
export default function SubcategoriaBanners({ grupos, onAbrir, defs, selecionada, compacto, cor, largura, categoriaAviso, estado }: Props) {
  const router = useRouter();
  const { user } = useAuth();
  const { t } = useI18n();
  const { width } = useWindowDimensions();
  // Largura fixa por ícone: cabe a palavra mais longa (ex.: "Coquetelaria") sem quebrar no meio.
  // Compacto (Eventos): os ícones se dividem na largura da tela, bem juntos, sem precisar rolar.
  const corIcone = cor || C.pink;
  // 02/12/2026 — as "em breve" não aparecem mais (mesma regra da Home); só as que já abrem.
  const abertas = grupos.filter((g) => {
    const d = defs?.find((x) => x.chave === g.chave);
    return !(estado?.breve.has(g.chave) ? true : estado?.ativas.has(g.chave) ? false : !!d?.breve || g.qtd === 0);
  });
  const larg = largura ? largura : compacto ? Math.max(64, Math.min(84, Math.floor((width - 32) / Math.max(abertas.length, 1)))) : Math.floor((width - 32) / 4); // 02/12/2026: mesma grade de 4 da Home
  const refRolagem = useRef<ComponentRef<typeof ScrollView>>(null);
  const [rol, setRol] = useState({ x: 0, conteudo: 0, visivel: 0 });
  const temMais = rol.conteudo > rol.visivel + 8 && rol.x + rol.visivel < rol.conteudo - 8;
  if (abertas.length === 0) return null;
  return (
    <View style={[s.raiz, compacto && { marginTop: 0 }]}>
      <ScrollView
        ref={refRolagem}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -16 }}
        contentContainerStyle={[s.linha, compacto && { gap: 0 }]}
        scrollEventThrottle={32}
        onScroll={(e) => setRol((a) => ({ ...a, x: e.nativeEvent.contentOffset.x }))}
        onContentSizeChange={(w) => setRol((a) => ({ ...a, conteudo: w }))}
        onLayout={(e) => setRol((a) => ({ ...a, visivel: e.nativeEvent.layout.width }))}
      >
        {/* Rodada 142 — sempre as abertas primeiro e as "em breve" depois (em todas as categorias). */}
        {[...abertas]
          .map((g, i) => {
            const d = defs?.find((x) => x.chave === g.chave);
            const fica = estado?.breve.has(g.chave) ? true : estado?.ativas.has(g.chave) ? false : !!d?.breve || g.qtd === 0;
            return { g, i, fica };
          })
          .sort((x, y) => Number(x.fica) - Number(y.fica) || x.i - y.i)
          .map(({ g }) => {
          const def = defs?.find((d) => d.chave === g.chave);
          const icone = def?.icone || 'more-horizontal';
          const nomeCurto = def?.curto || g.rotulo;
          const corBola = (def as any)?.cor || corIcone; // 02/12/2026: cor própria por bolinha (telas de seção da Home)
          // /admin manda: "Em breve" força o selo; "Ativar" tira o selo. Sem escolha, é automático (selo só enquanto não há local).
          const forcaBreve = !!estado?.breve.has(g.chave);
          const forcaAtiva = !!estado?.ativas.has(g.chave);
          const breve = forcaBreve ? true : forcaAtiva ? false : !!def?.breve || g.qtd === 0;
          const avisar = forcaBreve || (!forcaAtiva && !!def?.breve);
          return (
            <TouchableOpacity
              key={g.chave || 'outros'}
              activeOpacity={0.8}
              style={[s.item, { width: larg }]}
              onPress={() =>
                avisar
                  ? registrarAviso({ userId: user?.id, alvo: `sub-${categoriaAviso || 'cat'}-${g.chave}`, alvoLabel: g.rotulo, t, irParaLogin: () => router.push('/(tabs)/profile') })
                  : onAbrir(g.chave)
              }
              accessibilityRole="button"
              accessibilityLabel={`${g.rotulo}, ${breve ? 'em breve' : `${g.qtd} ${g.qtd === 1 ? 'local' : 'locais'}`}`}
            >
              {/* 01/12/2026 — círculo cheio na cor da categoria (igual à Home); escolhida = anel branco; em breve = apagado, sem etiqueta. */}
              <View style={[s.circulo, { backgroundColor: breve ? C.card : corBola }, selecionada === g.chave && s.circuloEscolhido, breve && { opacity: 0.45 }]}>
                <Feather name={icone as any} size={19} color={breve ? C.dim : corDoIconeSub(corBola)} />
              </View>
              <View style={[s.rotuloBox, compacto && { marginTop: 4 }]}>
                <Text style={[s.rotulo, breve && { color: C.dim }]} numberOfLines={/[ \n]/.test(nomeCurto) ? 2 : 1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1}>{nomeCurto}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      {temMais && (
        <TouchableOpacity
          style={s.setaMais}
          activeOpacity={0.85}
          onPress={() => refRolagem.current?.scrollTo({ x: Math.min(rol.x + larg * 3, Math.max(0, rol.conteudo - rol.visivel)), animated: true })}
          accessibilityRole="button"
          accessibilityLabel="Ver mais subcategorias"
        >
          <Feather name="chevron-right" size={18} color="#FFF" />
        </TouchableOpacity>
      )}
    </View>
  );
}

// Ícone sobre a cor cheia: escuro nas cores claras, branco nas demais (mesma regra da Home).
const corDoIconeSub = (cor?: string) => {
  if (!cor || !/^#[0-9a-f]{6}$/i.test(cor)) return '#FFFFFF';
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.55 ? '#1A0B2E' : '#FFFFFF';
};

const s = StyleSheet.create({
  raiz: { marginTop: 8 },
  setaMais: { position: 'absolute', right: -8, top: 9, width: 28, height: 28, borderRadius: 14, backgroundColor: C.pink, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 4 },
  circuloAtivo: { backgroundColor: C.pink, borderColor: C.pink },
  titulo: { fontSize: 16, fontWeight: '800', color: C.text, marginBottom: 10 },
  linha: { paddingHorizontal: 16, gap: 4 },
  item: { alignItems: 'center' },
  circulo: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  circuloEscolhido: { borderWidth: 3, borderColor: '#FFFFFF' },
  rotuloBox: { height: 30, marginTop: 8, alignSelf: 'stretch', paddingHorizontal: 2, justifyContent: 'flex-start', alignItems: 'center' },
  rotulo: { fontSize: 12, lineHeight: 14, fontWeight: '600', color: C.text, textAlign: 'center' },
  // Selo "EM BREVE" igual ao da Home e da Dicas Trip.
  emBreveBadge: { position: 'absolute', bottom: -4, backgroundColor: C.purple, paddingHorizontal: 4, paddingVertical: 1, borderRadius: 4 },
  emBreveTexto: { fontSize: 7, fontWeight: '800', color: '#FFF' },
});
