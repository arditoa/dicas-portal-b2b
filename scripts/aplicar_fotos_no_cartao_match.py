#!/usr/bin/env python3
"""26/12/2026 — Match LGBT: fotos de quem está visível direto no cartão da casa (só para quem também está visível).
Pode rodar de novo."""
import pathlib, sys
p = pathlib.Path(__file__).resolve().parent.parent / 'src/components/perfil/CartaoQuemEstaAqui.tsx'
t = p.read_text(encoding='utf-8')
if 'FotosDoMatch' in t:
    print('ok (já estava)'); sys.exit(0)

def troca(velho, novo):
    global t
    if velho not in t: print('ERRO: não achei:', velho[:70]); sys.exit(1)
    t = t.replace(velho, novo, 1)

troca("import { ActivityIndicator, Alert, Pressable,", "import { ActivityIndicator, Alert, Image, Pressable,")
troca("import { Status, statusDaCasa } from '../../lib/quemEstaAqui';",
      "import { listar, Pessoa, Status, statusDaCasa, VIBES } from '../../lib/quemEstaAqui';")

troca("// 26/12/2026 — com o recurso liberado",
"""// 26/12/2026 (Andrea) — quem já está visível vê as fotos direto no cartão (até 8, a mais nova primeiro). Atualiza a cada 20 s.
// Quem não entrou no Match não vê ninguém: só aparece para quem também aparece.
const COR_AV: [string, string][] = [['#F0498F', '#8B5CF6'], ['#8B5CF6', '#22D3EE'], ['#F59E0B', '#F0498F'], ['#34D399', '#8B5CF6']];
function FotosDoMatch({ localId, onAbrir }: { localId: string; onAbrir: () => void }) {
  const { width } = useWindowDimensions();
  const [gente, setGente] = useState<Pessoa[] | null>(null);
  useEffect(() => {
    let vivo = true;
    const ler = () => listar(localId).then((l) => { if (vivo) setGente([...l].sort((a, b) => b.chegou_em.localeCompare(a.chegou_em))); }, () => {});
    void ler();
    const t = setInterval(ler, 20000);
    return () => { vivo = false; clearInterval(t); };
  }, [localId]);
  if (!gente?.length) return null;
  const lado = Math.floor((width - 32 - 28 - 3 * 6) / 4); // 4 por linha dentro do cartão
  const mostrar = gente.slice(0, 8);
  const resto = gente.length - mostrar.length;
  return (
    <View style={s.fotos}>
      {mostrar.map((p, i) => {
        const vibe = VIBES.find((v) => v.k === p.vibe);
        const [a, b] = COR_AV[i % COR_AV.length];
        const ultimo = resto > 0 && i === mostrar.length - 1;
        return (
          <Pressable key={p.sessao_id} onPress={onAbrir} style={({ pressed }) => [{ width: lado, height: Math.round(lado * 1.25) }, s.foto, pressed && { opacity: 0.85 }]}
            accessibilityRole="button" accessibilityLabel={`Pessoa no Match${vibe ? `, ${vibe.t}` : ''}. Abrir o Match`}>
            {p.url
              ? <Image source={{ uri: p.url }} style={StyleSheet.absoluteFill} resizeMode="cover" />
              : <Svg style={StyleSheet.absoluteFill}><Defs><LinearGradient id={`fm${i}`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={a} /><Stop offset="1" stopColor={b} /></LinearGradient></Defs><Rect x="0" y="0" width="100%" height="100%" fill={`url(#fm${i})`} /></Svg>}
            {!p.url && !!vibe && <Text style={{ fontSize: Math.round(lado * 0.34) }}>{vibe.e}</Text>}
            {!!p.url && !!vibe && <View style={s.vibe}><Text style={{ fontSize: 11 }}>{vibe.e}</Text></View>}
            {p.eu_acenei && <View style={s.acenei}><Text style={{ fontSize: 11 }}>👋</Text></View>}
            {ultimo && <View style={s.mais}><Text style={s.maisTxt}>+{resto + 1}</Text></View>}
          </Pressable>
        );
      })}
    </View>
  );
}

// 26/12/2026 — com o recurso liberado""")

troca("""</Text>
      <Pressable
        onPress={() => (userId ? router.push(`/quem-esta-aqui/${localId}` as any) : pedirLogin())}""",
"""</Text>
      {!!userId && st.minha_sessao && <FotosDoMatch localId={localId} onAbrir={() => router.push(`/quem-esta-aqui/${localId}` as any)} />}
      <Pressable
        onPress={() => (userId ? router.push(`/quem-esta-aqui/${localId}` as any) : pedirLogin())}""")

troca("  botaoTxt: { color: '#FFF', fontSize: 14.5, fontWeight: '800' },",
"""  botaoTxt: { color: '#FFF', fontSize: 14.5, fontWeight: '800' },
  fotos: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  foto: { borderRadius: 10, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: '#2A2140' },
  vibe: { position: 'absolute', bottom: 4, left: 4, backgroundColor: 'rgba(15,11,26,0.75)', borderRadius: 8, paddingHorizontal: 4, paddingVertical: 1 },
  acenei: { position: 'absolute', top: 4, right: 4, backgroundColor: 'rgba(15,11,26,0.75)', borderRadius: 8, paddingHorizontal: 4, paddingVertical: 1 },
  mais: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,11,26,0.65)', alignItems: 'center', justifyContent: 'center' },
  maisTxt: { color: '#FFF', fontSize: 18, fontWeight: '900' },""")

p.write_text(t, encoding='utf-8'); print('alterado:', p.name)
