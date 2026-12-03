// 23/11 — Cardápio (Meu espaço / Divulgar › Cardápio). Só o dono. Bares, restaurantes e gastronomia.
// Três jeitos, que podem somar: link do cardápio digital, PDF do cardápio e itens com foto e preço (estilo delivery).
// No app, a página da casa ganha o botão "Cardápio" quando houver qualquer um dos três.
import { Feather } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import CatalogoTela from '../../components/parceiro/CatalogoTela';
import { Campo } from '../../components/parceiro/form';
import { FotoUpload } from '../../components/parceiro/form/FotoUpload';
import { CP, ESP, RAIO, TituloSecao } from '../../components/parceiro/TelaParceiro';
import { useModoParceiro } from '../../lib/modoParceiro';
import { enviarPdfCardapio, lerCardapioDaCasa, lerFotosCardapio, salvarCardapioDaCasa, salvarFotosCardapio } from '../../lib/parceiro/catalogo';

const MAX_FOTOS_CARDAPIO = 6;

const CATEGORIAS_COM_CARDAPIO = ['lugares', 'gastronomia', 'eventos'];

function CardapioDaCasa({ localId }: { localId: string }) {
  const [url, setUrl] = useState('');
  const [urlSalva, setUrlSalva] = useState('');
  const [pdf, setPdf] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<'link' | 'pdf' | null>(null);
  // 02/12/2026 — cardápio em fotos (galeria + recorte no app). null = migração 173 ainda não rodou.
  const [fotos, setFotos] = useState<string[] | null>([]);
  useEffect(() => {
    void lerCardapioDaCasa(localId).then((c) => { setUrl(c.url); setUrlSalva(c.url); setPdf(c.pdf); });
    void lerFotosCardapio(localId).then(setFotos);
  }, [localId]);
  const gravarFotos = async (nova: string[]) => {
    const antes = fotos;
    setFotos(nova);
    try { await salvarFotosCardapio(localId, nova); } catch (e: any) { setFotos(antes); Alert.alert('Cardápio', e?.message); }
  };
  const tirarFoto = (u: string) => Alert.alert('Tirar esta foto do cardápio?', undefined, [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Tirar', style: 'destructive', onPress: () => void gravarFotos((fotos || []).filter((x) => x !== u)) },
  ]);
  const moverFoto = (i: number, d: -1 | 1) => {
    const l = [...(fotos || [])]; const j = i + d; if (j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]]; void gravarFotos(l);
  };

  const salvarLink = async () => {
    setOcupado('link');
    try { await salvarCardapioDaCasa(localId, { url }); setUrlSalva(url.trim()); Alert.alert('Cardápio', url.trim() ? 'Link salvo. Já aparece no botão "Cardápio".' : 'Link removido.'); }
    catch (e: any) { Alert.alert('Cardápio', e?.message); } finally { setOcupado(null); }
  };
  const escolherPdf = async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false });
    if (r.canceled || !r.assets?.[0]) return;
    setOcupado('pdf');
    try {
      const link = await enviarPdfCardapio(localId, r.assets[0].uri);
      await salvarCardapioDaCasa(localId, { pdf: link });
      setPdf(link);
      Alert.alert('Cardápio', 'PDF enviado. Já aparece no botão "Cardápio".');
    } catch (e: any) { Alert.alert('Cardápio', e?.message); } finally { setOcupado(null); }
  };
  const tirarPdf = () => Alert.alert('Tirar o PDF?', 'O botão "Cardápio" deixa de abrir o PDF.', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Tirar', style: 'destructive', onPress: async () => { try { await salvarCardapioDaCasa(localId, { pdf: null }); setPdf(null); } catch (e: any) { Alert.alert('Cardápio', e?.message); } } },
  ]);

  return (
    <View style={{ marginBottom: ESP.m }}>
      <TituloSecao texto="Cardápio digital ou PDF" sub="Pode usar um, os dois ou só os itens com foto abaixo." />
      <View style={a.cartao}>
        <Campo rotulo="Link do cardápio digital (opcional)" valor={url} aoMudar={setUrl} icone="link" teclado="url" autoCapitalize="none" exemplo="https://…" ajuda="Goomer, Anota AI, site da casa, Instagram…" />
        {url.trim() !== urlSalva && (
          <TouchableOpacity style={a.botao} onPress={() => void salvarLink()} disabled={ocupado === 'link'} accessibilityRole="button">
            {ocupado === 'link' ? <ActivityIndicator color="#FFF" /> : <Text style={a.botaoTxt}>Salvar link</Text>}
          </TouchableOpacity>
        )}
        <View style={a.divisor} />
        <Text style={a.rotulo}>Cardápio em PDF (opcional)</Text>
        {pdf ? (
          <View style={a.pdfLinha}>
            <View style={a.pdfIcone}><Feather name="file-text" size={18} color={CP.rosa} /></View>
            <TouchableOpacity style={{ flex: 1 }} onPress={() => void Linking.openURL(pdf)} accessibilityRole="button">
              <Text style={a.pdfNome}>Cardápio.pdf</Text>
              <Text style={a.pdfSub}>Toque para ver como o cliente vê</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => void escolherPdf()} style={a.pdfAcao} accessibilityLabel="Trocar o PDF"><Feather name="refresh-cw" size={16} color={CP.dim} /></TouchableOpacity>
            <TouchableOpacity onPress={tirarPdf} style={a.pdfAcao} accessibilityLabel="Tirar o PDF"><Feather name="trash-2" size={16} color="#FF7A7A" /></TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={a.botaoSec} onPress={() => void escolherPdf()} disabled={ocupado === 'pdf'} accessibilityRole="button">
            {ocupado === 'pdf' ? <ActivityIndicator color={CP.rosa} /> : (<><Feather name="upload" size={16} color={CP.rosa} /><Text style={a.botaoSecTxt}>Enviar PDF do cardápio</Text></>)}
          </TouchableOpacity>
        )}
        <Text style={a.ajuda}>Até 15 MB.</Text>
        <View style={a.divisor} />
        <Text style={a.rotulo}>Cardápio em foto (opcional)</Text>
        <Text style={[a.ajuda, { marginTop: 0, marginBottom: ESP.s }]}>Suba da galeria as páginas do cardápio (ex.: Bebidas e Comidas) e recorte só o cardápio. Aparecem uma embaixo da outra, com zoom.</Text>
        {fotos === null ? (
          <Text style={a.ajuda}>Falta rodar a migração 173 no Supabase para liberar as fotos.</Text>
        ) : (
          <>
            {fotos.map((u, i) => (
              <View key={u} style={a.fotoLinha}>
                <Image source={{ uri: u }} style={a.fotoMini} resizeMode="cover" />
                <Text style={[a.pdfNome, { flex: 1 }]}>Página {i + 1}</Text>
                <TouchableOpacity onPress={() => moverFoto(i, -1)} disabled={i === 0} style={[a.pdfAcao, i === 0 && { opacity: 0.3 }]} accessibilityLabel="Subir"><Feather name="arrow-up" size={16} color={CP.dim} /></TouchableOpacity>
                <TouchableOpacity onPress={() => moverFoto(i, 1)} disabled={i === fotos.length - 1} style={[a.pdfAcao, i === fotos.length - 1 && { opacity: 0.3 }]} accessibilityLabel="Descer"><Feather name="arrow-down" size={16} color={CP.dim} /></TouchableOpacity>
                <TouchableOpacity onPress={() => tirarFoto(u)} style={a.pdfAcao} accessibilityLabel="Tirar a foto"><Feather name="trash-2" size={16} color="#FF7A7A" /></TouchableOpacity>
              </View>
            ))}
            {fotos.length < MAX_FOTOS_CARDAPIO && (
              <FotoUpload
                key={`nova-${fotos.length}`}
                rotulo={fotos.length ? 'Adicionar outra página' : 'Adicionar foto do cardápio'}
                valor={null}
                aoMudar={(u) => { if (u) void gravarFotos([...(fotos || []), u]); }}
                bucket="fotos-locais"
                pasta={localId}
                prefixo="cardapio-foto"
                recorteApp="livre"
                ajuda={`Até ${MAX_FOTOS_CARDAPIO} páginas.`}
              />
            )}
          </>
        )}
      </View>
      <TituloSecao texto="Itens com foto e preço" sub="Aparecem por seção (Drinks, Petiscos…), como num app de delivery." />
    </View>
  );
}

export default function Cardapio() {
  const { localAtivo } = useModoParceiro();
  const dono = localAtivo?.papel === 'dono';
  const liberado = !!localAtivo && dono && CATEGORIAS_COM_CARDAPIO.includes(localAtivo.categoria || '');
  return (
    <CatalogoTela
      tipo="cardapio"
      liberado={liberado}
      motivo={!dono ? 'Só o dono do local mexe no cardápio.' : 'O cardápio é para bares, restaurantes e casas de festa.'}
      topo={localAtivo ? <CardapioDaCasa localId={localAtivo.local_id} /> : null}
    />
  );
}

const a = StyleSheet.create({
  cartao: { backgroundColor: CP.card, borderColor: CP.borda, borderWidth: 1, borderRadius: RAIO.m, padding: ESP.m },
  divisor: { height: 1, backgroundColor: CP.borda, marginVertical: ESP.m },
  rotulo: { color: CP.texto, fontSize: 13, fontWeight: '700', marginBottom: ESP.s },
  ajuda: { color: CP.fraco, fontSize: 11, marginTop: 6 },
  botao: { backgroundColor: CP.rosa, borderRadius: RAIO.s, minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: ESP.s },
  botaoTxt: { color: '#FFF', fontSize: 14, fontWeight: '800' },
  botaoSec: { flexDirection: 'row', gap: 8, borderColor: CP.rosa + '66', borderWidth: 1, borderRadius: RAIO.s, minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  botaoSecTxt: { color: CP.rosa, fontSize: 14, fontWeight: '800' },
  pdfLinha: { flexDirection: 'row', alignItems: 'center', gap: ESP.s },
  pdfIcone: { width: 38, height: 38, borderRadius: 10, backgroundColor: '#FCE4EF', alignItems: 'center', justifyContent: 'center' },
  pdfNome: { color: CP.texto, fontSize: 14, fontWeight: '700' },
  pdfSub: { color: CP.dim, fontSize: 12, marginTop: 1 },
  pdfAcao: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  fotoLinha: { flexDirection: 'row', alignItems: 'center', gap: ESP.s, marginBottom: ESP.s },
  fotoMini: { width: 54, height: 54, borderRadius: 10, backgroundColor: '#EEE' },
});
