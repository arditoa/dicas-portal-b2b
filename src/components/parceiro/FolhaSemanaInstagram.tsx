// 12/12/2026 — "Subir a semana": o bar posta a programação da semana no Instagram (ex.: toda quarta, até domingo).
// A legenda já vem lida em um bloco por dia; a casa confere, desmarca o que não vale e sobe tudo com 1 toque:
//   • cartaz da semana (capa do post) → página do bar e "Essa semana" em Eventos;
//   • um item de agenda por dia, com a data certa → "Nos bares hoje/amanhã" em Eventos e "Hoje" na Home (Fundador/Premium sempre).
// 17/12/2026: se o post é um carrossel com um flyer por dia, cada dia já vem com a foto dele; tocar na foto troca.
// Nada é publicado sem este toque. O app só lê o Instagram; nunca publica nele.
import { Feather } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { DiaSemanaIg, fotoDeCadaDia, fotosDoPost, importarDoInstagram, marcarPostIg, PostIg, subirSemana } from '../../lib/parceiro/instagram';
import { supabase } from '../../lib/supabase';
import { PUBLICOS_AGENDA } from '../../lib/parceiro/agenda';
import FlyerGrande from './FlyerGrande';
import { Chips } from './form';
import { CP, ESP } from './TelaParceiro';

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const rotuloDia = (data: string) => {
  const [a, m, d] = data.split('-').map(Number);
  return `${DIAS[new Date(a, m - 1, d).getDay()]} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
};

export default function FolhaSemanaInstagram({ post, localId, aoFechar, aoSubiu }: {
  post: PostIg | null; localId: string; aoFechar: () => void; aoSubiu: (postId: string) => void;
}) {
  const [dias, setDias] = useState<(DiaSemanaIg & { marcado: boolean; nome: string; foto: string | null })[]>([]);
  const [trocando, setTrocando] = useState<string | null>(null); // dia com a fita de fotos aberta
  const [comCartaz, setComCartaz] = useState(true);
  const [publico, setPublico] = useState(''); // 17/12/2026: público da semana (opcional)
  const [existentes, setExistentes] = useState<Set<string>>(new Set());
  const [subindo, setSubindo] = useState(false);

  useEffect(() => {
    if (!post?.semana) return;
    const fotoDoDia = fotoDeCadaDia(post.semana.dias.length, post.fotos || []);
    setDias(post.semana.dias.map((d, i) => ({ ...d, marcado: !d.passado, nome: d.titulo, foto: fotoDoDia[i] })));
    setTrocando(null);
    setComCartaz(true);
    setPublico('');
    // Dias que já têm agenda: serão atualizados, não duplicados.
    const datas = post.semana.dias.map((d) => d.data);
    void supabase.from('agenda_semanal').select('data').eq('local_id', localId).eq('tipo', 'dia').in('data', datas)
      .then(({ data }) => setExistentes(new Set(((data || []) as { data: string }[]).map((x) => x.data))), () => setExistentes(new Set()));
  }, [post, localId]);

  if (!post?.semana) return null;
  const fotos = post.fotos || [];
  const imagemDo = (id: string | null) => fotos.find((x) => x.id === id)?.imagem || post.imagem;
  const marcados = dias.filter((d) => d.marcado && d.nome.trim());
  const mudar = (i: number, p: Partial<(typeof dias)[number]>) => setDias((l) => l.map((d, k) => (k === i ? { ...d, ...p } : d)));

  const subir = async () => {
    if (!marcados.length) return Alert.alert('Nenhum dia marcado', 'Marque pelo menos um dia para subir.');
    setSubindo(true);
    try {
      const escolhidas = Array.from(new Set(marcados.map((d) => d.foto).filter((x): x is string => !!x)));
      const imp = await importarDoInstagram(localId, post.id, escolhidas);
      const semFoto = marcados.filter((d) => d.foto && !imp.fotos?.[d.foto]).length;
      const r = await subirSemana(localId, {
        segunda: post.semana!.segunda, foto_url: imp.url, link: post.link, comCartaz, publico: publico || null,
        dias: marcados.map((d) => ({ data: d.data, titulo: d.nome.trim(), hora: d.hora, entrada: d.entrada, texto: d.texto, foto_url: d.foto ? imp.fotos?.[d.foto] : null })),
      });
      void marcarPostIg(localId, post.id, 'subido', 'semana', null).catch(() => {});
      aoSubiu(post.id);
      aoFechar();
      Alert.alert('Semana no ar', `${r.dias} ${r.dias === 1 ? 'dia subiu' : 'dias subiram'} na Agenda do bar${r.cartaz ? ' e o cartaz da semana ficou na página da casa' : ''}. Cada dia aparece em Eventos › Nos bares e, no dia, em Hoje na Home.${semFoto ? `\n\n${semFoto === 1 ? 'Um dia ficou' : `${semFoto} dias ficaram`} com a capa do post, porque a foto não baixou. Suba de novo para trocar.` : ''}`);
    } catch (e: any) { Alert.alert('Instagram', e?.message || 'Não deu agora. Tente de novo.'); }
    finally { setSubindo(false); }
  };

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={aoFechar}>
      <View style={f.tela}>
        <View style={f.topo}>
          <Text style={f.tit}>Subir a semana</Text>
          <TouchableOpacity onPress={aoFechar} accessibilityLabel="Fechar"><Feather name="x" size={22} color={CP.texto} /></TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={{ padding: ESP.m, gap: ESP.m }} keyboardShouldPersistTaps="handled">
          <FlyerGrande key={post.id} fotos={fotosDoPost(post)} corTexto={CP.texto} />
          <Text style={f.dica}>Conferimos a legenda do seu post. Desmarque o que não vale, corrija o nome e suba tudo de uma vez.{fotos.length > 1 ? ' Toque na foto para trocar o flyer do dia.' : ''} Cada dia aparece no app só na data dele.</Text>
          {dias.map((d, i) => (
            <View key={d.data} style={[f.dia, !d.marcado && { opacity: 0.55 }]}>
              <View style={f.diaTopo}>
                <Text style={f.diaRotulo}>{rotuloDia(d.data)}{d.passado ? ' · já passou' : ''}</Text>
                <Switch value={d.marcado} onValueChange={(v) => mudar(i, { marcado: v })} trackColor={{ true: '#C13584' }} accessibilityLabel={`Subir ${rotuloDia(d.data)}`} />
              </View>
              <View style={f.linha}>
                {fotos.length > 1 && (
                  <TouchableOpacity onPress={() => setTrocando(trocando === d.data ? null : d.data)} disabled={!d.marcado} accessibilityRole="button" accessibilityLabel={`Trocar o flyer de ${rotuloDia(d.data)}`}>
                    <Image source={{ uri: imagemDo(d.foto) }} style={f.mini} resizeMode="cover" />
                  </TouchableOpacity>
                )}
                <View style={{ flex: 1, gap: 8 }}>
              <TextInput style={f.campo} value={d.nome} onChangeText={(v) => mudar(i, { nome: v })} maxLength={90} placeholder="Nome do dia" placeholderTextColor={CP.dim} editable={d.marcado} />
              <Text style={f.detalhe}>
                {[d.hora ? `a partir das ${d.hora.replace(':00', 'h').replace(':', 'h')}` : null, d.entradaTxt ? `Entrada: ${d.entradaTxt}` : null, existentes.has(d.data) ? 'já tem agenda: será atualizada' : null].filter(Boolean).join(' · ') || 'Sem horário nem entrada na legenda'}
              </Text>
                </View>
              </View>
              {trocando === d.data && d.marcado && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {fotos.map((x, k) => (
                    <TouchableOpacity key={x.id} onPress={() => { mudar(i, { foto: x.id }); setTrocando(null); }} accessibilityRole="button" accessibilityLabel={`Usar a foto ${k + 1}`} accessibilityState={{ selected: d.foto === x.id }}>
                      <Image source={{ uri: x.imagem }} style={[f.mini, d.foto === x.id && f.miniOn]} resizeMode="cover" />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
            </View>
          ))}
          <Chips rotulo="Público predominante (opcional)" opcoes={PUBLICOS_AGENDA} valor={publico} aoMudar={(v) => setPublico(v === publico ? '' : v)}
            ajuda={publico ? 'Vale para todos os dias desta semana. Dá para mudar um dia só em Agenda da semana.' : 'Sem escolher, vale o público do cadastro do bar.'} />
          <View style={f.cartaz}>
            <View style={{ flex: 1 }}>
              <Text style={f.diaRotulo}>Cartaz da semana</Text>
              <Text style={f.detalhe}>A capa do post fica na página da casa e em "Essa semana", nos dias que você não preencher.</Text>
            </View>
            <Switch value={comCartaz} onValueChange={setComCartaz} trackColor={{ true: '#C13584' }} />
          </View>
          <TouchableOpacity style={[f.botao, (subindo || !marcados.length) && { opacity: 0.5 }]} disabled={subindo || !marcados.length} onPress={() => void subir()} accessibilityRole="button" accessibilityLabel="Subir a semana">
            {subindo ? <ActivityIndicator color="#FFF" /> : <Text style={f.botaoTxt}>Subir {marcados.length} {marcados.length === 1 ? 'dia' : 'dias'}</Text>}
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );
}

const f = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CP.bg },
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 18 },
  tit: { color: CP.texto, fontSize: 18, fontWeight: '900' },
  dica: { color: CP.dim, fontSize: 12.5, lineHeight: 17 },
  dia: { borderWidth: 1, borderColor: CP.borda, borderRadius: 14, padding: 12, gap: 8 },
  linha: { flexDirection: 'row', gap: 12 },
  mini: { width: 96, height: 120, borderRadius: 10, backgroundColor: '#1D1C29' },
  miniOn: { borderWidth: 2, borderColor: '#C13584' },
  diaTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  diaRotulo: { color: CP.texto, fontSize: 14.5, fontWeight: '800' },
  campo: { color: CP.texto, borderWidth: 1, borderColor: CP.borda, borderRadius: 10, paddingHorizontal: 12, minHeight: 44, fontSize: 15 },
  detalhe: { color: CP.dim, fontSize: 12.5, lineHeight: 17 },
  cartaz: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: CP.borda, borderRadius: 14, padding: 12 },
  botao: { backgroundColor: '#C13584', borderRadius: 999, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  botaoTxt: { color: '#FFF', fontSize: 15, fontWeight: '800' },
});
