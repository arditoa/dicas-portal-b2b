import { Feather } from '@expo/vector-icons';
import TopoApp from '../components/TopoApp';
import { TituloTela } from '../components/CabecalhoTela';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { useAuth } from '../lib/authContext';
import { supabase } from '../lib/supabase';
import { TITULO_SECAO } from '../constants/theme';
import { useCidadeAtual } from '../hooks/useCidadeAtual';
import { dentroDaJanela, textoJanela } from '../lib/janelaCupom';
import { distanciaMetros, formatarDistancia } from '../lib/distancia';

// Rodada 59 (parte 8) — mesmo bug de favorites.tsx (Meus Locais Salvos):
// esta tela inteira era MOCK_COUPONS, nunca ligada em nada real. Andrea
// ativou um cupom "entrada gratis" do Vezpa Bar pelo portal e ele nunca
// apareceu aqui — porque não tinha CHANCE de aparecer, era dado fixo.
// Agora mostra de verdade: check-ins pendentes (código ainda válido,
// esperando a casa confirmar) e o histórico de cupons já resgatados
// (checkins/cupons_resgatados, migration 010). O check-in em si é feito
// na página do local (ver business/[id].tsx) — aqui é só o acompanhamento.

interface CheckinPendente {
  id: string;
  codigo: string;
  expira_em: string;
  locais: { nome: string } | null;
  cupons: { titulo: string } | null;
}

interface CheckinConfirmado {
  id: string;
  created_at: string;
  validado_em: string | null;
  metodo_validacao: string | null;
  locais: { nome: string } | null;
  cupons: { titulo: string } | null;
}

interface CupomResgatado {
  id: string;
  resgatado_em: string;
  cupons: { titulo: string; locais: { nome: string } | null } | null;
}

// 16/12/2026 — "Cupons para usar agora": cupons ativos das casas da cidade do usuário (antes a tela só mostrava histórico
// e ficava vazia). Toque abre a página do local, onde está o check-in. Premium/Fundador primeiro.
interface CupomDisponivel {
  id: string;
  titulo: string;
  vitrine_oferta: string | null;
  valido_ate: string | null;
  dias_semana: number[] | null;
  hora_inicio: string | null;
  hora_fim: string | null;
  locais: { id: string; nome: string; cidade: string | null; bairro: string | null; plano_comercial: string | null; plano_comercial_status: string | null;
    lat?: number | null; lng?: number | null; foto_capa_url?: string | null; logo_url?: string | null } | null;
}

const semAcento = (c?: string | null) => (c || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
function ordemPlano(l: CupomDisponivel['locais']): number {
  if (!l || (l.plano_comercial_status ?? 'ativo') !== 'ativo') return 3;
  if (l.plano_comercial === 'fundador' || l.plano_comercial === 'premium') return 0;
  if (l.plano_comercial === 'intermediario') return 1;
  return 2;
}

export default function CouponsScreen() {
  const router = useRouter();
  const { user, session } = useAuth();
  const [pendentes, setPendentes] = useState<CheckinPendente[]>([]);
  const [resgatados, setResgatados] = useState<CupomResgatado[]>([]);
  const [confirmados, setConfirmados] = useState<CheckinConfirmado[]>([]);
  const [loading, setLoading] = useState(true);
  const cidadeAtual = useCidadeAtual();
  const [disponiveis, setDisponiveis] = useState<CupomDisponivel[]>([]);
  // 17/12/2026: distância até a casa (só com a localização ligada).
  const distDe = (c: CupomDisponivel): number | null => {
    const eu = cidadeAtual.coords, l = c.locais;
    return eu && l?.lat != null && l?.lng != null ? distanciaMetros(eu.lat, eu.lng, Number(l.lat), Number(l.lng)) : null;
  };

  useEffect(() => {
    let vivo = true;
    (async () => {
      const agora = new Date().toISOString();
      const { data, error } = await supabase
        .from('cupons')
        .select('id, titulo, vitrine_oferta, valido_ate, dias_semana, hora_inicio, hora_fim, locais!inner(id, nome, cidade, bairro, status, plano_comercial, plano_comercial_status, lat, lng, foto_capa_url, logo_url)')
        .eq('ativo', true)
        .eq('locais.status', 'aprovado')
        .or(`valido_de.is.null,valido_de.lte.${agora}`)
        .or(`valido_ate.is.null,valido_ate.gte.${agora}`)
        .limit(120);
      if (!vivo || error) return;
      const alvo = semAcento(cidadeAtual.cidade);
      const lista = ((data as any[]) || []) as CupomDisponivel[];
      const daCidade = alvo ? lista.filter((c) => semAcento(c.locais?.cidade) === alvo) : lista;
      // 17/12/2026 (Andrea): o que vale agora primeiro; depois o plano; depois o mais perto.
      const dist = (c: CupomDisponivel) => distDe(c) ?? 1e9;
      daCidade.sort((a, b) => Number(dentroDaJanela(b.dias_semana, b.hora_inicio, b.hora_fim)) - Number(dentroDaJanela(a.dias_semana, a.hora_inicio, a.hora_fim))
        || ordemPlano(a.locais) - ordemPlano(b.locais) || dist(a) - dist(b));
      setDisponiveis(daCidade);
    })();
    return () => { vivo = false; };
  }, [cidadeAtual.cidade, cidadeAtual.coords?.lat]);

  const carregar = useCallback(async () => {
    if (!user?.id) {
      setPendentes([]);
      setResgatados([]);
      setConfirmados([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      // Fim de noite (migration 079): check-ins que a casa não confirmou entram sozinhos às 6h.
      try { await supabase.rpc('confirmar_checkins_pendentes'); } catch {}
      const [checkinsRes, resgatadosRes, confirmadosRes] = await Promise.all([
        supabase
          .from('checkins')
          .select('id, codigo, expira_em, locais(nome), cupons(titulo)')
          .eq('user_id', user.id)
          .is('validado_em', null)
          .is('cancelado_em', null)
          .gt('expira_em', new Date().toISOString())
          .order('created_at', { ascending: false }),
        supabase
          .from('cupons_resgatados')
          .select('id, resgatado_em, cupons(titulo, locais(nome))')
          .eq('user_id', user.id)
          .order('resgatado_em', { ascending: false }),
        supabase
          .from('checkins')
          .select('id, created_at, validado_em, metodo_validacao, locais(nome), cupons(titulo)')
          .eq('user_id', user.id)
          .not('validado_em', 'is', null)
          .is('cancelado_em', null)
          .order('created_at', { ascending: false })
          .limit(30),
      ]);

      setPendentes(((checkinsRes.data as any) || []) as CheckinPendente[]);
      setResgatados(((resgatadosRes.data as any) || []) as CupomResgatado[]);
      setConfirmados(((confirmadosRes.data as any) || []) as CheckinConfirmado[]);
    } catch (err) {
      console.error('Erro ao carregar cupons:', err);
      setPendentes([]);
      setResgatados([]);
      setConfirmados([]);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const semNada = pendentes.length === 0 && resgatados.length === 0 && confirmados.length === 0;

  const blocoDisponiveis = disponiveis.length > 0 ? (
    <>
      <View style={styles.cabCupons}>
        <Text style={[styles.sectionLabel, { flex: 1 }]}>Cupons{cidadeAtual.cidade ? ` em ${cidadeAtual.cidade}` : ''}</Text>
        {disponiveis.length > 1 && (
          <TouchableOpacity style={styles.verMapa} onPress={() => router.push({ pathname: '/(tabs)/explore', params: { filtro: 'cupom', t: String(Date.now()) } } as any)} accessibilityRole="button" accessibilityLabel="Ver os cupons no mapa">
            <Feather name="map" size={14} color="#FF4FA3" />
            <Text style={styles.verMapaTxt}>Ver no mapa</Text>
          </TouchableOpacity>
        )}
      </View>
      {disponiveis.map((c) => {
        const vale = dentroDaJanela(c.dias_semana, c.hora_inicio, c.hora_fim);
        const janela = textoJanela(c.dias_semana, c.hora_inicio, c.hora_fim);
        const extra = [janela, c.valido_ate ? `até ${new Date(c.valido_ate).toLocaleDateString('pt-BR')}` : ''].filter(Boolean).join(' · ');
        return (
          <TouchableOpacity key={c.id} activeOpacity={0.85} style={styles.ofertaCard} onPress={() => c.locais?.id && router.push(`/business/${c.locais.id}` as any)}>
            {c.locais?.foto_capa_url || c.locais?.logo_url ? (
              <Image source={{ uri: (c.locais.foto_capa_url || c.locais.logo_url) as string }} style={styles.ofertaFoto} resizeMode="cover" />
            ) : (
              <View style={[styles.ofertaFoto, { alignItems: 'center', justifyContent: 'center', backgroundColor: vale ? '#E1306C26' : '#FFFFFF12' }]}>
                <Feather name="tag" size={22} color={vale ? '#E1306C' : '#A0A0B0'} />
              </View>
            )}
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.ofertaTitulo} numberOfLines={2}>{(c.vitrine_oferta || c.titulo).replace(/\.$/, '')}</Text>
              <Text style={styles.ofertaLocal} numberOfLines={1}>{c.locais?.nome || 'Local'}</Text>
              {(() => {
                const d = distDe(c);
                const onde = [c.locais?.bairro, d != null ? formatarDistancia(d) : null].filter(Boolean).join(' · ');
                return onde ? (
                  <View style={styles.ofertaOnde}>
                    <Feather name="map-pin" size={12} color={d != null && d < 1500 ? '#4ADE80' : '#A0A0B0'} />
                    <Text style={[styles.ofertaExtra, d != null && d < 1500 && { color: '#4ADE80', fontWeight: '700' }]} numberOfLines={1}>{onde}{d != null && d < 1500 ? ' · perto de você' : ''}</Text>
                  </View>
                ) : null;
              })()}
              <View style={styles.ofertaLinha}>
                <View style={[styles.ofertaPilula, { backgroundColor: vale ? '#E1306C' : '#2D2B3D' }]}>
                  <Text style={[styles.ofertaPilulaTxt, { color: vale ? '#FFF' : '#C9C8D6' }]}>{vale ? 'Vale agora' : 'Em breve'}</Text>
                </View>
                {!!extra && <Text style={styles.ofertaExtra} numberOfLines={1}>{extra}</Text>}
              </View>
            </View>
            <Feather name="chevron-right" size={20} color="#626274" />
          </TouchableOpacity>
        );
      })}
    </>
  ) : null;

  return (
    <View style={styles.container}>
      <SafeAreaView style={{ flex: 1 }}>
        {/* 03/12/2026 — cabeçalho padrão (TopoApp + título discreto) */}
        <TopoApp voltar comInsets={false} />
        {/* 17/12/2026 (Andrea): sem o título "Cupons" repetido; a seção já diz o que é. */}
        {!session && <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 }}><TituloTela titulo="Cupons" discreto semMargem /></View>}

        {!session ? (
          <View style={styles.emptyBox}>
            <Feather name="tag" size={28} color="#626274" />
            <Text style={styles.emptyText}>Entre na sua conta para ver seus cupons e check-ins.</Text>
          </View>
        ) : loading ? (
          <View style={{ paddingTop: 60, alignItems: 'center' }}>
            <ActivityIndicator color="#E1306C" />
          </View>
        ) : semNada && disponiveis.length === 0 ? (
          <View style={styles.emptyBox}>
            <Feather name="tag" size={28} color="#626274" />
            <Text style={styles.emptyText}>
              Ainda não há cupons ativos na sua cidade. Quando as casas lançarem, eles aparecem aqui para você fazer o check-in.
            </Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 40, gap: 12 }}>
            {pendentes.length > 0 && (
              <>
                <Text style={styles.sectionLabel}>Aguardando confirmação na casa</Text>
                {pendentes.map((p) => (
                  <View key={p.id} style={styles.couponCard}>
                    <View style={[styles.badgeStrip, { backgroundColor: '#7E57C2' }]}>
                      <Text style={styles.discountText}>AGUARDANDO</Text>
                    </View>
                    <View style={styles.cardBody}>
                      <Text style={styles.venueName}>{p.locais?.nome || 'Local'}</Text>
                      <Text style={styles.couponTitle}>{p.cupons?.titulo || 'Cupom'}</Text>
                      <View style={styles.codeRow}>
                        <View style={styles.codeBox}>
                          <Text style={styles.codeText}>{p.codigo}</Text>
                        </View>
                        <Text style={styles.expiraText}>
                          Válido até{' '}
                          {new Date(p.expira_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
              </>
            )}

            {blocoDisponiveis}

            {confirmados.length > 0 && (
              <>
                <Text style={styles.sectionLabel}>Meus check-ins</Text>
                {confirmados.map((k) => (
                  <View key={k.id} style={styles.couponCard}>
                    <View style={[styles.badgeStrip, { backgroundColor: '#4CAF7D' }]}>
                      <Text style={styles.discountText}>CONFIRMADO</Text>
                    </View>
                    <View style={styles.cardBody}>
                      <Text style={styles.venueName}>{k.locais?.nome || 'Local'}</Text>
                      <Text style={styles.couponTitle}>{k.cupons?.titulo || 'Visita'}</Text>
                      <Text style={styles.expiraText}>
                        {new Date(k.created_at).toLocaleDateString('pt-BR')} às{' '}
                        {new Date(k.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                        {' · '}
                        {k.metodo_validacao === 'gps' ? 'pela localização' : k.metodo_validacao === 'automatico' ? 'confirmado no fim da noite' : 'confirmado pela casa'}
                      </Text>
                    </View>
                  </View>
                ))}
              </>
            )}

            {resgatados.length > 0 && (
              <>
                <Text style={styles.sectionLabel}>Já resgatados</Text>
                {resgatados.map((r) => (
                  <View key={r.id} style={styles.couponCard}>
                    <View style={[styles.badgeStrip, { backgroundColor: '#4CAF7D' }]}>
                      <Text style={styles.discountText}>RESGATADO</Text>
                    </View>
                    <View style={styles.cardBody}>
                      <Text style={styles.venueName}>{r.cupons?.locais?.nome || 'Local'}</Text>
                      <Text style={styles.couponTitle}>{r.cupons?.titulo || 'Cupom'}</Text>
                      <Text style={styles.expiraText}>
                        {new Date(r.resgatado_em).toLocaleDateString('pt-BR')} · código {r.id.replace(/-/g, '').slice(0, 6).toUpperCase()}
                      </Text>
                    </View>
                  </View>
                ))}
              </>
            )}
          </ScrollView>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F0A1A' }, // 03/12/2026: mesmo fundo das telas do público
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, gap: 16 },
  backBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#1C1B26', justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 17, fontWeight: '800', color: '#FFF' },
  emptyBox: { alignItems: 'center', gap: 10, marginTop: 60, paddingHorizontal: 40 },
  emptyText: { fontSize: 12, color: '#A0A0B0', textAlign: 'center', lineHeight: 18 },
  sectionLabel: { ...TITULO_SECAO, marginBottom: -2, marginTop: 4 },
  ofertaCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#1C1B26', borderRadius: 18, borderWidth: 1, borderColor: '#2D2B3D', padding: 14 },
  ofertaIcone: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  cabCupons: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  verMapa: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: '#FF4FA366' },
  verMapaTxt: { color: '#FF4FA3', fontSize: 13.5, fontWeight: '800' },
  ofertaFoto: { width: 72, height: 72, borderRadius: 14, backgroundColor: '#2D2B3D' },
  ofertaOnde: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ofertaLocal: { fontSize: 12, color: '#A0A0B0' },
  ofertaTitulo: { fontSize: 16, fontWeight: '800', color: '#FFF', lineHeight: 21 },
  ofertaLinha: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  ofertaPilula: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  ofertaPilulaTxt: { fontSize: 11, fontWeight: '800' },
  ofertaExtra: { fontSize: 12, color: '#A0A0B0', flexShrink: 1 },
  couponCard: { backgroundColor: '#1C1B26', borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: '#2D2B3D' },
  badgeStrip: { paddingHorizontal: 14, paddingVertical: 6 },
  discountText: { color: '#FFF', fontWeight: '800', fontSize: 12 },
  cardBody: { padding: 14 },
  venueName: { fontSize: 12, color: '#A0A0B0', marginBottom: 2 },
  couponTitle: { fontSize: 14, fontWeight: '700', color: '#FFF', marginBottom: 12 },
  codeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  codeBox: { backgroundColor: '#282836', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: '#3D3D4E' },
  codeText: { color: '#FFD54F', fontWeight: '800', fontSize: 12, letterSpacing: 1 },
  expiraText: { fontSize: 11, color: '#A0A0B0' },
});
