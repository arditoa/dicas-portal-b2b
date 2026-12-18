// 23/11 — "O que rola aqui" no perfil da casa: a programação dos próximos 7 dias.
// Junta a agenda da semana do bar (public.agenda_semanal: dias fixos + "só nesta semana") e as festas
// aprovadas da casa. Some quando não há nada. Tocar numa festa abre a festa.
import { tituloBonito } from '../lib/nomeBonito';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Image, Linking, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { marcar } from '../lib/euVou';
import { minhasListas, pedirListaAgenda, sairListaAgenda } from '../lib/listaAgenda';
import { supabase } from '../lib/supabase';
import { registrarCliqueWhatsapp } from '../lib/analytics';
import { abrirWhatsApp } from '../utils/abrirWhatsApp';
import { TITULO_SECAO } from '../constants/theme';
import ZoomImagem from './ZoomImagem';
import BotaoReservar, { EspacoReservar } from './BotaoReservar';
import { minhasReservas, podeReservarNoDia, StatusReserva } from '../lib/reservaDia';
import { useAuth } from '../lib/authContext';

type Linha = { chave: string; dia: string; ordem: number; titulo: string; hora: string | null; festaId: string | null; temFlyer?: boolean };
type Flyer = { id: string; titulo: string; quando: string; foto: string; festa: boolean; agendaId?: string; data?: string; lista?: boolean; link?: string | null;
  /** 17/12/2026: festa com ingresso → botão "Ingresso" leva para onde compra. */ ingresso?: string | null; hora?: number | null };
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const pad = (n: number) => String(n).padStart(2, '0');
const chave = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// dez/2026: `titulo` e `corCartao` opcionais (página da casa redesenhada: "Esta semana aqui", cartão #1C1530).
export default function OQueRolaAqui({ localId, cor = '#E1306C', titulo = 'O que rola aqui', corCartao }: { localId: string; cor?: string; titulo?: string; corCartao?: string }) {
  const router = useRouter();
  const [linhas, setLinhas] = useState<Linha[] | null>(null);
  const [todas, setTodas] = useState(false);
  // 02/12/2026 — cartaz da semana (arte da programação inteira) também na página da casa, no tamanho de um flyer de festa.
  const [cartaz, setCartaz] = useState<string | null>(null);
  const [zoom, setZoom] = useState<string | null>(null); // 03/12: imagem aberta com zoom
  // 02/12/2026 — festas da casa nesta semana com flyer: ficam lado a lado com o cartaz (igual à aba Eventos).
  const [flyers, setFlyers] = useState<Flyer[]>([]);
  const [casa, setCasa] = useState<{ nome: string; whats: string | null }>({ nome: '', whats: null });
  const [vou, setVou] = useState<Set<string>>(new Set()); // flyers em que a pessoa tocou "Eu vou"
  // 17/12/2026 — "Reservar" em cada dia, se a casa recebe reservas (Meu espaço › Reservas) naquele dia da semana.
  const [reserva, setReserva] = useState<{ modo: string; whatsapp: string | null; dias: number[] } | null>(null);
  const [naLista, setNaLista] = useState<Set<string>>(new Set()); // "agendaId:data" em que a pessoa já está na lista
  const { user } = useAuth();
  const [reservado, setReservado] = useState<Record<string, StatusReserva>>({}); // "local:data" → status da reserva da pessoa
  useEffect(() => { void minhasReservas(user?.id, [localId]).then(setReservado); }, [user?.id, localId]);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
      const dias = Array.from({ length: 7 }, (_, i) => new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + i));
      const fim = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 7);
      const [ag, ev] = await Promise.all([
        (supabase.from('agenda_semanal') as any).select('id, dia_semana, data, tipo, horario, titulo, foto_url, lista, link')
          .eq('local_id', localId).eq('ativo', true),
        (supabase.from('eventos') as any).select('id, titulo, data_inicio, foto_capa_url, capa_url, link_ingresso')
          .eq('local_id', localId).eq('status', 'aprovado')
          .gte('data_inicio', hoje.toISOString()).lt('data_inicio', fim.toISOString()).order('data_inicio'),
      ]);
      if (!vivo) return;
      const [lc, rc] = await Promise.all([
        (supabase.from('locais') as any).select('nome, contato_telefone').eq('id', localId).maybeSingle(),
        (supabase.from('reserva_config') as any).select('modo, whatsapp, dias_semana').eq('local_id', localId).maybeSingle(),
      ]);
      const cfg = rc?.data as { modo: string; whatsapp: string | null; dias_semana: number[] | null } | null;
      if (vivo) setReserva(cfg && (cfg.modo === 'app' || (cfg.modo === 'whatsapp' && !!cfg.whatsapp)) ? { modo: cfg.modo, whatsapp: cfg.whatsapp, dias: cfg.dias_semana || [] } : null);
      if (vivo && lc?.data) setCasa({ nome: lc.data.nome || '', whats: lc.data.contato_telefone || null });
      const seg = new Date(hoje); seg.setDate(seg.getDate() - ((seg.getDay() + 6) % 7));
      const cz = ((ag.data as any[]) || []).find((a) => a.tipo === 'semana' && a.data === chave(seg) && a.foto_url);
      setCartaz(cz?.foto_url || null);
      const rotuloDia = (d: Date) => {
        const i = dias.findIndex((x) => chave(x) === chave(d));
        return i === 0 ? 'HOJE' : i === 1 ? 'AMANHÃ' : `${DIAS[d.getDay()].toUpperCase()} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
      };
      const agenda = ((ag.data as any[]) || []).filter((a) => a.tipo !== 'semana');
      // 03/12/2026 (Andrea): flyers lado a lado como em Eventos — festas da casa E os dias da agenda que têm arte.
      const fl: (Flyer & { ordem: number })[] = [];
      ((ev.data as any[]) || []).filter((e) => e.foto_capa_url || e.capa_url).forEach((e) => {
        const d = new Date(e.data_inicio);
        fl.push({ id: e.id, titulo: e.titulo, quando: `${rotuloDia(d)} · ${d.getHours()}h${d.getMinutes() ? pad(d.getMinutes()) : ''}`, foto: (e.foto_capa_url || e.capa_url) as string, festa: true, ordem: d.getTime(), data: chave(d), ingresso: e.link_ingresso || null, hora: d.getHours() * 60 + d.getMinutes() });
      });
      dias.forEach((d) => {
        const k = chave(d);
        const datados = agenda.filter((a) => a.data === k);
        const doDia = datados.length ? datados : agenda.filter((a) => !a.data && a.dia_semana === d.getDay());
        doDia.filter((a) => a.foto_url).forEach((a) => {
          const h = a.horario ? ` · ${String(a.horario).slice(0, 5)}` : '';
          // 17/12/2026: o mesmo rolê como dia da agenda E como festa (ex.: Pool Party + "Festa na Piscina" com ingresso)
          // vira um flyer só: fica a festa (tem ingresso e página), com a arte da agenda.
          const m = String(a.horario || '').match(/^(\d{1,2}):(\d{2})/);
          const min = m ? Number(m[1]) * 60 + Number(m[2]) : null;
          const festa = fl.find((x) => x.festa && x.data === k && (min === null || x.hora == null || Math.abs(x.hora - min) <= 180));
          if (festa) { festa.foto = a.foto_url; return; }
          fl.push({ id: `a-${a.id}-${k}`, titulo: a.titulo && a.titulo !== 'Programação do dia' ? a.titulo : 'Agenda do bar', quando: `${rotuloDia(d)}${h}`, foto: a.foto_url, festa: false, ordem: d.getTime() + 1, agendaId: a.id, data: k, lista: !!a.lista, link: a.link || null });
        });
      });
      setFlyers(fl.sort((a, b) => a.ordem - b.ordem));
      void minhasListas(fl.filter((x) => x.agendaId).map((x) => x.agendaId!)).then((m) => { if (vivo) setNaLista(m); });
      const out: Linha[] = [];
      dias.forEach((d, i) => {
        const k = chave(d);
        const rotulo = i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : `${DIAS[d.getDay()]} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
        const datados = agenda.filter((a) => a.data === k);
        const fixos = datados.length ? [] : agenda.filter((a) => !a.data && a.dia_semana === d.getDay());
        [...datados, ...fixos].forEach((a) => out.push({ chave: `a-${a.id}-${k}`, dia: rotulo, ordem: i, titulo: a.titulo && a.titulo !== 'Programação do dia' ? a.titulo : 'Programação', hora: a.horario ? String(a.horario).slice(0, 5) : null, festaId: null, temFlyer: !!a.foto_url }));
        ((ev.data as any[]) || []).filter((e) => chave(new Date(e.data_inicio)) === k).forEach((e) => {
          const h = new Date(e.data_inicio);
          out.push({ chave: `e-${e.id}`, dia: rotulo, ordem: i, titulo: e.titulo, hora: `${pad(h.getHours())}:${pad(h.getMinutes())}`, festaId: e.id, temFlyer: !!(e.foto_capa_url || e.capa_url) });
        });
      });
      // 03/12/2026 (Andrea): o que já tem flyer fica só no flyer (sem repetir na lista de baixo)
      setLinhas(out.filter((l) => !l.temFlyer).sort((a, b) => a.ordem - b.ordem || (a.hora || '').localeCompare(b.hora || '')));
    })().catch(() => vivo && setLinhas([]));
    return () => { vivo = false; };
  }, [localId]);

  // 03/12/2026 — "Nome na lista" PELO APP (migração 174): a casa vê o nome em Modo parceiro › Porta.
  // Sem a 174 (ou erro de rede), cai no jeito antigo: link da noite ou WhatsApp da casa com a mensagem pronta.
  const whatsCasa = (f: Flyer) => {
    if (f.link && /^https?:/i.test(f.link)) return void Linking.openURL(f.link);
    const n = (casa.whats || '').replace(/\D/g, '');
    if (!n) return Alert.alert('Nome na lista', 'Esta casa ainda não informou como colocar o nome na lista.');
    const msg = `Oi! Vi no app Dicas LGBT+ e quero colocar meu nome na lista de ${f.quando.split(' · ')[0].toLowerCase()} (${f.titulo}). Meu nome é: `;
    void Linking.openURL(`https://wa.me/${n.length <= 11 ? '55' + n : n}?text=${encodeURIComponent(msg)}`);
  };
  const pedirLista = async (f: Flyer, acomp: number) => {
    try {
      const r = await pedirListaAgenda(f.agendaId!, f.data!, acomp);
      if (r === 'sem_migracao') return whatsCasa(f);
      setNaLista((m) => new Set(m).add(`${f.agendaId}:${f.data}`));
      Alert.alert('Nome na lista ✓', `Seu nome está na lista de ${f.quando.split(' · ')[0].toLowerCase()}${acomp ? ` (+${acomp})` : ''}. Na porta, diga seu nome.`);
    } catch (e: any) {
      Alert.alert('Nome na lista', e?.message || 'Entre na sua conta para colocar o nome na lista.');
    }
  };
  const nomeNaLista = (f: Flyer) => {
    if (!f.agendaId || !f.data) return whatsCasa(f);
    const chave = `${f.agendaId}:${f.data}`;
    if (naLista.has(chave)) {
      return Alert.alert('Você está na lista', 'Quer tirar o seu nome?', [
        { text: 'Manter', style: 'cancel' },
        { text: 'Tirar meu nome', style: 'destructive', onPress: () => void sairListaAgenda(f.agendaId!, f.data!).then(() => setNaLista((m) => { const n = new Set(m); n.delete(chave); return n; })).catch(() => {}) },
      ]);
    }
    Alert.alert('Nome na lista', `${casa.nome || 'A casa'} · ${f.quando}. Vai com mais alguém?`, [
      { text: 'Só eu', onPress: () => void pedirLista(f, 0) },
      { text: 'Eu + 1', onPress: () => void pedirLista(f, 1) },
      { text: 'Eu + 2', onPress: () => void pedirLista(f, 2) },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };
  const diaDo = (f: Flyer) => f.data || null;
  // 17/12/2026: dia aceito pela casa e de hoje em diante (lib/reservaDia). Festa com ingresso usa o Ingresso.
  const podeReservar = (f: Flyer) => !(f.ingresso && /^https?:/i.test(f.ingresso)) && podeReservarNoDia(reserva as any, diaDo(f));
  const euVou = async (f: Flyer) => {
    try {
      await marcar(f.festa ? { evento: f.id } : { agenda: f.agendaId!, data: f.data! });
      setVou((v) => new Set(v).add(f.id));
    } catch (e: any) {
      Alert.alert('Eu vou', e?.message || 'Entre na sua conta para marcar que vai.');
    }
  };

  if (!linhas || (linhas.length === 0 && !cartaz && flyers.length === 0)) return null;
  const visiveis = todas ? linhas : linhas.slice(0, 4);
  const algumReserva = flyers.some(podeReservar);
  // 02/12/2026 — redesenho: título fora do cartão (igual às outras seções da página), o cartaz da semana
  // em destaque na largura toda (é o que a casa divulga e o público reconhece) e a lista dos dias embaixo,
  // com "Hoje" marcado. Antes: título dentro do cartão, cartaz pequeno e três linhas de texto repetidas.
  return (
    <View style={{ marginTop: 24 }}>
      <Text style={s.titulo}>{titulo}</Text>
      {/* 02/12/2026 — flyers lado a lado, como "Em destaque" na aba Eventos: primeiro o cartaz da semana
          (só a arte, com um "+" para ampliar), depois as festas da casa com dia/hora em rosa e o nome. */}
      {(!!cartaz || flyers.length > 0) && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}>
          {!!cartaz && (
            <TouchableOpacity style={s.flyerCartao} onPress={() => setZoom(cartaz)} activeOpacity={0.9} accessibilityRole="button" accessibilityLabel="Ver o cartaz da programação da semana">
              <View style={s.flyer}>
                <Image source={{ uri: cartaz }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                <View style={s.mais}><Feather name="plus" size={16} color="#FFFFFF" /></View>
              </View>
              <Text style={[s.flyerRotulo, { color: cor }]} numberOfLines={1}>ESTA SEMANA</Text>
              <Text style={s.flyerNome} numberOfLines={1}>Agenda da semana</Text>
              <View style={s.acoes}>
                <View style={[s.acao, { flex: 1, borderColor: cor }]}>
                  <Feather name="maximize-2" size={13} color={cor} /><Text style={[s.acaoTxt, { color: cor }]}>Ver a semana</Text>
                </View>
              </View>
            </TouchableOpacity>
          )}
          {flyers.map((f) => (
            <TouchableOpacity key={f.id} style={s.flyerCartao} onPress={() => (f.festa ? router.push(`/evento/${f.id}` as any) : setZoom(f.foto))} activeOpacity={0.9} accessibilityRole="button" accessibilityLabel={`${f.titulo}, ${f.quando}`}>
              <View style={s.flyer}>
                <Image source={{ uri: f.foto }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                <TouchableOpacity style={s.mais} onPress={() => setZoom(f.foto)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Ampliar o flyer">
                  <Feather name="plus" size={16} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
              <Text style={[s.flyerRotulo, { color: cor }]} numberOfLines={1}>{f.quando}</Text>
              <Text style={s.flyerNome} numberOfLines={1}>{tituloBonito(f.titulo)}</Text>
              {/* 03/12/2026 (Andrea): todos os flyers com a mesma área de ação, organizada.
                  Dia com lista: dois botões lado a lado (Vou · Lista). Festa ou dia sem lista: "Eu vou". */}
              {(() => {
                const chave = `${f.agendaId}:${f.data}`;
                const estaNaLista = naLista.has(chave);
                const marcouVou = vou.has(f.id) || estaNaLista;
                const botaoVou = (
                  <TouchableOpacity style={[s.acao, { flex: 1, borderColor: cor }, marcouVou && { backgroundColor: cor }]} onPress={() => void euVou(f)} disabled={marcouVou} accessibilityRole="button" accessibilityLabel={marcouVou ? 'Você marcou que vai' : `Eu vou: ${f.titulo}`}>
                    <Feather name={marcouVou ? 'check' : 'user-plus'} size={13} color={marcouVou ? '#FFF' : cor} />
                    <Text style={[s.acaoTxt, { color: marcouVou ? '#FFF' : cor }]}>{marcouVou ? 'Vou!' : f.lista && !f.festa ? 'Vou' : 'Eu vou'}</Text>
                  </TouchableOpacity>
                );
                // 17/12/2026 (Andrea: "não ficar feio"): Reservar e Ingresso viram um botão redondo na MESMA linha do "Eu vou",
                // e todos os cartões ficam com a mesma altura (o cartaz da semana não tem reserva).
                // 17/12/2026 (Andrea): Ingresso continua redondo na linha do "Eu vou"; Reservar ganhou texto, numa linha própria
                // ("Reservar" / "Reservado ✓" / "Aguardando"). Os outros cartões da fileira guardam o espaço, para ficarem alinhados.
                const extra = f.ingresso && /^https?:/i.test(f.ingresso)
                  ? <TouchableOpacity style={[s.redondo, { backgroundColor: cor }]} onPress={() => void Linking.openURL(f.ingresso!)} accessibilityRole="link" accessibilityLabel={`Comprar ingresso: ${f.titulo}`}><Feather name="tag" size={15} color="#FFF" /></TouchableOpacity>
                  : null;
                const linhaReserva = podeReservar(f)
                  ? <BotaoReservar localId={localId} data={f.data!} cfg={reserva as any} status={reservado[`${localId}:${f.data}`]} titulo={f.titulo} cor={cor} />
                  : algumReserva ? <EspacoReservar /> : null;
                if (f.festa || !f.lista) return <><View style={s.acoes}>{botaoVou}{extra}</View>{linhaReserva}</>;
                return (
                  <>
                  <View style={s.acoes}>
                    {botaoVou}
                    <TouchableOpacity style={[s.acao, { flex: 1, borderColor: cor }, estaNaLista && { backgroundColor: cor }]} onPress={() => nomeNaLista(f)} accessibilityRole="button" accessibilityLabel={estaNaLista ? 'Você está na lista. Tocar para tirar o nome' : 'Colocar o nome na lista'}>
                      <Feather name={estaNaLista ? 'check' : 'list'} size={13} color={estaNaLista ? '#FFF' : cor} />
                      <Text style={[s.acaoTxt, { color: estaNaLista ? '#FFF' : cor }]}>Lista</Text>
                    </TouchableOpacity>
                    {extra}
                  </View>
                  {linhaReserva}
                  </>
                );
              })()}
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
      <ZoomImagem uri={zoom} aoFechar={() => setZoom(null)} />
      {visiveis.length > 0 && (
        <View style={[s.card, !!corCartao && { backgroundColor: corCartao, borderColor: corCartao }, !!cartaz && { marginTop: 10 }]}>
          {visiveis.map((l, i) => (
            <TouchableOpacity key={l.chave} style={[s.linha, i > 0 && s.linhaBorda]} disabled={!l.festaId} activeOpacity={0.8}
              onPress={() => l.festaId && router.push(`/evento/${l.festaId}` as any)} accessibilityRole={l.festaId ? 'button' : undefined}>
              <View style={s.diaCaixa}>
                {l.dia === 'Hoje'
                  ? <View style={[s.hojePilula, { backgroundColor: cor }]}><Text style={s.hojeTxt}>Hoje</Text></View>
                  : <Text style={s.dia} numberOfLines={1}>{l.dia}</Text>}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.nome} numberOfLines={1}>{l.titulo}</Text>
                {!!l.hora && <Text style={s.hora}>{l.hora}{l.festaId ? ' · festa' : ''}</Text>}
              </View>
              {!!l.festaId && <Feather name="chevron-right" size={16} color="rgba(255,255,255,0.4)" />}
            </TouchableOpacity>
          ))}
          {linhas.length > 4 && (
            <TouchableOpacity onPress={() => setTodas((v) => !v)} style={s.verMais} accessibilityRole="button">
              <Text style={[s.verMaisTxt, { color: cor }]}>{todas ? 'Mostrar menos' : `Ver a semana toda (${linhas.length})`}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  titulo: { ...TITULO_SECAO, marginBottom: 12 },
  cartazLinha: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#1C1530', borderRadius: 18, padding: 12 },
  cartazMini: { width: 52, height: 65, borderRadius: 10, overflow: 'hidden', backgroundColor: '#0B0B0E' },
  flyerCartao: { width: 124, alignSelf: 'flex-start' },
  flyer: { width: 124, height: 155, borderRadius: 18, overflow: 'hidden', backgroundColor: '#0B0B0E' },
  mais: { position: 'absolute', right: 8, bottom: 8, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.65)', alignItems: 'center', justifyContent: 'center' },
  flyerRotulo: { fontSize: 12, fontWeight: '800', letterSpacing: 0.4, marginTop: 8 },
  flyerNome: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', lineHeight: 19, marginTop: 2 },
  acoes: { flexDirection: 'row', gap: 6, marginTop: 8 },
  redondo: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  acao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 30, paddingHorizontal: 6, borderRadius: 15, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  acaoTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  card: { backgroundColor: '#1C1530', borderColor: '#1C1530', borderWidth: 1, borderRadius: 18, paddingHorizontal: 14 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  linhaBorda: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.08)' },
  diaCaixa: { width: 74 },
  dia: { color: '#B8B0C8', fontSize: 13, fontWeight: '700' },
  hojePilula: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  hojeTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  nome: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  hora: { color: 'rgba(255,255,255,0.55)', fontSize: 12.5, marginTop: 1 },
  verMais: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.08)' },
  verMaisTxt: { fontSize: 14, fontWeight: '700' },
  modalFundo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  modalImg: { width: '100%', aspectRatio: 4 / 5 },
  modalFechar: { color: 'rgba(255,255,255,0.6)', fontSize: 13, marginTop: 14 },
});
