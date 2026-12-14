// Passos opcionais do cadastro (depois dos dados básicos): "Sobre você" e "Gostos".
// Tudo pode ser pulado; orientação/identidade/status só são gravados com consentimento específico.
import { Feather } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { GRUPOS_EVENTO } from '../lib/taxonomia';
import {
  EXTRAS_VAZIO, ExtrasCadastro, IDENTIDADES, NAO_INFORMAR, ORIENTACOES, PRONOMES, STATUS_OPCOES, statusLegado,
  TEXTO_CONSENTIMENTO_GENERO, TEXTO_CONSENTIMENTO_ORIENTACAO,
} from '../lib/perfilOpcoes';
import { supabase } from '../lib/supabase';

const COR = '#7E57C2';
const ROSA = '#E1306C';
const CHAVE_PENDENTE = 'dicas_perfil_pendente_v1';

function Chips({ opcoes, valor, onEscolher }: { opcoes: string[]; valor?: string; onEscolher: (v?: string) => void }) {
  return (
    <View style={s.chips}>
      {opcoes.map((o) => {
        const ativo = valor === o;
        return (
          <TouchableOpacity key={o} onPress={() => onEscolher(ativo ? undefined : o)} style={[s.chip, ativo && { backgroundColor: COR, borderColor: COR }]} accessibilityRole="button" accessibilityState={{ selected: ativo }}>
            <Text style={[s.chipTxt, ativo && { color: '#FFF' }]}>{o}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function ChipsMulti({ opcoes, valores, onMudar }: { opcoes: string[]; valores: string[]; onMudar: (v: string[]) => void }) {
  return (
    <View style={s.chips}>
      {opcoes.map((o) => {
        const ativo = valores.includes(o);
        return (
          <TouchableOpacity key={o} onPress={() => onMudar(ativo ? valores.filter((x) => x !== o) : [...valores, o])} style={[s.chip, ativo && { backgroundColor: 'rgba(225,48,108,0.18)', borderColor: ROSA }]} accessibilityRole="button" accessibilityState={{ selected: ativo }}>
            {ativo && <Feather name="check" size={13} color="#FF8AC4" />}
            <Text style={[s.chipTxt, ativo && { color: '#FFF' }]}>{o}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

type PassoProps = { valor: ExtrasCadastro; onMudar: (v: ExtrasCadastro) => void };

function Caixa({ marcado, onTocar, children }: { marcado: boolean; onTocar: () => void; children: ReactNode }) {
  return (
    <TouchableOpacity style={s.consent} activeOpacity={0.8} onPress={onTocar} accessibilityRole="checkbox" accessibilityState={{ checked: marcado }}>
      <View style={[s.checkbox, marcado && { backgroundColor: ROSA, borderColor: ROSA }]}>
        {marcado && <Feather name="check" size={12} color="#FFF" />}
      </View>
      <Text style={s.consentTxt}>{children}</Text>
    </TouchableOpacity>
  );
}

export function PassoSobreVoce({ valor, onMudar }: PassoProps) {
  const tocouSensivel = !!(valor.orientacao || valor.identidade || (valor.status && valor.status.length > 0));
  const informou = (v?: string) => !!v && v !== NAO_INFORMAR;
  return (
    <View>
      <Text style={s.titulo}>Sobre você</Text>
      <Text style={s.sub}>Tudo aqui é opcional e só você vê. Serve para o app entender melhor quem você é e indicar lugares e eventos que acolhem de verdade.</Text>

      <Text style={s.rotulo}>Orientação sexual</Text>
      <Chips opcoes={ORIENTACOES} valor={valor.orientacao} onEscolher={(v) => onMudar({ ...valor, orientacao: v })} />

      <Text style={s.rotulo}>Identidade de gênero</Text>
      <Chips opcoes={IDENTIDADES} valor={valor.identidade} onEscolher={(v) => onMudar({ ...valor, identidade: v })} />

      <Text style={s.rotulo}>Pronomes</Text>
      <Chips opcoes={PRONOMES} valor={valor.pronomes} onEscolher={(v) => onMudar({ ...valor, pronomes: v })} />

      <Text style={s.rotulo}>Status de relacionamento</Text>
      <Text style={s.sub}>Pode marcar mais de uma opção.</Text>
      <ChipsMulti
        opcoes={STATUS_OPCOES.map((o) => o.rotulo)}
        valores={(valor.status || []).map((v) => STATUS_OPCOES.find((o) => o.valor === v)?.rotulo).filter(Boolean) as string[]}
        onMudar={(rotulos) => {
          if (rotulos.includes(NAO_INFORMAR)) { onMudar({ ...valor, status: [] }); return; }
          onMudar({ ...valor, status: rotulos.map((r) => STATUS_OPCOES.find((o) => o.rotulo === r)?.valor).filter(Boolean) as string[] });
        }}
      />

      {tocouSensivel && (
        <Caixa marcado={valor.consentimento} onTocar={() => onMudar({ ...valor, consentimento: !valor.consentimento, ...(valor.consentimento ? { relatorioGenero: false, relatorioOrientacao: false } : {}) })}>
          Autorizo o tratamento destes <Text style={s.bold}>dados sensíveis</Text> (orientação sexual, identidade de gênero e status) para personalizar a minha experiência. Individualmente, eles ficam só comigo, não são vendidos nem mostrados a outras pessoas ou parceiros, e posso apagá-los quando quiser em Conta.
        </Caixa>
      )}

      {/* Relatório de público — Rodada 148: convite em destaque com um botão "Sim" que liga as duas autorizações de uma vez.
          Continua opcional e começa desligado (LGPD art. 11: consentimento específico e destacado; caixa pré-marcada não vale). */}
      {valor.consentimento && (informou(valor.identidade) || informou(valor.orientacao)) && (
        <View style={s.convite}>
          <Text style={s.conviteTag}>FAÇA A COMUNIDADE APARECER</Text>
          <Text style={s.conviteTitulo}>Conte com a gente nos números</Text>
          <Text style={s.conviteTxt}>
            Marcas e casas investem onde enxergam público. Somando, de forma anônima, quantas pessoas trans, não binárias, lésbicas, gays e bis usam o app, mostramos que a comunidade existe e merece investimento. Seu nome nunca aparece, e só entram grupos com pelo menos 10 pessoas.
          </Text>
          {!(valor.relatorioGenero || valor.relatorioOrientacao) ? (
            <View style={s.conviteBotoes}>
              <TouchableOpacity
                style={s.conviteSim}
                activeOpacity={0.85}
                accessibilityRole="button"
                onPress={() => onMudar({ ...valor, relatorioGenero: informou(valor.identidade), relatorioOrientacao: informou(valor.orientacao) })}
              >
                <Text style={s.conviteSimTxt}>Sim, quero contar</Text>
              </TouchableOpacity>
              <Text style={s.conviteNao}>Se preferir, é só seguir sem tocar. Dá para mudar quando quiser em Conta.</Text>
            </View>
          ) : (
            <Text style={s.conviteOk}>Obrigada por fazer parte! Você pode desmarcar qualquer uma abaixo.</Text>
          )}
          {informou(valor.identidade) && (
            <Caixa marcado={!!valor.relatorioGenero} onTocar={() => onMudar({ ...valor, relatorioGenero: !valor.relatorioGenero })}>{TEXTO_CONSENTIMENTO_GENERO}</Caixa>
          )}
          {informou(valor.orientacao) && (
            <Caixa marcado={!!valor.relatorioOrientacao} onTocar={() => onMudar({ ...valor, relatorioOrientacao: !valor.relatorioOrientacao })}>{TEXTO_CONSENTIMENTO_ORIENTACAO}</Caixa>
          )}
        </View>
      )}
    </View>
  );
}

const GRUPO = (id: string) => (GRUPOS_EVENTO.find((g) => g.id === id)?.tags || []).filter((t) => t !== 'Para Todes');
const EXPERIENCIAS_CADASTRO = ['Para dançar', 'Para conhecer pessoas', 'Para ir com amigos', 'Romântico', 'Cultural', 'Ao ar livre', 'Arte e diversidade', 'Orgulho LGBT+'];

// 03/12/2026 — semTitulo: no Meu perfil o título já vem da seção ("MEUS GOSTOS"); fica só a frase curta.
export function PassoGostos({ valor, onMudar, semTitulo }: PassoProps & { semTitulo?: boolean }) {
  const g = valor.gostos;
  return (
    <View>
      {!semTitulo && <Text style={s.titulo}>Seus gostos</Text>}
      <Text style={s.sub}>{semTitulo ? 'Marque o que você curte. Usamos para sugerir festas e lugares do seu jeito.' : 'Escolha o que você curte (pode marcar vários). Vamos usar isso para sugerir festas, lugares e roteiros do seu jeito.'}</Text>

      <Text style={s.rotulo}>Estilo musical</Text>
      <ChipsMulti opcoes={GRUPO('musica').slice(0, 16)} valores={g.musica} onMudar={(v) => onMudar({ ...valor, gostos: { ...g, musica: v } })} />

      <Text style={s.rotulo}>Experiências</Text>
      <ChipsMulti opcoes={EXPERIENCIAS_CADASTRO} valores={g.experiencia} onMudar={(v) => onMudar({ ...valor, gostos: { ...g, experiencia: v } })} />

      <Text style={s.rotulo}>Público que você curte encontrar</Text>
      <ChipsMulti opcoes={GRUPO('publico')} valores={g.publico} onMudar={(v) => onMudar({ ...valor, gostos: { ...g, publico: v } })} />
    </View>
  );
}

// 14/12/2026 — "O que você curte?" em 1 tela (aparece em Benefícios logo depois de "Ligar todos").
// Público e estilo de festa: é o que usamos para recomendar e para avisos por gosto (migração 193).
// Grava sozinho a cada toque, em perfil_privado.gostos, sem apagar o que a pessoa já tinha escolhido.
export function GostosRapidos({ userId }: { userId: string }) {
  const [g, setG] = useState<ExtrasCadastro['gostos']>({ musica: [], experiencia: [], publico: [] });
  const [salvo, setSalvo] = useState(false);
  const pronto = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    void supabase.from('perfil_privado').select('gostos').eq('user_id', userId).maybeSingle().then(({ data }) => {
      const x = (data?.gostos || {}) as Partial<ExtrasCadastro['gostos']>;
      setG({ musica: x.musica || [], experiencia: x.experiencia || [], publico: x.publico || [] });
      pronto.current = true;
    });
  }, [userId]);
  const mudar = (novo: ExtrasCadastro['gostos']) => {
    setG(novo); setSalvo(false);
    if (!pronto.current) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const { error } = await supabase.from('perfil_privado').upsert({ user_id: userId, gostos: novo, atualizado_em: new Date().toISOString() });
      if (!error) setSalvo(true);
    }, 600);
  };
  return (
    <View>
      <Text style={s.titulo}>O que você curte?</Text>
      <Text style={s.sub}>Toque no que combina com você. A gente acerta as dicas e só avisa das festas do seu jeito.</Text>
      <Text style={s.rotulo}>Público</Text>
      <ChipsMulti opcoes={GRUPO('publico')} valores={g.publico} onMudar={(v) => mudar({ ...g, publico: v })} />
      <Text style={s.rotulo}>Som</Text>
      <ChipsMulti opcoes={GRUPO('musica').slice(0, 10)} valores={g.musica} onMudar={(v) => mudar({ ...g, musica: v })} />
      {salvo && <Text style={[s.sub, { color: '#4CAF7D', marginTop: 10 }]}>Salvo. Dá para mudar quando quiser em Meu perfil.</Text>}
    </View>
  );
}

// Grava no banco (tabela privada) o que a pessoa escolheu. Sensíveis só com consentimento.
export async function salvarExtras(userId: string, extras: ExtrasCadastro): Promise<boolean> {
  const sens = extras.consentimento;
  const temGosto = extras.gostos.musica.length + extras.gostos.experiencia.length + extras.gostos.publico.length > 0;
  const limpa = (v?: string) => (v && v !== NAO_INFORMAR ? v : null);
  const temAlgo = temGosto || !!limpa(extras.pronomes) || (sens && (!!limpa(extras.orientacao) || !!limpa(extras.identidade) || (extras.status?.length ?? 0) > 0));
  if (!temAlgo) return true;
  let ok = true;
  const agora = new Date().toISOString();
  const base = {
    user_id: userId,
    orientacao_sexual: sens ? limpa(extras.orientacao) : null,
    identidade_genero: sens ? limpa(extras.identidade) : null,
    pronomes: limpa(extras.pronomes),
    gostos: extras.gostos,
    consentimento_sensivel_em: sens ? agora : null,
    atualizado_em: agora,
  };
  // Relatório de público: só vale com o consentimento dos dados sensíveis e com o dado informado.
  const gen = !!(sens && extras.relatorioGenero && limpa(extras.identidade));
  const ori = !!(sens && extras.relatorioOrientacao && limpa(extras.orientacao));
  const relatorio: Record<string, unknown> = {};
  if (gen) Object.assign(relatorio, { consentimento_relatorio_genero: true, consentimento_relatorio_genero_em: agora });
  if (ori) Object.assign(relatorio, { consentimento_relatorio_orientacao: true, consentimento_relatorio_orientacao_em: agora });
  let { error } = await supabase.from('perfil_privado').upsert({ ...base, ...relatorio });
  // Sem as migrações 114/115, as colunas novas não existem: grava o resto e segue.
  if (error && Object.keys(relatorio).length && /consentimento_relatorio/.test(error.message || '')) ({ error } = await supabase.from('perfil_privado').upsert(base));
  if (error) ok = false; // migration 058 ainda não rodou: o app segue normalmente
  if (sens && extras.status && extras.status.length > 0) {
    const { error: e2 } = await supabase.from('profiles').update({ status_relacionamento: statusLegado(extras.status), status_relacionamento_lista: extras.status, mostrar_status_relacionamento: false }).eq('id', userId);
    if (e2) ok = false;
  }
  return ok;
}

// Cadastro com confirmação por e-mail: ainda não há sessão, então guardamos aqui e gravamos no 1º login.
export async function guardarPendente(extras: ExtrasCadastro) {
  try { await AsyncStorage.setItem(CHAVE_PENDENTE, JSON.stringify(extras)); } catch {}
}
export async function aplicarPendente(userId: string) {
  try {
    const bruto = await AsyncStorage.getItem(CHAVE_PENDENTE);
    if (!bruto) return;
    const extras = { ...EXTRAS_VAZIO, ...JSON.parse(bruto) } as ExtrasCadastro;
    if (await salvarExtras(userId, extras)) await AsyncStorage.removeItem(CHAVE_PENDENTE);
  } catch {}
}

const s = StyleSheet.create({
  titulo: { fontSize: 16, fontWeight: '800', color: '#FFFFFF', marginBottom: 4 },
  sub: { fontSize: 13, color: '#B8B0C8', lineHeight: 18, marginBottom: 6 },
  // Rodada 141 — chips menores e grupos mais próximos: a tela "Sobre você" cabe melhor sem rolar tanto.
  rotulo: { fontSize: 11.5, fontWeight: '800', color: '#B8B0C8', marginTop: 18, marginBottom: 8, letterSpacing: 0.8, textTransform: 'uppercase' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  // 02/12/2026: chips maiores para tocar, escolhidos com ✓ e borda rosa (sem bloco chapado)
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 34, paddingHorizontal: 13, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', backgroundColor: 'rgba(255,255,255,0.04)' },
  chipTxt: { fontSize: 13, fontWeight: '600', color: '#DCD5E8' },
  convite: { marginTop: 18, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: '#7E57C2', backgroundColor: '#1A1430' },
  conviteTag: { fontSize: 10.5, fontWeight: '800', color: '#E1306C', letterSpacing: 1 },
  conviteTitulo: { fontSize: 16, fontWeight: '800', color: '#FFFFFF', marginTop: 4 },
  conviteTxt: { fontSize: 12.5, color: '#C9C6DA', lineHeight: 18, marginTop: 6 },
  conviteBotoes: { marginTop: 12 },
  conviteSim: { height: 46, borderRadius: 23, backgroundColor: '#E1306C', alignItems: 'center', justifyContent: 'center' },
  conviteSimTxt: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  conviteNao: { fontSize: 11.5, color: '#8E8BA3', textAlign: 'center', marginTop: 8 },
  conviteOk: { fontSize: 12.5, color: '#4CAF7D', fontWeight: '700', marginTop: 10 },
  consent: { flexDirection: 'row', gap: 10, marginTop: 18, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: '#2E2E3D', backgroundColor: '#0F0F14' },
  checkbox: { width: 20, height: 20, borderRadius: 6, borderWidth: 2, borderColor: COR, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  consentTxt: { flex: 1, fontSize: 12, color: '#A0A0B2', lineHeight: 17 },
  bold: { fontWeight: '800', color: '#FFFFFF' },
});
