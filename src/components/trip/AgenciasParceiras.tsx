// dez/2026 (B13) — Trip: "Agências parceiras" em lista, na hierarquia dos planos (Fundador > Premium > Intermediário
// > demais; mesma regra do AgenciasTrip, lib/hierarquia). Botão "Falar" = conversa com a agência, NUNCA compra no app
// (Apple 3.1.3(e)): abre o WhatsApp que a própria agência deixou público (botão de reserva, reserva_config);
// sem ele, o Instagram; sem os dois, a página da agência. Tocar no cartão abre a página da agência.
import FotoRedonda from '../publico/FotoRedonda';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { TituloSecao } from '../publico/TituloSecao';
import { COR } from '../publico/tema';
import { registrarCliqueInstagram, registrarCliqueWhatsapp } from '../../lib/analytics';
import { compararHierarquia } from '../../lib/hierarquia';
import { nomeBonito } from '../../lib/nomeBonito';
import { supabase } from '../../lib/supabase';

type Agencia = {
  id: string; nome: string; logo_url: string | null; foto_capa_url: string | null; cidade: string | null; subcategoria: string | null;
  atendimento_tipo?: string | null; contato_telefone?: string | null; instagram?: string | null; plano_comercial: string | null; plano_comercial_status: string | null; created_at: string | null;
};

// Número sem DDI ganha o 55 (mesma regra da lista de Serviços).
function numeroWhats(tel?: string | null): string {
  let d = (tel || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  return d.length >= 12 ? d : '';
}

export default function AgenciasParceiras() {
  const router = useRouter();
  const [lista, setLista] = useState<Agencia[]>([]);
  const [whats, setWhats] = useState<Record<string, string>>({});

  useEffect(() => {
    let vivo = true;
    (async () => {
      const campos = 'id, nome, logo_url, foto_capa_url, cidade, subcategoria, instagram, plano_comercial, plano_comercial_status, created_at';
      let r: any = await supabase.from('locais').select(`${campos}, atendimento_tipo, contato_telefone`).eq('status', 'aprovado').eq('categoria', 'turismo').limit(40);
      if (r.error) r = await supabase.from('locais').select(`${campos}, atendimento_tipo`).eq('status', 'aprovado').eq('categoria', 'turismo').limit(40);
      if (r.error) r = await supabase.from('locais').select(campos).eq('status', 'aprovado').eq('categoria', 'turismo').limit(40);
      if (!vivo || r.error) return;
      const ags = ((r.data as Agencia[]) || []).sort(compararHierarquia).slice(0, 8);
      setLista(ags);
      if (!ags.length) return;
      // 12/12/2026 — igual à lista de Serviços: o WhatsApp sai do telefone do cadastro; o do botão de reserva (abaixo) tem prioridade.
      const doCadastro = Object.fromEntries(ags.map((a) => [a.id, numeroWhats(a.contato_telefone)]).filter(([, n]) => !!n));
      setWhats(doCadastro as Record<string, string>);
      // WhatsApp público da agência = o do botão de reserva que ela mesma ligou (mesma leitura da página da casa).
      const { data } = await (supabase.from('reserva_config') as any).select('local_id, modo, whatsapp').in('local_id', ags.map((a) => a.id));
      if (!vivo || !data) return;
      setWhats({
        ...doCadastro,
        ...Object.fromEntries((data as { local_id: string; modo: string; whatsapp: string | null }[])
          .filter((x) => x.modo === 'whatsapp' && !!x.whatsapp).map((x) => [x.local_id, x.whatsapp as string])),
      });
    })().catch(() => {});
    return () => { vivo = false; };
  }, []);

  if (!lista.length) return null;
  const abrirTodas = () => router.push({ pathname: '/category/[id]' as any, params: { id: 'turismo', title: encodeURIComponent('Agências e viagens') } });

  const falar = (a: Agencia) => {
    const w = whats[a.id];
    if (w) {
      registrarCliqueWhatsapp(a.id);
      const texto = encodeURIComponent(`Olá, ${a.nome}! Encontrei vocês no app Dicas LGBT+ e gostaria de mais informações sobre as viagens.`);
      void Linking.openURL(`https://api.whatsapp.com/send?phone=${w.replace(/\D/g, '')}&text=${texto}`);
      return;
    }
    if (a.instagram) {
      registrarCliqueInstagram(a.id);
      const ig = a.instagram.trim();
      void Linking.openURL(ig.startsWith('http') ? ig : `https://instagram.com/${ig.replace(/^@/, '')}`);
      return;
    }
    router.push(`/business/${a.id}` as any);
  };

  return (
    <View style={{ marginHorizontal: 16 }}>
      <TituloSecao texto="Agências parceiras" link="Ver todas" aoTocarLink={abrirTodas} />
      {/* 02/12/2026: cada agência num cartão, igual às categorias (foto redonda, botão de contato redondo) */}
      <View>
        {lista.map((a, i) => {
          const img = a.logo_url || a.foto_capa_url;
          const fundador = a.plano_comercial === 'fundador' && (a.plano_comercial_status ?? 'ativo') === 'ativo';
          // 02/12/2026 — linha curta e igual para todas: só a cidade (ou "Atende on-line"); o texto livre da subcategoria saiu.
          const linha = a.atendimento_tipo === 'online' ? 'Atende on-line' : nomeBonito(a.cidade) || 'Agência';
          return (
            <View key={a.id} style={s.linha}>
              <Pressable style={({ pressed }) => [s.toque, pressed && { opacity: 0.8 }]} onPress={() => router.push(`/business/${a.id}` as any)} accessibilityRole="button" accessibilityLabel={`${a.nome}. ${linha}${fundador ? '. Membro Fundador' : ''}`}>
                <View style={s.logo}>
                  {img ? <FotoRedonda logo={a.logo_url} foto={a.foto_capa_url} /> : <Feather name="briefcase" size={18} color="#1C1530" />}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.nome} numberOfLines={1}>{a.nome}</Text>
                  <Text style={s.sub} numberOfLines={1}>{fundador ? 'Fundador · ' : ''}{linha}</Text>
                </View>
              </Pressable>
              <Pressable onPress={() => falar(a)} style={[s.falar, whats[a.id] ? s.falarWhats : a.instagram ? s.falarInsta : s.falarOutro]} accessibilityRole="button" accessibilityLabel={`Falar com ${a.nome}`}>
                {whats[a.id] ? <Ionicons name="logo-whatsapp" size={17} color="#25D366" /> : a.instagram ? <Ionicons name="logo-instagram" size={19} color="#E1306C" /> : <Feather name="chevron-right" size={18} color="#B8B0C8" />}
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', paddingRight: 12, paddingVertical: 0, marginBottom: 10, backgroundColor: '#1C1530', borderRadius: 18 },
  toque: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 12, paddingVertical: 10 },
  logo: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  nome: { color: COR.texto, fontSize: 15.5, fontWeight: '700' },
  sub: { color: '#B8B0C8', fontSize: 13, marginTop: 3 },
  falar: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  falarWhats: { backgroundColor: 'rgba(37,211,102,0.14)' },
  falarInsta: { backgroundColor: 'rgba(225,48,108,0.14)' },
  falarOutro: { backgroundColor: 'rgba(255,255,255,0.06)' },
  nota: { color: COR.detalhe, fontSize: 12, lineHeight: 17, marginTop: 7, marginHorizontal: 4 },
});
