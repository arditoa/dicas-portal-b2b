#!/usr/bin/env python3
"""26/12/2026 — Compre seu ingresso: encaixa a fileira na Home, o atalho em Meus ingressos e os links curtos do site.
Pode rodar de novo: o que já estiver aplicado fica como está."""
import pathlib, sys

raiz = pathlib.Path(__file__).resolve().parent.parent
erros = []

def trocar(arq, velho, novo, marca):
    p = raiz / arq
    t = p.read_text(encoding='utf-8')
    if marca in t:
        print(f'ok (já estava): {arq}'); return
    if velho not in t:
        erros.append(f'não achei o trecho em {arq}'); return
    p.write_text(t.replace(velho, novo, 1), encoding='utf-8'); print(f'alterado: {arq}')

home = 'src/app/(tabs)/index.tsx'
trocar(home,
  "import FileiraEventos from '../../components/publico/FileiraEventos';",
  "import FileiraEventos from '../../components/publico/FileiraEventos';\nimport FileiraIngressos from '../../components/publico/FileiraIngressos';",
  "import FileiraIngressos")
trocar(home,
  "onVerTudo={() => router.push({ pathname: '/(tabs)/events', params: { quando: 'semana', t: String(Date.now()) } } as any)} />",
  "onVerTudo={() => router.push({ pathname: '/(tabs)/events', params: { quando: 'semana', t: String(Date.now()) } } as any)} />\n"
  "        {/* 26/12/2026 — Compre seu ingresso: festas com venda aberta pelo Dicas (só aparece com 1 ou mais). */}\n"
  "        <FileiraIngressos cidade={local.cidade} onAbrir={(id) => router.push(`/evento/${id}` as any)} onVerTudo={() => router.push('/compre-seu-ingresso' as any)} />",
  "<FileiraIngressos")

trocar('src/app/ingressos.tsx',
  "<Pressable onPress={() => router.push('/(tabs)/events' as any)} style={{ minHeight: 44, justifyContent: 'center' }} accessibilityRole=\"button\"><Text style={s.link}>Ver festas</Text></Pressable>",
  "<Pressable onPress={() => router.push('/compre-seu-ingresso' as any)} style={{ minHeight: 44, justifyContent: 'center' }} accessibilityRole=\"button\"><Text style={s.link}>Compre seu ingresso</Text></Pressable>",
  "'/compre-seu-ingresso'")

cfg = next((raiz / 'landing-dicaslgbt').glob('next.config.*'))
trocar(str(cfg.relative_to(raiz)),
  "      { source: '/e/:id', destination: `${portal}/e/:id`, permanent: false },",
  "      { source: '/e/:id', destination: `${portal}/e/:id`, permanent: false },\n"
  "      // 26/12/2026 — Compre seu ingresso: variações do endereço e o Meus ingressos da versão web.\n"
  "      { source: '/compre-seu-ingresso', destination: '/compreseuingresso', permanent: false },\n"
  "      { source: '/ingressos', destination: '/compreseuingresso', permanent: false },\n"
  "      { source: '/meus-ingressos', destination: `${portal}/meus-ingressos`, permanent: false },",
  "'/compre-seu-ingresso'")

if erros:
    print('\n'.join('ERRO: ' + e for e in erros)); sys.exit(1)
print('pronto')
