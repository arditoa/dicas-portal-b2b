// dez/2026 (B11) — espaço "com apoio de <marca>" no cartão do Cheguei bem (tela Segurança).
// Lê banners_app (migração 050) com a tela 'seguranca' e parceria 'patrocinio', no ar e ativo.
// Sem patrocinador (ou se a consulta falhar), não mostra NADA: nem espaço vazio.
// A marca nunca recebe nome nem contato de ninguém: a medição é só "exibição"/"clique" do banner, sem usuário.
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { supabase } from '../lib/supabase';

type Apoio = { id: string; titulo: string; logo_url: string | null; destino: string | null; peso: number | null };

export default function ApoioSeguranca() {
  const [apoio, setApoio] = useState<Apoio | null>(null);

  useFocusEffect(useCallback(() => {
    let vivo = true;
    (async () => {
      try {
        const { data, error } = await supabase.from('banners_app').select('*');
        if (!vivo || error || !data) return;
        const agora = Date.now();
        const lista = (data as any[]).filter((b) =>
          (b.telas || []).includes('seguranca') && b.parceria === 'patrocinio' && b.ativo !== false &&
          (!b.inicio || new Date(b.inicio).getTime() <= agora) && (!b.fim || new Date(b.fim).getTime() >= agora));
        const b = lista.sort((x, y) => (y.peso || 1) - (x.peso || 1))[0];
        setApoio(b ? { id: b.id, titulo: b.titulo, logo_url: b.logo_url, destino: b.destino, peso: b.peso } : null);
        if (b) supabase.from('banners_eventos').insert({ banner_id: b.id, tipo: 'exibicao', tela: 'seguranca' }).then(() => {}, () => {});
      } catch {
        if (vivo) setApoio(null);
      }
    })();
    return () => { vivo = false; };
  }, []));

  if (!apoio) return null;
  const link = apoio.destino && /^https?:\/\//i.test(apoio.destino) ? apoio.destino : null;
  const conteudo = (
    <>
      {!!apoio.logo_url && <Image source={{ uri: apoio.logo_url }} style={s.logo} resizeMode="contain" accessibilityIgnoresInvertColors />}
      <Text style={s.txt} numberOfLines={1}>com apoio de <Text style={s.marca}>{apoio.titulo}</Text></Text>
    </>
  );
  if (!link) return <View style={s.linha} accessible accessibilityLabel={`Com apoio de ${apoio.titulo}`}>{conteudo}</View>;
  return (
    <Pressable
      style={s.linha}
      onPress={() => {
        supabase.from('banners_eventos').insert({ banner_id: apoio.id, tipo: 'clique', tela: 'seguranca' }).then(() => {}, () => {});
        void Linking.openURL(link);
      }}
      accessibilityRole="link"
      accessibilityLabel={`Com apoio de ${apoio.titulo}`}
    >
      {conteudo}
    </Pressable>
  );
}

const s = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, marginTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#1F5A43' },
  logo: { width: 22, height: 22, borderRadius: 4 },
  txt: { color: '#BFE9D6', fontSize: 12 },
  marca: { color: '#FFFFFF', fontWeight: '700' },
});
