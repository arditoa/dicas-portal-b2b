// 03/12/2026 — Conta › Minhas avaliações: as casas que a pessoa avaliou (nota, data e comentário).
// Tocar abre a casa, onde dá para editar ou apagar a avaliação.
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { GrupoLista } from '../components/publico/GrupoLista';
import { LinhaLista } from '../components/publico/LinhaLista';
import { COR } from '../components/publico/tema';
import { TelaPublica } from '../components/publico/TelaPublica';
import { useAuth } from '../lib/authContext';
import { supabase } from '../lib/supabase';

type Minha = { id: string; nota: number; comentario: string | null; created_at: string; local_id: string; locais: { nome: string } | null };

const data = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });

export default function MinhasAvaliacoes() {
  const router = useRouter();
  const { user } = useAuth();
  const [lista, setLista] = useState<Minha[] | null>(null);

  useFocusEffect(useCallback(() => {
    if (!user?.id) { setLista([]); return; }
    void (async () => {
      const { data: d } = await supabase.from('avaliacoes').select('id, nota, comentario, created_at, local_id, locais(nome)')
        .eq('user_id', user.id).order('created_at', { ascending: false }).limit(100);
      setLista(((d as any[]) || []) as Minha[]);
    })();
  }, [user?.id]));

  return (
    <TelaPublica titulo="Minhas avaliações" subtitulo="Toque numa casa para editar ou apagar a sua avaliação.">
      <View style={{ marginTop: 10 }}>
        {lista === null ? <ActivityIndicator color={COR.rosa} style={{ marginTop: 24 }} /> : lista.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 32, gap: 8 }}>
            <Ionicons name="star-outline" size={30} color={COR.fraco} />
            <Text style={{ color: COR.detalhe, fontSize: 14, textAlign: 'center' }}>Você ainda não avaliou nenhuma casa.{'\n'}Na página de cada lugar, toque em "Avaliar".</Text>
          </View>
        ) : (
          <GrupoLista>
            {lista.map((a) => (
              <LinhaLista
                key={a.id}
                icone="star"
                corFundo="#F5C451"
                corIcone="#1A1300"
                titulo={a.locais?.nome || 'Casa'}
                detalhe={`${'★'.repeat(a.nota)}${'☆'.repeat(5 - a.nota)} · ${data(a.created_at)}${a.comentario ? ` · ${a.comentario}` : ''}`}
                onPress={() => router.push(`/business/${a.local_id}` as any)}
              />
            ))}
          </GrupoLista>
        )}
      </View>
    </TelaPublica>
  );
}
