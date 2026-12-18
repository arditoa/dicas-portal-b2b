// Tela 8 do Modo parceiro — editor de uma seção da Minha página (?secao=fotos|sobre|horarios|contato|endereco).
// Grava só os campos daquela seção (src/lib/parceiro/pagina.ts). Regras do portal (dashboard/perfil). Só o dono.
import { ACOLHIMENTO } from '../../lib/acolhimento';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BarraSalvar, Campo, CampoHora, Chips, FotoUpload, Interruptor, estiloForm as f, useAvisoSairSemSalvar } from '../../components/parceiro/form';
import { CP, ESP, RAIO, TelaParceiro, TituloSecao } from '../../components/parceiro/TelaParceiro';
import TelaAdm from '../../components/adm/TelaAdm';
import EscolherDoInstagram from '../../components/parceiro/EscolherDoInstagram';
import * as ImagePicker from 'expo-image-picker';
import { enviarVideo, LIMITE_VIDEO_S } from '../../lib/parceiro/videos';
import { ehArquivoDeVideo, temVideoNativo } from '../../lib/videoNativo';
import { CLASSIFICACOES_LGBT } from '../../lib/classificacaoLgbt';
import { recursosDaCategoria, useModoParceiro } from '../../lib/modoParceiro';
import {
  ATENDIMENTO, cidadeOpcional, coordenadasAqui, coordenadasDoEndereco, DIAS_SEMANA, LIMITE_GALERIA, MAX_DESCRICAO, obterPagina, Pagina,
  limiteFixos, premiumAtivo, PUBLICO_OPCOES, salvarSecao, Secao, telefoneCurto,
  ATENDIMENTO_SAUDE, CONVENIO, temAtendimento,
} from '../../lib/parceiro/pagina';

const TITULO: Record<Secao, string> = { fotos: 'Fotos e vídeo', sobre: 'Sobre a casa', horarios: 'Horários', contato: 'Contato', endereco: 'Endereço e mapa' };
const ABRE = '18:00';
const FECHA = '23:00';
const MUSICA = '21:00';

export default function PaginaEditar() {
  return <EditorPagina />;
}

// Modo equipe (/adm/local-editar): mesmo editor, para qualquer casa, sem precisar ser o dono.
function CascaAdm({ titulo, subtitulo, children }: { titulo?: string; subtitulo?: string; children: React.ReactNode }) {
  return <TelaAdm titulo={titulo || ''} subtitulo={subtitulo} voltar>{children}</TelaAdm>;
}

export function EditorPagina({ localIdAdm }: { localIdAdm?: string }) {
  const router = useRouter();
  const { secao: s } = useLocalSearchParams<{ secao?: string }>();
  const secao = (['fotos', 'sobre', 'horarios', 'contato', 'endereco'].includes(s || '') ? s : 'sobre') as Secao;
  const { localAtivo, recarregar } = useModoParceiro();
  const dono = !!localIdAdm || localAtivo?.papel === 'dono';
  const idAlvo = localIdAdm || localAtivo?.local_id;
  const Casca = localIdAdm ? CascaAdm : TelaParceiro;

  const [p, setP] = useState<Pagina | null>(null);
  const [base, setBase] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [igAberto, setIgAberto] = useState(false);
  const [enviandoVideo, setEnviandoVideo] = useState(false);
  const sujo = !!p && JSON.stringify(p) !== base;
  const voltar = useAvisoSairSemSalvar(sujo && !salvando);

  const carregar = useCallback(async () => {
    if (!idAlvo || !dono) return;
    try {
      const pg = await obterPagina(idAlvo);
      setP(pg);
      setBase(JSON.stringify(pg));
    } catch (e: any) {
      Alert.alert('Minha página', e?.message || 'Não deu para abrir.');
      router.back();
    }
  }, [idAlvo, dono, router]);
  useEffect(() => { void carregar(); }, [carregar]);

  const mudar = (x: Partial<Pagina>) => setP((a) => (a ? { ...a, ...x } : a));

  const salvar = async () => {
    if (!p) return;
    setSalvando(true);
    try {
      await salvarSecao(secao, p);
      setBase(JSON.stringify(p));
      if (secao === 'sobre' && !localIdAdm) void recarregar(); // o nome aparece no topo do Modo parceiro
      Alert.alert('Salvo', 'Já aparece na página da casa.', [{ text: 'OK', onPress: () => router.back() }]);
    } catch (e: any) {
      Alert.alert(TITULO[secao], e?.message || 'Não deu para salvar.');
    } finally {
      setSalvando(false);
    }
  };

  if (!idAlvo || !dono) {
    return (
      <TelaParceiro titulo="Minha página">
        <Text style={a.aviso}>Só o dono do local mexe na página da casa.</Text>
      </TelaParceiro>
    );
  }
  if (!p) return <View style={[a.tela, a.centro]}><ActivityIndicator color={CP.rosa} /></View>;

  const r = recursosDaCategoria(p.categoria, p.subcategoria);
  const premium = premiumAtivo(p);
  const limFix = limiteFixos(p);
  const fixos = p.fixados || [];
  const alternarFixo = (u: string) => {
    if (p.fixados === null) return;
    if (fixos.includes(u)) { mudar({ fixados: fixos.filter((f) => f !== u) }); return; }
    if (limFix === 0) { Alert.alert('Fixar no topo', 'Seu plano não fixa posts. Com o Intermediário você fixa 1; com o Premium, 2.'); return; }
    if (fixos.length >= limFix) {
      Alert.alert('Fixar no topo', limFix === 1 ? 'Seu plano fixa 1 post. Para fixar 2, conheça o Premium. Tire o atual do topo para trocar.' : 'Você já fixou 2 posts. Tire um do topo para trocar.');
      return;
    }
    mudar({ fixados: [...fixos, u] });
  };
  const pegarVideo = async (origem: 'camera' | 'galeria') => {
    try {
      const perm = origem === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) { Alert.alert('Vídeo', origem === 'camera' ? 'Libere a câmera nos ajustes do celular para gravar.' : 'Libere as fotos nos ajustes do celular para escolher o vídeo.'); return; }
      const opcoes: ImagePicker.ImagePickerOptions = { mediaTypes: ['videos'], videoMaxDuration: LIMITE_VIDEO_S, quality: 0.7, videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium, videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720 };
      const r = origem === 'camera' ? await ImagePicker.launchCameraAsync(opcoes) : await ImagePicker.launchImageLibraryAsync(opcoes);
      if (r.canceled || !r.assets?.[0]) return;
      const at = r.assets[0];
      setEnviandoVideo(true);
      const url = await enviarVideo(p.id, at.uri, at.mimeType, at.duration);
      const antigo = p.video_url.trim();
      mudar({ video_url: url, fixados: p.fixados === null ? null : fixos.map((f) => (f === antigo ? url : f)) });
      Alert.alert('Vídeo', 'Vídeo enviado! Toque em Salvar para colocar no perfil. Dica: fixe no topo para ser a primeira coisa que o público vê.');
    } catch (e: any) {
      Alert.alert('Vídeo', e?.message || 'Não deu para enviar o vídeo.');
    } finally {
      setEnviandoVideo(false);
    }
  };
  const opcoesFoto = (u: string) => {
    const fixa = fixos.includes(u);
    Alert.alert('Foto da galeria', undefined, [
      ...(p.fixados !== null ? [{ text: fixa ? 'Tirar do topo' : 'Fixar no topo do perfil', onPress: () => alternarFixo(u) }] : []),
      { text: 'Tirar da galeria', style: 'destructive' as const, onPress: () => mudar({ galeria_fotos: p.galeria_fotos.filter((x) => x !== u), fixados: p.fixados === null ? null : fixos.filter((f) => f !== u) }) },
      { text: 'Cancelar', style: 'cancel' as const },
    ]);
  };

  const buscarEndereco = async () => {
    setBuscando(true);
    try {
      const c = await coordenadasDoEndereco(p);
      if (!c) Alert.alert('Mapa', 'Não encontramos esse endereço. Confira o endereço ou use "Estou na casa agora".');
      else mudar({ lat: c.lat, lng: c.lng });
    } catch (e: any) { Alert.alert('Mapa', e?.message); } finally { setBuscando(false); }
  };
  const usarAqui = async () => {
    setBuscando(true);
    try { mudar(await coordenadasAqui()); } catch (e: any) { Alert.alert('Mapa', e?.message || 'Não deu para pegar a localização.'); } finally { setBuscando(false); }
  };

  return (
    <View style={a.tela}>
      <Casca titulo={TITULO[secao]} subtitulo={p.nome}>
        {!localIdAdm && <TouchableOpacity style={a.voltar} onPress={voltar} accessibilityRole="button"><Feather name="chevron-left" size={16} color={CP.dim} /><Text style={a.voltarTxt}>Minha página</Text></TouchableOpacity>}

        {secao === 'fotos' && (
          <>
            <FotoUpload rotulo="Foto de capa" valor={p.foto_capa_url} aoMudar={(u) => mudar({ foto_capa_url: u })} bucket="fotos-locais" pasta={p.id} prefixo="capa" altura={180} ajuda="A primeira foto que o público vê: ambiente, fachada ou o que a casa tem de melhor." />
            <FotoUpload rotulo="Logo (opcional)" valor={p.logo_url} aoMudar={(u) => mudar({ logo_url: u })} bucket="fotos-locais" pasta={p.id} prefixo="logo" aspecto={[1, 1]} altura={120} encaixe="contain" ajuda="Sem logo, o app usa a foto de capa." />
            <TituloSecao texto={`Galeria (${p.galeria_fotos.length} de ${LIMITE_GALERIA})`} />
            {!premium && <Text style={a.premium}>A galeria e o vídeo aparecem no app nos planos Premium e Fundador. Você pode preencher desde já.</Text>}
            {/* 18/12/2026 — "Seu perfil no app": posts fixos no topo (até 2, pelo plano) e fotos puxadas do Instagram */}
            {p.fixados !== null && (
              <View style={a.dica}>
                <Feather name="star" size={16} color={CP.rosa} />
                <Text style={a.dicaTxt}>
                  <Text style={{ fontWeight: '800' }}>Seu perfil no app: </Text>
                  {limFix > 0
                    ? `fixe ${limFix === 1 ? '1 post' : 'até 2 posts'} no topo. Dica: um vídeo se apresentando primeiro e, depois, sua melhor foto ou promoção. Toque numa foto para fixar.`
                    : 'com o plano Intermediário você fixa 1 post no topo do perfil; com o Premium, 2 (ex.: um vídeo se apresentando).'}
                </Text>
              </View>
            )}
            <View style={a.galeria}>
              {p.galeria_fotos.map((u) => {
                const pos = fixos.indexOf(u);
                return (
                  <TouchableOpacity key={u} style={a.foto} onPress={() => opcoesFoto(u)} accessibilityLabel={`Foto da galeria${pos >= 0 ? `, fixada em ${pos + 1}º` : ''}. Toque para opções`}>
                    <Image source={{ uri: u }} style={StyleSheet.absoluteFill} />
                    {pos >= 0 && <View style={a.alfinete}><Feather name="bookmark" size={11} color="#FFFFFF" /><Text style={a.alfineteTxt}>{pos + 1}º</Text></View>}
                  </TouchableOpacity>
                );
              })}
            </View>
            {p.galeria_fotos.length < LIMITE_GALERIA && (
              <>
                <FotoUpload rotulo="Adicionar foto à galeria" valor={null} aoMudar={(u) => u && mudar({ galeria_fotos: [...p.galeria_fotos, u].slice(0, LIMITE_GALERIA) })} bucket="fotos-locais" pasta={p.id} prefixo="galeria" />
                <TouchableOpacity style={a.igBotao} onPress={() => setIgAberto(true)} accessibilityRole="button">
                  <Feather name="instagram" size={16} color={CP.rosa} />
                  <Text style={a.igBotaoTxt}>Trazer do meu Instagram</Text>
                </TouchableOpacity>
              </>
            )}
            {/* 18/12/2026 — vídeo de apresentação: gravar (versão nova do app) ou escolher do celular; ou colar um link */}
            <TituloSecao texto="Vídeo de apresentação" />
            <Text style={a.dicaTxt}>Até {LIMITE_VIDEO_S} segundos, em pé. Conte quem vocês são e o que o público vai encontrar aí.</Text>
            {ehArquivoDeVideo(p.video_url) && (
              <View style={[a.dica, { alignItems: 'center' }]}>
                <Feather name="check-circle" size={16} color={CP.verde} />
                <Text style={[a.dicaTxt, { flex: 1 }]}>Vídeo enviado.</Text>
                <TouchableOpacity onPress={() => mudar({ video_url: '', fixados: p.fixados === null ? null : fixos.filter((f) => f !== p.video_url.trim()) })} accessibilityRole="button"><Text style={[a.dicaTxt, { color: CP.rosa, fontWeight: '700' }]}>Remover</Text></TouchableOpacity>
              </View>
            )}
            <View style={{ flexDirection: 'row', gap: ESP.s }}>
              {temVideoNativo && (
                <TouchableOpacity style={[a.igBotao, { flex: 1 }]} disabled={enviandoVideo} onPress={() => void pegarVideo('camera')} accessibilityRole="button">
                  <Feather name="video" size={16} color={CP.rosa} /><Text style={a.igBotaoTxt}>Gravar vídeo</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={[a.igBotao, { flex: 1 }]} disabled={enviandoVideo} onPress={() => void pegarVideo('galeria')} accessibilityRole="button">
                {enviandoVideo ? <ActivityIndicator color={CP.rosa} /> : <Feather name="film" size={16} color={CP.rosa} />}
                <Text style={a.igBotaoTxt}>{enviandoVideo ? 'Enviando…' : 'Escolher do celular'}</Text>
              </TouchableOpacity>
            </View>
            <Campo rotulo="Vídeo (link)" valor={p.video_url} aoMudar={(v) => mudar({ video_url: v, fixados: p.fixados === null ? null : fixos.filter((f) => f !== p.video_url) })} icone="video" teclado="url" autoCapitalize="none" exemplo="https://instagram.com/reel/…" ajuda="Link do Instagram, Reels ou YouTube. Ideal: um vídeo curto se apresentando." />
            {p.fixados !== null && !!p.video_url.trim() && /^https?:\/\//i.test(p.video_url.trim()) && (
              <TouchableOpacity style={a.igBotao} onPress={() => alternarFixo(p.video_url.trim())} accessibilityRole="button">
                <Feather name="bookmark" size={16} color={fixos.includes(p.video_url.trim()) ? CP.rosa : CP.dim} />
                <Text style={a.igBotaoTxt}>{fixos.includes(p.video_url.trim()) ? `Vídeo fixado no topo (${fixos.indexOf(p.video_url.trim()) + 1}º) · tirar` : 'Fixar o vídeo no topo do perfil'}</Text>
              </TouchableOpacity>
            )}
            <EscolherDoInstagram
              visivel={igAberto}
              localId={p.id}
              aoFechar={() => setIgAberto(false)}
              aoEscolher={(url, _sg, post) => {
                setIgAberto(false);
                const usarFoto = () => mudar({ galeria_fotos: [...p.galeria_fotos.filter((x) => x !== url), url].slice(0, LIMITE_GALERIA) });
                if (post?.tipo === 'VIDEO' && post.link) {
                  Alert.alert('Post de vídeo', 'Como quer usar no seu perfil?', [
                    { text: 'Como vídeo (link)', onPress: () => mudar({ video_url: post.link }) },
                    { text: 'Só a capa, como foto', onPress: usarFoto },
                    { text: 'Cancelar', style: 'cancel' },
                  ]);
                } else usarFoto();
              }}
            />
          </>
        )}

        {secao === 'sobre' && (
          <>
            <Campo rotulo="Nome da casa" valor={p.nome} aoMudar={(v) => mudar({ nome: v })} max={80} erro={!p.nome.trim() ? 'Obrigatório.' : null} ajuda="Pode ser diferente da razão social." />
            <Campo rotulo="Descrição" valor={p.descricao} aoMudar={(v) => mudar({ descricao: v })} linhas max={MAX_DESCRICAO} exemplo="O que a casa tem de especial, o clima, o que servem…" ajuda={p.descricao.trim().length < 20 ? 'Escreva pelo menos 20 letras: é o que convence a pessoa a ir.' : undefined} />
            <Chips
              rotulo="Relação com a comunidade LGBT+"
              opcoes={CLASSIFICACOES_LGBT.map((c) => ({ valor: c.value as string, rotulo: `${c.emoji} ${c.label}` }))}
              valor={p.classificacao_lgbt}
              aoMudar={(v) => mudar({ classificacao_lgbt: p.classificacao_lgbt === v ? null : v })}
              ajuda="Método da Câmara de Comércio LGBT+. Toque de novo para desmarcar."
            />
            <Chips
              multiplo
              rotulo="Público"
              opcoes={PUBLICO_OPCOES.map((o) => ({ valor: o.slug, rotulo: o.label }))}
              valor={p.publico_tags.filter((t) => t !== 'todos')}
              aoMudar={(l) => mudar({ publico_tags: l.length ? l : ['todos'] })}
              ajuda="Nenhum marcado = todo mundo."
            />
            {p.acolhimento && (
              <Chips
                multiplo
                rotulo="Acolhimento e acessibilidade"
                opcoes={ACOLHIMENTO.map((o) => ({ valor: o.slug, rotulo: o.rotulo }))}
                valor={p.acolhimento}
                aoMudar={(l) => mudar({ acolhimento: l })}
                ajuda="Marque só o que a casa oferece de verdade. Aparece na sua página e nos filtros do app."
              />
            )}
          </>
        )}

        {secao === 'horarios' && (
          <>
            {!r.pedeHorario && <Text style={a.premium}>Para a sua categoria, o horário é opcional.</Text>}
            {DIAS_SEMANA.map((d) => {
              const dia = p.horario_funcionamento[d.chave] || { aberto: false };
              const set = (x: Partial<typeof dia>) => mudar({ horario_funcionamento: { ...p.horario_funcionamento, [d.chave]: { ...dia, ...x } } });
              return (
                <View key={d.chave} style={a.dia}>
                  <Interruptor titulo={d.label} explicacao={dia.aberto ? `Abre ${dia.abre || '--'} · fecha ${dia.fecha || '--'}` : 'Fechado'} valor={dia.aberto} aoMudar={(v) => set(v ? { aberto: true, abre: dia.abre || ABRE, fecha: dia.fecha || FECHA } : { aberto: false })} />
                  {dia.aberto && (
                    <>
                      <View style={a.duas}>
                        <View style={{ flex: 1 }}><CampoHora rotulo="Abre" valor={dia.abre || null} aoMudar={(v) => set({ abre: v || undefined })} /></View>
                        <View style={{ flex: 1 }}><CampoHora rotulo="Fecha" valor={dia.fecha || null} aoMudar={(v) => set({ fecha: v || undefined })} /></View>
                      </View>
                      <Interruptor titulo="Tem música ao vivo?" valor={!!dia.musica_ao_vivo} aoMudar={(v) => set({ musica_ao_vivo: v ? dia.musica_ao_vivo || MUSICA : undefined })} />
                      {!!dia.musica_ao_vivo && <CampoHora rotulo="Começa às" valor={dia.musica_ao_vivo} aoMudar={(v) => set({ musica_ao_vivo: v || undefined })} />}
                    </>
                  )}
                </View>
              );
            })}
          </>
        )}

        {secao === 'contato' && (
          <>
            <Campo rotulo="Instagram" valor={p.instagram} aoMudar={(v) => mudar({ instagram: v.replace(/\s/g, '') })} icone="instagram" autoCapitalize="none" exemplo="@suacasa" />
            <Campo rotulo="WhatsApp / telefone" valor={p.contato_telefone} aoMudar={(v) => mudar({ contato_telefone: v })} teclado="phone-pad" exemplo="(11) 90000-0000" erro={telefoneCurto(p.contato_telefone) ? 'Parece incompleto: confere se o DDD está incluído?' : null} />
            <Campo rotulo="E-mail" valor={p.contato_email} aoMudar={(v) => mudar({ contato_email: v.trim() })} teclado="email-address" autoCapitalize="none" />
            <Campo rotulo="Nome do contato" valor={p.contato_nome} aoMudar={(v) => mudar({ contato_nome: v })} ajuda="Só para a equipe Dicas falar com vocês." />
            {p.categoria === 'artistas' && (
              <Campo rotulo="Estilo" valor={p.especialidade} aoMudar={(v) => mudar({ especialidade: v })} exemplo="Ex.: Pop, Drag queen, MPB, DJ house" ajuda="Aparece na lista de Artistas e vira filtro." />
            )}
            {temAtendimento(p.categoria) && (
              <>
                <Chips rotulo="Atendimento" opcoes={p.categoria === 'saude' ? ATENDIMENTO_SAUDE : ATENDIMENTO} valor={p.atendimento_tipo} aoMudar={(v) => mudar({ atendimento_tipo: v })} />
                <Campo rotulo="Especialidade" valor={p.especialidade} aoMudar={(v) => mudar({ especialidade: v })} exemplo={p.categoria === 'saude' ? 'Ex.: Endocrinologista, Psicóloga, Fisioterapia pélvica' : 'Ex.: Advocacia LGBT+, Psicologia'} />
                {p.categoria === 'saude' && (
                  <Chips rotulo="Convênio" opcoes={CONVENIO} valor={p.convenio} aoMudar={(v) => mudar({ convenio: v })} />
                )}
              </>
            )}
            {p.categoria === 'produtos' && (
              <Campo rotulo="Link da loja online (opcional)" valor={p.link_loja_online} aoMudar={(v) => mudar({ link_loja_online: v })} icone="link" teclado="url" autoCapitalize="none" exemplo="https://…" />
            )}
          </>
        )}

        {secao === 'endereco' && (
          <>
            <Campo rotulo="Endereço" valor={p.endereco} aoMudar={(v) => mudar({ endereco: v })} exemplo="Rua, número" />
            <Campo rotulo="Bairro" valor={p.bairro} aoMudar={(v) => mudar({ bairro: v })} />
            <Campo rotulo="Bairro para exibir (opcional)" valor={p.bairro_exibicao} aoMudar={(v) => mudar({ bairro_exibicao: v })} exemplo="Ex.: Augusta" ajuda="Só muda o texto mostrado no app; o mapa usa o endereço." />
            <Campo rotulo={cidadeOpcional(p.categoria) ? 'Cidade (opcional)' : 'Cidade'} valor={p.cidade} aoMudar={(v) => mudar({ cidade: v })} erro={!cidadeOpcional(p.categoria) && !p.cidade.trim() ? 'Obrigatória.' : null} />
            <TituloSecao texto="Ponto no mapa" info={'Sem o ponto no mapa, o botão "Ver no mapa" e a distância não funcionam.'} />
            <Text style={[f.ajuda, { marginBottom: ESP.s }]}>{p.lat != null && p.lng != null ? `Marcado: ${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}` : 'Ainda sem ponto no mapa.'}</Text>
            <View style={a.duas}>
              <TouchableOpacity style={[a.botao, { flex: 1 }]} onPress={() => void buscarEndereco()} disabled={buscando} accessibilityRole="button">
                {buscando ? <ActivityIndicator color={CP.dim} /> : <><Feather name="search" size={14} color={CP.dim} /><Text style={a.botaoTxt}>Pelo endereço</Text></>}
              </TouchableOpacity>
              <TouchableOpacity style={[a.botao, { flex: 1 }]} onPress={() => void usarAqui()} disabled={buscando} accessibilityRole="button">
                <Feather name="navigation" size={14} color={CP.dim} /><Text style={a.botaoTxt}>Estou na casa agora</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
        <View style={{ height: ESP.xl }} />
      </Casca>
      <BarraSalvar rotulo="Salvar" salvando={salvando} aoSalvar={() => void salvar()} desabilitado={!sujo} />
    </View>
  );
}

const a = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CP.bg },
  centro: { alignItems: 'center', justifyContent: 'center' },
  voltar: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: ESP.s, minHeight: 44, alignSelf: 'flex-start' },
  voltarTxt: { color: CP.dim, fontSize: 12, fontWeight: '700' },
  aviso: { color: CP.dim, fontSize: 13, lineHeight: 19, backgroundColor: CP.card, borderRadius: RAIO.m, padding: ESP.m, marginTop: ESP.l },
  premium: { color: '#A86A00', fontSize: 12, lineHeight: 17, backgroundColor: '#A86A0014', borderRadius: RAIO.s, padding: ESP.m, marginTop: ESP.s },
  galeria: { flexDirection: 'row', flexWrap: 'wrap', gap: ESP.s, marginTop: ESP.s },
  foto: { width: 96, height: 96, borderRadius: RAIO.s, overflow: 'hidden', backgroundColor: CP.card },
  alfinete: { position: 'absolute', top: 4, left: 4, flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: '#E1306C', borderRadius: 8, paddingHorizontal: 5, paddingVertical: 2 },
  alfineteTxt: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  dica: { flexDirection: 'row', gap: ESP.s, alignItems: 'flex-start', backgroundColor: CP.card, borderRadius: RAIO.s, padding: ESP.m, marginTop: ESP.s },
  dicaTxt: { flex: 1, color: CP.texto, fontSize: 13, lineHeight: 18 },
  igBotao: { flexDirection: 'row', alignItems: 'center', gap: ESP.s, minHeight: 44, paddingHorizontal: ESP.m, borderRadius: RAIO.s, borderWidth: 1, borderColor: CP.borda, marginTop: ESP.s },
  igBotaoTxt: { color: CP.texto, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  dia: { marginTop: ESP.s, paddingBottom: ESP.s, borderBottomColor: CP.borda, borderBottomWidth: StyleSheet.hairlineWidth },
  duas: { flexDirection: 'row', gap: ESP.s },
  botao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 46, borderRadius: RAIO.s, borderWidth: 1, borderColor: CP.borda },
  botaoTxt: { color: CP.dim, fontSize: 12, fontWeight: '800' },
});
