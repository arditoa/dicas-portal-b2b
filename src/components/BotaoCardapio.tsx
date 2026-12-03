// 23/11 — botão "Cardápio" na página da casa. Aparece quando a casa tem link, PDF ou itens com foto (migração 163).
// Só link ou só PDF: abre direto. Com itens com foto: abre a tela do cardápio (que também mostra o link e o PDF).
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { GrupoLista } from './publico/GrupoLista';
import { LinhaLista } from './publico/LinhaLista';

// dez/2026: `comoLinha` = linha da lista do público (página da casa redesenhada), mesma ação.
// 03/12/2026: `soLinha` = só a linha, para entrar no MESMO grupo de Endereço e Instagram na página da casa.
export default function BotaoCardapio({ localId, comoLinha, soLinha }: { localId: string; comoLinha?: boolean; soLinha?: boolean }) {
  const router = useRouter();
  const [c, setC] = useState<{ url: string | null; pdf: string | null; itens: number } | null>(null);
  useEffect(() => {
    let vivo = true;
    (async () => {
      const [l, it] = await Promise.all([
        (supabase.from('locais') as any).select('cardapio_url, cardapio_pdf_url').eq('id', localId).maybeSingle(),
        (supabase.from('produtos_catalogo') as any).select('id', { count: 'exact', head: true }).eq('local_id', localId).eq('ativo', true).not('secao', 'is', null),
      ]);
      if (!vivo) return;
      const f = await (supabase.from('locais') as any).select('cardapio_fotos').eq('id', localId).maybeSingle(); // migração 173
      const fotos = f.error ? 0 : (f.data?.cardapio_fotos || []).length;
      if (!vivo) return;
      // fotos do cardápio abrem a tela do cardápio (como os itens)
      setC({ url: l.error ? null : l.data?.cardapio_url || null, pdf: l.error ? null : l.data?.cardapio_pdf_url || null, itens: (it.error ? 0 : it.count || 0) + fotos });
    })().catch(() => {});
    return () => { vivo = false; };
  }, [localId]);
  if (!c || (!c.url && !c.pdf && !c.itens)) return null;
  const abrir = () => {
    if (c.itens > 0) return router.push(`/cardapio/${localId}` as any);
    void Linking.openURL((c.pdf || c.url)!);
  };
  if (soLinha) return <LinhaLista icone="book-open" corFundo="#FB923C" titulo="Ver cardápio" onPress={abrir} ultimo={false} />;
  if (comoLinha) {
    return (
      <View style={{ marginTop: 10 }}>
        <GrupoLista>
          <LinhaLista icone="book-open" corFundo="#FB923C" titulo="Ver cardápio" onPress={abrir} />
        </GrupoLista>
      </View>
    );
  }
  return (
    <TouchableOpacity style={s.botao} onPress={abrir} activeOpacity={0.85} accessibilityRole="button">
      <Feather name="book-open" size={17} color="#FB923C" style={{ marginRight: 8 }} />
      <Text style={s.txt}>Ver cardápio</Text>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  botao: { flexDirection: 'row', height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginTop: 10, backgroundColor: '#FB923C14', borderWidth: 1, borderColor: '#FB923C55' },
  txt: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
