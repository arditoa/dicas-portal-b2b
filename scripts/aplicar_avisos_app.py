# 26/12/2026 — "Quem está aqui": mensagem nova na tela (faixa no topo + "Nova mensagem" no botão) e conversa marcada como lida.
# Rodado pelo publicar-avisos-quem-esta-aqui-2612.sh. Seguro rodar mais de uma vez (pula o que já foi aplicado).
import sys
def sub(p, pares):
    t = open(p, encoding='utf-8').read()
    for a, b in pares:
        if b in t: continue
        assert t.count(a) == 1, (p, t.count(a), a[:80]); t = t.replace(a, b)
    open(p, 'w', encoding='utf-8').write(t)

L = 'src/lib/quemEstaAqui.ts'
t = open(L, encoding='utf-8').read()
if 'minhas_novidades' not in t:
    t += '''
/** Conversas com mensagem que eu ainda não li (migração 199): { conexao_id: quantas }. */
export async function novidades(): Promise<Record<string, number>> {
  const { data, error } = await supabase.rpc('minhas_novidades');
  if (error || !data) return {};
  return Object.fromEntries((data as { conexao_id: string; novas: number }[]).map((x) => [x.conexao_id, x.novas]));
}
export async function marcarLida(conexaoId: string) {
  await supabase.rpc('marcar_conversa_lida', { p_conexao: conexaoId });
}
'''
    open(L, 'w', encoding='utf-8').write(t)

T = 'src/app/quem-esta-aqui/[local].tsx'
sub(T, [
  ("acenar, bloquear, chegouAgora, denunciar, FotoModo, ligar, listar, minhaFoto, MOTIVOS,", "acenar, bloquear, chegouAgora, denunciar, FotoModo, ligar, listar, minhaFoto, MOTIVOS, novidades,"),
  ("  const [conexao, setConexao] = useState<{ conexaoId: string; outro: Pessoa } | null>(null);\n",
   "  const [conexao, setConexao] = useState<{ conexaoId: string; outro: Pessoa } | null>(null);\n  const [novas, setNovas] = useState<Record<string, number>>({}); // 26/12: mensagens não lidas por conversa\n"),
  ("      try { setPessoas(await listar(localId)); } catch { setPessoas([]); }\n",
   "      try { setPessoas(await listar(localId)); } catch { setPessoas([]); }\n      void novidades().then(setNovas);\n"),
  ("        <Text style={s.secao}>{pessoas === null ? 'Carregando…'",
   """        {(() => {
          // 26/12/2026 — mensagem nova: faixa rosa no topo; toque abre a conversa.
          const ids = Object.keys(novas).filter((k) => novas[k] > 0);
          if (!ids.length) return null;
          const total = ids.reduce((n, k) => n + novas[k], 0);
          return (
            <Pressable onPress={() => router.push(`/quem-esta-aqui/conversa/${ids[0]}` as any)} style={s.novaMsg} accessibilityRole="button" accessibilityLabel="Abrir mensagem nova">
              <Text style={{ fontSize: 18 }}>💬</Text>
              <Text style={s.novaMsgTxt}>{total === 1 ? 'Chegou 1 mensagem nova' : `Chegaram ${total} mensagens novas`}</Text>
              <Feather name="chevron-right" size={18} color="#FFF" />
            </Pressable>
          );
        })()}
        <Text style={s.secao}>{pessoas === null ? 'Carregando…'"""),
  ('<Feather name="message-circle" size={15} color="#FFF" /><Text style={s.acenarTxt}>Conversar</Text>',
   '<Feather name="message-circle" size={15} color="#FFF" /><Text style={s.acenarTxt}>{novas[p.conexao_id] ? `Nova mensagem (${novas[p.conexao_id]})` : \'Conversar\'}</Text>'),
  ("  tela: { flex: 1, backgroundColor: C.fundo },\n  teste:",
   "  tela: { flex: 1, backgroundColor: C.fundo },\n  novaMsg: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, minHeight: 48, paddingHorizontal: 14, borderRadius: 14, backgroundColor: C.rosa },\n  novaMsgTxt: { flex: 1, color: '#FFF', fontSize: 15, fontWeight: '800' },\n  teste:"),
])
# Atualiza a lista mais rápido (8 s) para a mensagem nova aparecer logo.
t = open(T, encoding='utf-8').read()
t = t.replace("const t = setInterval(() => void carregarRef.current(), 20000);", "const t = setInterval(() => void carregarRef.current(), 8000);")
open(T, 'w', encoding='utf-8').write(t)

C = 'src/app/quem-esta-aqui/conversa/[id].tsx'
sub(C, [
  ("import { bloquear, conversa, Conversa, denunciar, enviar, mensagens, Mensagem, MOTIVOS, salvarContato }",
   "import { bloquear, conversa, Conversa, denunciar, enviar, marcarLida, mensagens, Mensagem, MOTIVOS, salvarContato }"),
  ("    if (c) { try { setMsgs(await mensagens(id)); } catch {} }\n",
   "    if (c) { try { setMsgs(await mensagens(id)); } catch {} void marcarLida(id); }\n"),
])
print('OK: avisos de mensagem aplicados')
