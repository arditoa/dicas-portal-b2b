// Cabeçalho único do app (Rodada 106/107).
//  • BotaoVoltar: seta de retorno (nas abas volta ao Início quando não há histórico).
//  • TituloTela: título 22px com setinha ∨ ao lado; o conjunto é clicável e abre um menu de
//    visões/atalhos (Hoje · Amanhã · Fim de semana, atalhos da Trip, etc.). Subtítulo 13px cinza.
//  • CabecalhoTela: voltar + logo + TituloTela, para as telas de lista.
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import TopoApp from './TopoApp';
import { TITULO_SECAO } from '../constants/theme';

const C = { card: '#161520', border: '#232230', text: '#FFFFFF', dim: '#8A8A9E', chevron: '#B4B4C6', pink: '#E1306C' };

export type OpcaoTitulo = { id: string; label: string; icone?: string };

export function BotaoVoltar() {
  const router = useRouter();
  return (
    <TouchableOpacity
      style={styles.voltar}
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)' as any))}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel="Voltar"
    >
      <Feather name="arrow-left" size={18} color={C.text} />
    </TouchableOpacity>
  );
}

type TituloProps = {
  titulo: string;
  subtitulo?: string;
  // Opções do menu aberto ao tocar no título (∨). Sem opções, o título é só texto.
  opcoes?: OpcaoTitulo[];
  valor?: string;
  onEscolher?: (id: string) => void;
  tituloMenu?: string;
  // Espaços laterais (as abas usam 16 como as demais telas).
  semMargem?: boolean;
  // Rodada 145 — título discreto (maiúsculas 12px), igual ao "Agenda de hoje" e "Membros Fundadores".
  discreto?: boolean;
};

export function TituloTela({ titulo, subtitulo, opcoes, valor, onEscolher, tituloMenu, semMargem, discreto }: TituloProps) {
  const estiloTitulo = discreto ? [styles.titulo, styles.tituloDiscreto] : styles.titulo;
  const [aberto, setAberto] = useState(false);
  const menu = !!opcoes && opcoes.length > 0 && !!onEscolher;

  return (
    <View style={[styles.bloco, semMargem && { paddingHorizontal: 0, paddingBottom: 0 }]}>
      {menu ? (
        <TouchableOpacity style={styles.tituloLinha} onPress={() => setAberto(true)} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={`${titulo}. Toque para escolher a visão`}>
          <Text style={estiloTitulo} numberOfLines={2}>{titulo}</Text>
          <Feather name="chevron-down" size={14} color={C.chevron} style={{ marginLeft: 6 }} />
        </TouchableOpacity>
      ) : (
        <Text style={estiloTitulo} numberOfLines={2}>{titulo}</Text>
      )}
      {!!subtitulo && <Text style={styles.sub}>{subtitulo}</Text>}

      {menu && (
        <Modal visible={aberto} transparent animationType="fade" onRequestClose={() => setAberto(false)}>
          <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setAberto(false)}>
            <TouchableOpacity activeOpacity={1} style={styles.sheet}>
              {!!tituloMenu && <Text style={styles.sheetTitulo}>{tituloMenu}</Text>}
              {opcoes!.map((o) => {
                const ativo = o.id === valor;
                return (
                  <TouchableOpacity
                    key={o.id}
                    style={styles.opcao}
                    onPress={() => {
                      setAberto(false);
                      onEscolher!(o.id);
                    }}
                  >
                    {!!o.icone && <Feather name={o.icone as any} size={16} color={ativo ? C.pink : C.dim} style={{ marginRight: 10 }} />}
                    <Text style={[styles.opcaoTxt, ativo && { color: C.pink, fontWeight: '700' }]}>{o.label}</Text>
                    {ativo && <Feather name="check" size={16} color={C.pink} />}
                  </TouchableOpacity>
                );
              })}
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      )}
    </View>
  );
}

// Menu de visões/atalhos da tela, como ícone dentro da caixa de busca (no lugar do título com ∨).
export function BotaoMenuTela({ opcoes, valor, onEscolher, tituloMenu, rotulo = 'Menu' }: { opcoes?: OpcaoTitulo[]; valor?: string; onEscolher?: (id: string) => void; tituloMenu?: string; rotulo?: string }) {
  const [aberto, setAberto] = useState(false);
  if (!opcoes || opcoes.length === 0 || !onEscolher) return null;
  return (
    <>
      <TouchableOpacity style={styles.botaoMenu} onPress={() => setAberto(true)} activeOpacity={0.7} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel={tituloMenu || rotulo}>
        <Feather name="menu" size={18} color={C.text} />
      </TouchableOpacity>
      <Modal visible={aberto} transparent animationType="fade" onRequestClose={() => setAberto(false)}>
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setAberto(false)}>
          <TouchableOpacity activeOpacity={1} style={styles.sheet}>
            {!!tituloMenu && <Text style={styles.sheetTitulo}>{tituloMenu}</Text>}
            {opcoes.map((o) => {
              const ativo = o.id === valor;
              return (
                <TouchableOpacity key={o.id} style={styles.opcao} onPress={() => { setAberto(false); onEscolher(o.id); }}>
                  {!!o.icone && <Feather name={o.icone as any} size={16} color={ativo ? C.pink : C.dim} style={{ marginRight: 10 }} />}
                  <Text style={[styles.opcaoTxt, ativo && { color: C.pink, fontWeight: '700' }]}>{o.label}</Text>
                  {ativo && <Feather name="check" size={16} color={C.pink} />}
                </TouchableOpacity>
              );
            })}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

type Props = {
  titulo: string;
  subtitulo?: string;
  opcoesTitulo?: OpcaoTitulo[];
  valorTitulo?: string;
  onTrocarTitulo?: (id: string) => void;
  tituloSeletor?: string;
  // 01/12/2026 — pílula da cidade no topo (só nas telas que dependem da cidade).
  comCidade?: boolean;
};

// Topo das telas de lista: só seta + logo + cidade/idioma. O nome da tela já está na caixa de busca ("Buscar em ...").
// Os parâmetros de título ficam por compatibilidade (o menu agora é o BotaoMenuTela dentro da busca).
// 01/12/2026 — telas internas no padrão do iPhone: voltar (e a cidade, quando a tela depende dela) e, logo abaixo,
// o título grande (28/800, igual ao CabecalhoAba das abas) na margem 16. Sem logo.
export default function CabecalhoTela({ titulo, subtitulo, opcoesTitulo, valorTitulo, onTrocarTitulo, tituloSeletor, comCidade, mostrarTitulo }: Props & { mostrarTitulo?: boolean }) {
  return (
    <View style={{ paddingBottom: 2 }}>
      <TopoApp voltar comInsets={false} comCidade={comCidade} />
      {/* Sem título por padrão (o logo e a busca já dizem onde a pessoa está); com menu de visões, fica o título discreto. */}
      {(!!opcoesTitulo?.length || mostrarTitulo) && <TituloTela titulo={titulo} subtitulo={subtitulo} opcoes={opcoesTitulo} valor={valorTitulo} onEscolher={onTrocarTitulo} tituloMenu={tituloSeletor} />}
    </View>
  );
}

const styles = StyleSheet.create({
  topo: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 8, marginBottom: 18 },
  botaoMenu: { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  voltar: { width: 36, height: 36, borderRadius: 12, backgroundColor: C.card, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: C.border },
  bloco: { paddingHorizontal: 16, paddingBottom: 10 },
  tituloLinha: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start' },
  // 01/12/2026 (tarde) — títulos das telas internas voltam a ser discretos (o logo está no topo).
  titulo: { ...TITULO_SECAO, color: C.text, flexShrink: 1 },
  tituloDiscreto: {}, // 01/12/2026: telas internas usam o título grande (antes: maiúsculas 12px, TITULO_SECAO)
  sub: { fontSize: 13, fontWeight: '400', color: '#B8B0C8', marginTop: 2, lineHeight: 18 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 24 },
  sheet: { backgroundColor: C.card, borderRadius: 18, padding: 8, borderWidth: 1, borderColor: C.border },
  sheetTitulo: { color: C.dim, fontSize: 12, fontWeight: '700', paddingHorizontal: 14, paddingTop: 10, paddingBottom: 4 },
  opcao: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 14 },
  opcaoTxt: { flex: 1, color: C.text, fontSize: 16, fontWeight: '500' },
});
