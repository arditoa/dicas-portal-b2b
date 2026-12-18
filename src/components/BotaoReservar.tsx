// 17/12/2026 — Botão "Reservar" do cartão de um dia (página da casa e Eventos › Nos bares).
// Pelo app: abre a reserva já no dia. Pelo WhatsApp: abre a conversa com a mensagem do dia.
// Já reservado: "Reservado ✓" (confirmada) ou "Aguardando"; o toque abre a reserva daquele dia.
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { registrarCliqueWhatsapp } from '../lib/analytics';
import { CfgReserva, StatusReserva } from '../lib/reservaDia';
import { abrirWhatsApp } from '../utils/abrirWhatsApp';

const diaBonito = (k: string) => new Date(`${k}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '');

export default function BotaoReservar({ localId, data, cfg, status, titulo, cor = '#E1306C' }: {
  localId: string; data: string; cfg: CfgReserva; status?: StatusReserva | null; titulo?: string | null; cor?: string;
}) {
  const router = useRouter();
  const abrir = () => {
    if (cfg.modo === 'app' || status) return router.push({ pathname: `/reserva/${localId}`, params: { dia: data } } as any);
    registrarCliqueWhatsapp(localId);
    void abrirWhatsApp(cfg.whatsapp, `Oi! Vi no app Dicas LGBT+ 🏳️‍🌈 e queria reservar para ${diaBonito(data)}${titulo ? ` (${titulo})` : ''}. Somos __ pessoas.`);
  };
  const feito = status === 'confirmada';
  const espera = status === 'aguardando';
  const fundo = feito ? '#2E7D57' : espera ? '#8A6A00' : cor;
  const rotulo = feito ? 'Reservado' : espera ? 'Aguardando' : 'Reservar';
  return (
    <TouchableOpacity style={[s.botao, { backgroundColor: fundo }]} onPress={abrir} accessibilityRole="button"
      accessibilityLabel={feito ? `Reserva confirmada para ${diaBonito(data)}` : espera ? `Reserva aguardando a casa, ${diaBonito(data)}` : `Reservar para ${diaBonito(data)}${cfg.modo === 'whatsapp' ? ', pelo WhatsApp' : ''}`}>
      {feito ? <Feather name="check" size={13} color="#FFF" />
        : espera ? <Feather name="clock" size={13} color="#FFF" />
        : cfg.modo === 'whatsapp' ? <Feather name="message-circle" size={13} color="#FFF" />
        : <Feather name="calendar" size={13} color="#FFF" />}
      <Text style={s.txt} numberOfLines={1}>{rotulo}</Text>
    </TouchableOpacity>
  );
}

/** Mesmo espaço do botão, para os cartões da mesma fileira ficarem com a mesma altura. */
export const EspacoReservar = () => <View style={s.espaco} />;

const s = StyleSheet.create({
  botao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, height: 30, borderRadius: 15, marginTop: 6, paddingHorizontal: 8 },
  txt: { color: '#FFF', fontSize: 12.5, fontWeight: '800' },
  espaco: { height: 30, marginTop: 6 },
});
