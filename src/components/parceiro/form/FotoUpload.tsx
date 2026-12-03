// Foto do Modo parceiro: escolhe da galeria ou tira com a câmera, recorta (proporção opcional),
// comprime (qualidade 0.7), sobe no bucket e devolve a URL pública em `aoMudar`.
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { ActivityIndicator, Alert, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Bucket, enviarFoto } from '../../../lib/parceiro/fotos';
import { CP, ESP, RAIO } from '../TelaParceiro';
import { CORES_FORM, f } from './estilo';
import CortarImagem from './CortarImagem';

export function FotoUpload({ rotulo, valor, aoMudar, bucket, pasta, prefixo = 'foto', aspecto, ajuda, altura = 160, encaixe = 'cover', enviarDepois, semRecorte, recorteApp }: {
  rotulo: string;
  valor: string | null;
  aoMudar: (url: string | null) => void;
  bucket: Bucket;
  pasta: string; // id do local (a regra do Storage libera "<local_id>/...")
  prefixo?: string;
  aspecto?: [number, number]; // ex.: [4, 5] para cartaz; sem aspecto = recorte livre
  ajuda?: string;
  altura?: number;
  encaixe?: 'cover' | 'contain';
  // true = não sobe agora: devolve o endereço da foto no aparelho (file://...) e quem usa sobe depois
  // com enviarFoto (ex.: festa nova, que só pode receber arquivo depois de existir no banco).
  enviarDepois?: boolean;
  // 02/12/2026 — true = sobe a imagem INTEIRA, sem a tela de recorte. No iPhone o recorte do sistema é sempre
  // quadrado (ignora `aspecto`) e cortava o cartaz vindo do Instagram. O app mostra a arte inteira (contain).
  semRecorte?: boolean;
  // 02/12/2026 — recorte PRÓPRIO do app na proporção pedida (ex.: [4, 5] = post do Instagram), com opção
  // "Usar inteira". Substitui o recorte do iPhone, que é sempre quadrado.
  recorteApp?: [number, number] | 'livre';
}) {
  const [enviando, setEnviando] = useState(false);
  const [paraCortar, setParaCortar] = useState<{ uri: string; w: number; h: number; mime?: string | null } | null>(null);

  // Sobe (ou devolve, em enviarDepois) a imagem já escolhida/recortada.
  const finalizar = async (uriFinal: string, mime?: string | null) => {
    if (enviarDepois) return aoMudar(uriFinal);
    setEnviando(true);
    try {
      const url = await enviarFoto(bucket, pasta, prefixo, uriFinal, mime);
      aoMudar(url);
    } catch (e: any) {
      Alert.alert('Foto', e?.message || 'Não foi possível enviar a foto.');
    } finally {
      setEnviando(false);
    }
  };

  const pegar = async (origem: 'galeria' | 'camera') => {
    try {
      const perm = origem === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        return Alert.alert('Permissão', origem === 'camera' ? 'Libere a câmera nos Ajustes do celular para tirar a foto.' : 'Libere o acesso às fotos nos Ajustes do celular.');
      }
      const opcoes: ImagePicker.ImagePickerOptions = semRecorte || recorteApp
        ? { mediaTypes: ['images'], allowsEditing: false, quality: 0.8 }
        : { mediaTypes: ['images'], allowsEditing: true, aspect: aspecto, quality: 0.7 };
      const r = origem === 'camera' ? await ImagePicker.launchCameraAsync(opcoes) : await ImagePicker.launchImageLibraryAsync(opcoes);
      if (r.canceled || !r.assets?.[0]) return;
      const at = r.assets[0];
      if (recorteApp && at.width && at.height) {
        setParaCortar({ uri: at.uri, w: at.width, h: at.height, mime: at.mimeType });
        return;
      }
      if (enviarDepois) return aoMudar(r.assets[0].uri);
      setEnviando(true);
      const url = await enviarFoto(bucket, pasta, prefixo, r.assets[0].uri, r.assets[0].mimeType);
      aoMudar(url);
    } catch (e: any) {
      Alert.alert('Foto', e?.message || 'Não foi possível enviar a foto.');
    } finally {
      setEnviando(false);
    }
  };

  const escolher = () =>
    Alert.alert(rotulo, undefined, [
      { text: 'Escolher da galeria', onPress: () => void pegar('galeria') },
      { text: 'Tirar foto', onPress: () => void pegar('camera') },
      ...(valor ? [{ text: 'Remover foto', style: 'destructive' as const, onPress: () => aoMudar(null) }] : []),
      { text: 'Cancelar', style: 'cancel' as const },
    ]);

  return (
    <View style={f.bloco}>
      {!!paraCortar && recorteApp && (
        <CortarImagem
          uri={paraCortar.uri}
          largura={paraCortar.w}
          altura={paraCortar.h}
          aspecto={recorteApp}
          aoCancelar={() => setParaCortar(null)}
          aoUsarInteira={() => { const p = paraCortar; setParaCortar(null); void finalizar(p.uri, p.mime); }}
          aoCortar={(u) => { setParaCortar(null); void finalizar(u, 'image/jpeg'); }}
        />
      )}
      <Text style={f.rotulo}>{rotulo}</Text>
      <TouchableOpacity style={[u.caixa, { height: valor ? altura : 72 }]} onPress={escolher} disabled={enviando} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={valor ? `${rotulo}. Toque para trocar` : `${rotulo}. Toque para enviar`}>
        {valor ? (
          <>
            <Image source={{ uri: valor }} style={StyleSheet.absoluteFill} resizeMode={encaixe} />
            <View style={u.trocar}><Feather name="refresh-cw" size={12} color="#FFF" /><Text style={u.trocarTxt}>Trocar</Text></View>
          </>
        ) : (
          <View style={u.vazio}>
            <Feather name="upload" size={16} color={CP.dim} />
            <Text style={u.vazioTxt}>Enviar foto</Text>
          </View>
        )}
        {enviando && <View style={u.carregando}><ActivityIndicator color="#FFF" /><Text style={u.trocarTxt}>Enviando…</Text></View>}
      </TouchableOpacity>
      {!!ajuda && <Text style={[f.ajuda, { marginTop: 4 }]}>{ajuda}</Text>}
    </View>
  );
}

const u = StyleSheet.create({
  caixa: { borderRadius: RAIO.s, borderWidth: 1, borderStyle: 'dashed', borderColor: CP.borda, backgroundColor: CORES_FORM.campo, overflow: 'hidden', justifyContent: 'center' },
  vazio: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: ESP.s },
  vazioTxt: { color: CP.dim, fontSize: 13, fontWeight: '700' },
  trocar: { position: 'absolute', right: ESP.s, bottom: ESP.s, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 },
  trocarTxt: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  carregando: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', gap: 6 },
});
