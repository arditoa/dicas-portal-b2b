// 03/12/2026 — Conta › Minhas denúncias: o que a pessoa denunciou (local, festa, avaliação) e se a equipe já
// resolveu. Só mostra o status — não expõe nada de quem foi denunciado. Embaixo, atalho para as ocorrências.
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { GrupoLista } from '../components/publico/GrupoLista';
import { LinhaLista } from '../components/publico/LinhaLista';
import { COR } from '../components/publico/tema';
import { TelaPublica } from '../components/publico/TelaPublica';
import { TituloSecao } from '../components/publico/TituloSecao';
import { useAuth } from '../lib/authContext';
import { supabase } from '../lib/supabase';

type Denuncia = { id: string; alvo_tipo: string; alvo_id: string; motivo: string | null; status: string; created_at: string };

const data = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
const TIPO: Record<string, { txt: string; icone: any; cor: string }> = {
  local: { txt: 'Local', icone: 'map-pin', cor: '#3B82F6' },
  evento: { txt: 'Festa', icone: 'music', cor: '#FFB74D' },
  avaliacao: { txt: 'Avaliação', icone: 'message-square', cor: '#A855F7' },
};

export default function MinhasDenuncias() {
  const router = useRouter();
  const { user } = useAuth();
  const [lista, setLista] = useState<Denuncia[] | null>(null);
  const [nomes, setNomes] = useState<Record<string, string>>({});

  useFocusEffect(useCallback(() => {
    if (!user?.id) { setLista([]); return; }
    void (async () => {
      const { data: d } = await supabase.from('denuncias').select('id, alvo_tipo, alvo_id, motivo, status, created_at')
        .eq('reporter_id', user.id).order('created_at', { ascending: false }).limit(100);
      const l = ((d as any[]) || []) as Denuncia[];
      setLista(l);
      // nome do local ou da festa, para a pessoa reconhecer o que denunciou
      const locais = l.filter((x) => x.alvo_tipo === 'local').map((x) => x.alvo_id);
      const eventos = l.filter((x) => x.alvo_tipo === 'evento').map((x) => x.alvo_id);
      const n: Record<string, string> = {};
      if (locais.length) { const { data: r } = await supabase.from('locais').select('id, nome').in('id', locais); (r || []).forEach((x: any) => { n[x.id] = x.nome; }); }
      if (eventos.length) { const { data: r } = await supabase.from('eventos').select('id, titulo').in('id', eventos); (r || []).forEach((x: any) => { n[x.id] = x.titulo; }); }
      setNomes(n);
    })();
  }, [user?.id]));

  return (
    <TelaPublica titulo="Minhas denúncias" subtitulo="Só você e a equipe Dicas veem. Aqui você acompanha o andamento.">
      <View style={{ marginTop: 10 }}>
        {lista === null ? <ActivityIndicator color={COR.rosa} style={{ marginTop: 24 }} /> : lista.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 28, gap: 8 }}>
            <Feather name="flag" size={28} color={COR.fraco} />
            <Text style={{ color: COR.detalhe, fontSize: 14, textAlign: 'center' }}>Nenhuma denúncia feita.{'\n'}Para denunciar, toque na bandeira 🏳 na página do local ou da festa.</Text>
          </View>
        ) : (
          <GrupoLista>
            {lista.map((d) => {
              const t = TIPO[d.alvo_tipo] || { txt: 'Conteúdo', icone: 'flag', cor: '#8E8E93' };
              const resolvida = d.status !== 'aberta';
              return (
                <LinhaLista
                  key={d.id}
                  icone={t.icone}
                  corFundo={t.cor}
                  titulo={nomes[d.alvo_id] || t.txt}
                  detalhe={`${t.txt} · ${d.motivo || 'Sem motivo'} · ${data(d.created_at)}`}
                  acao={resolvida ? 'Resolvida' : 'Em análise'}
                  acaoApagada={resolvida}
                />
              );
            })}
          </GrupoLista>
        )}

        <TituloSecao texto="Ocorrências" />
        <GrupoLista>
          <LinhaLista icone="file-text" corFundo="#E5484D" titulo="Minhas ocorrências" detalhe="Relatos com protocolo e conversa com a equipe" onPress={() => router.push('/ocorrencia' as any)} />
        </GrupoLista>
      </View>
    </TelaPublica>
  );
}
