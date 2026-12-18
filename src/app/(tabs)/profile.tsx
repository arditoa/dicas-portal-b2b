import { Feather, Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import BotaoPrincipal from '../../components/publico/BotaoPrincipal';
import { CampoSenha } from '../../components/CampoSenha';
import { abrirNoApp } from '../../lib/abrirNoApp';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  LayoutAnimation,
  Linking,
  Pressable,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient as SvgGrad, Rect, Stop } from 'react-native-svg';
import { useAuth } from '../../lib/authContext';
import { LINK_APP, WHATSAPP_DICAS } from '../../constants/links';
import { abrirWhatsApp } from '../../utils/abrirWhatsApp';
import ContaAtividade from '../../components/ContaAtividade';
import MeusProximos from '../../components/MeusProximos';
import PresentesAniversario from '../../components/PresentesAniversario';
import { PassoGostos, PassoSobreVoce, aplicarPendente, guardarPendente, salvarExtras } from '../../components/CadastroExtras';
import { EXTRAS_VAZIO, ExtrasCadastro } from '../../lib/perfilOpcoes';
import FundoCaixaDegrade from '../../components/FundoCaixaDegrade';
import { IDIOMAS, useI18n } from '../../lib/i18n';

// Site institucional (landing-dicaslgbt) — política e termos ficam lá e
// precisam estar acessíveis DENTRO do app (App Store 5.1.1(i)).
const URL_SITE = 'https://www.dicaslgbt.com.br';
import { supabase } from '../../lib/supabase';
import { traduzErroAuth } from '../../lib/erroAuth';
import { ehContaWhatsApp, emailDeLogin, pareceWhatsApp } from '../../lib/parceiroAuth';
import { useModoParceiro } from '../../lib/modoParceiro';
import CartaoEquipeDicas from '../../components/CartaoEquipeDicas';
import { carregarFotoPerfil } from '../../components/PerfilFotoStatus';
import BotoesSociais from '../../components/publico/BotoesSociais';
import Botao, { BOTAO } from '../../components/ui/Botao';
import { useContaAdmin } from '../../lib/admin';
import EntradaEquipe from '../../components/EntradaEquipe';
import { beneficiosJaVistos, contarLigados, lerBeneficios } from '../../lib/beneficios';
import CabecalhoAba from '../../components/CabecalhoAba';
import { useRastrearTela } from '../../lib/usoTelas';
import { TITULO_SECAO } from '../../constants/theme';

const COLORS = {
  background: '#0B0B0E',
  card: '#161520',
  border: '#232230',
  textPrimary: '#FFFFFF',
  textSecondary: '#A0A0B2',
  textMuted: '#626274',
  pink: '#E1306C',
  purple: '#7E57C2',
  safeSpace: '#4CAF7D',
  gold: '#FFD54F',
  danger: '#FF5252',
};


// Rodada 141 — telefone e nascimento legíveis na Conta: (11) 98888-3223 e 12/06/1987.
function formatarTelefoneConta(t?: string | null): string {
  const d = (t || '').replace(/\D/g, '');
  if (!d) return 'WhatsApp não informado';
  const n = d.length > 11 && d.startsWith('55') ? d.slice(2) : d;
  if (n.length === 11) return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
  if (n.length === 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`;
  return t as string;
}
function formatarDataConta(d?: string | null): string {
  if (!d) return 'Nascimento não informado';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : d;
}

// 12/12/2026 (Andrea): grupos da Conta que abrem e fecham, para a tela ficar limpa. O título vira um botão com seta;
// fechado, mostra um resumo curto à direita. A escolha fica guardada no aparelho.
// 12/12/2026 — mesma cor do ícone de maleta do cartão "Para o seu negócio"
const COR_MODO_PARCEIRO = '#D0206F';

function GrupoRecolhivel({ chave, titulo, resumo, icone, cor, abertoInicial = true, children }: { chave: string; titulo: string; resumo?: string; icone: string; cor: string; abertoInicial?: boolean; children: React.ReactNode }) {
  const [aberto, setAberto] = useState(abertoInicial);
  useEffect(() => {
    AsyncStorage.getItem(`conta:grupo:${chave}`).then((v) => { if (v === '1') setAberto(true); else if (v === '0') setAberto(false); }).catch(() => {});
  }, [chave]);
  const alternar = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setAberto((v) => {
      AsyncStorage.setItem(`conta:grupo:${chave}`, v ? '0' : '1').catch(() => {});
      return !v;
    });
  };
  // 12/12/2026 — cabeçalho em cartão com a cor do grupo (fofo): ícone, título e, fechado, uma linha de resumo.
  return (
    <>
      <Pressable
        onPress={alternar}
        style={({ pressed }) => [styles.grupoCabeca, { backgroundColor: `${cor}24`, borderColor: `${cor}55` }, aberto && { marginBottom: 10 }, pressed && { opacity: 0.8 }]}
        accessibilityRole="button"
        accessibilityState={{ expanded: aberto }}
        accessibilityLabel={`${titulo}, ${aberto ? 'recolher' : 'expandir'}`}
      >
        <View style={[styles.iconeNovo, { backgroundColor: cor }]}><Feather name={icone as any} size={15} color="#FFF" /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.grupoCabecaTxt} numberOfLines={1}>{titulo}</Text>
          {!aberto && !!resumo && <Text style={styles.grupoResumo} numberOfLines={1}>{resumo}</Text>}
        </View>
        <Feather name={aberto ? 'chevron-up' : 'chevron-down'} size={18} color="#CFC6E4" />
      </Pressable>
      {aberto && children}
    </>
  );
}

export default function ProfileScreen() {
  useRastrearTela('conta');
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { user, session, loading: authLoading, signOut } = useAuth();
  const { t, idioma, proximoIdioma } = useI18n();
  const idiomaAtual = IDIOMAS.find((i) => i.code === idioma) || IDIOMAS[0];
  const { aba } = useLocalSearchParams<{ aba?: string }>();
  // Etapa 6 — sessão anônima é o aparelho da porta: não é conta de cliente (vê o cartão do modo porta).
  const isLogado = !!session && !session.user?.is_anonymous;
  const ehEquipeDicas = useContaAdmin(isLogado ? user?.id : null); // 08/12/2026: grupo TRABALHO
  // Rodada 145 — conta de parceiro criada pelo WhatsApp: mostra o nome do local e o WhatsApp, nunca o e-mail interno.
  const { localAtivo: localParceiro, ehParceiro, definirModo, locais: locaisParceiro } = useModoParceiro();
  const contaWhats = ehContaWhatsApp(user?.email);
  const whatsDaConta = contaWhats ? (user?.email || '').replace(/^parceiro\./, '').replace(/@.*$/, '') : '';
  // Rodada 148 — conta de parceiro (WhatsApp) também é cliente: completa nome e nascimento para usar o app como usuário.
  const [nomeCliente, setNomeCliente] = useState('');
  const [nascCliente, setNascCliente] = useState('');
  const [salvandoCliente, setSalvandoCliente] = useState(false);
  const [isModoCadastro, setIsModoCadastro] = useState(true);

  const [nomeSocial, setNomeSocial] = useState('');
  const [email, setEmail] = useState('');
  const [telefone, setTelefone] = useState('');
  const [dataNascimento, setDataNascimento] = useState('');
  const [senha, setSenha] = useState('');
  const [aceitaLGPD, setAceitaLGPD] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // Erro do login escrito na tela (no navegador a janela de aviso nem sempre aparece).
  const [erroLogin, setErroLogin] = useState<string | null>(null);
  // Cadastro em passos (como a abertura): 1 dados básicos · 2 sobre você · 3 gostos. Os passos 2 e 3 podem ser pulados.
  const [passo, setPasso] = useState<1 | 2 | 3>(1);
  // 10/12/2026 — no Criar conta, o formulário de e-mail só abre ao tocar em "Continuar com e-mail" (tela limpa, 4 opções).
  const [comEmail, setComEmail] = useState(false);
  const formAberto = !isModoCadastro || passo > 1 || comEmail;
  const [extras, setExtras] = useState<ExtrasCadastro>(EXTRAS_VAZIO);

  const [perfil, setPerfil] = useState<{
    display_name: string | null;
    phone: string | null;
    birth_date: string | null;
  } | null>(null);
  // Rodada 148 — faixa do nome: iniciais do nome da pessoa (não do bar) e "desde mês/ano".
  const nomeConta =
    contaWhats && (!perfil?.display_name || perfil.display_name.startsWith('parceiro.') || perfil.display_name === 'Usuário Dicas LGBT+')
      ? localParceiro?.nome || 'Conta de parceiro'
      : perfil?.display_name || 'Sem nome cadastrado';
  const iniciaisConta = (() => {
    const partes = nomeConta.trim().split(/\s+/).filter((p) => /[A-Za-zÀ-ÿ]/.test(p));
    const ini = partes.length > 1 ? partes[0][0] + partes[partes.length - 1][0] : (partes[0] || 'US').slice(0, 2);
    return ini.toUpperCase();
  })();
  const desdeConta = user?.created_at
    ? new Date(user.created_at).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }).replace('.', '').replace(' de ', '/')
    : '';
  // 12/12/2026 — foto da pessoa no círculo do topo (a mesma do Meu perfil); iniciais só sem foto.
  const [fotoConta, setFotoConta] = useState<string | null>(null);
  useFocusEffect(useCallback(() => {
    if (!user?.id || session?.user?.is_anonymous) { setFotoConta(null); return; }
    let vivo = true;
    void carregarFotoPerfil(user.id).then((u) => { if (vivo) setFotoConta(u); }).catch(() => {});
    return () => { vivo = false; };
  }, [user?.id, session?.user?.is_anonymous]));
  const [totalSalvos, setTotalSalvos] = useState(0);
  const [totalCupons, setTotalCupons] = useState(0);
  // dez/2026 (B5) — "Meus dados compartilhados · N de 4"
  const [qtdBeneficios, setQtdBeneficios] = useState(0);
  useFocusEffect(useCallback(() => {
    if (!user?.id || session?.user?.is_anonymous) return;
    void lerBeneficios(user.id).then((e) => setQtdBeneficios(contarLigados(e))).catch(() => {});
  }, [user?.id, session?.user?.is_anonymous]));
  // Cadastro com confirmação por e-mail: a tela de benefícios abre uma vez no primeiro login (conta de até 7 dias).
  useEffect(() => {
    if (!user?.id || session?.user?.is_anonymous || !user.created_at) return;
    if (Date.now() - new Date(user.created_at).getTime() > 7 * 864e5) return;
    // 10/12/2026 — login com Apple/Google/Facebook não traz data de nascimento: completa antes dos benefícios.
    void supabase.from('profiles').select('birth_date').eq('id', user.id).maybeSingle().then(({ data }) => {
      if (data && !(data as any).birth_date) { router.push('/completar-perfil' as any); return; }
      void beneficiosJaVistos(user.id).then((visto) => { if (!visto) router.push('/beneficios' as any); });
    });
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Formata enquanto digita: o teclado é numérico (nunca deveria ter barra
  // pra digitar) mas o campo pede DD/MM/AAAA -- sem isso, quem digitasse só
  // números nunca conseguia bater 3 partes separadas por "/" e o cadastro
  // travava com "Informe a data de nascimento no formato DD/MM/AAAA" sem
  // nenhum jeito de corrigir. Insere as barras automaticamente conforme os
  // números são digitados (mesmo padrão de "01/02/2000").
  const formatarDataNascimento = (texto: string): string => {
    const digitos = texto.replace(/\D/g, '').slice(0, 8);
    const dia = digitos.slice(0, 2);
    const mes = digitos.slice(2, 4);
    const ano = digitos.slice(4, 8);
    if (digitos.length <= 2) return dia;
    if (digitos.length <= 4) return `${dia}/${mes}`;
    return `${dia}/${mes}/${ano}`;
  };

  // DD/MM/AAAA -> AAAA-MM-DD (o formato que o Postgres espera)
  const paraDataISO = (dataBr: string): string | null => {
    const partes = dataBr.trim().split('/');
    if (partes.length !== 3) return null;
    const [dia, mes, ano] = partes;
    if (!dia || !mes || !ano || ano.length !== 4) return null;
    const iso = `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return null;
    return iso;
  };

  // Espelha a constraint birth_date_18_mais do banco, só pra dar um erro
  // amigável em vez do usuário ver um erro cru do Postgres.
  const temMaisDe18 = (dataISO: string): boolean => {
    const nascimento = new Date(dataISO);
    const limite = new Date();
    limite.setFullYear(limite.getFullYear() - 18);
    return nascimento <= limite;
  };

  // useFocusEffect: a aba Conta fica montada; sem isso o contador de "Locais salvos" só atualizava ao reabrir o app.
  useFocusEffect(useCallback(() => {
    if (!user?.id) {
      setPerfil(null);
      setTotalSalvos(0);
      setTotalCupons(0);
      return;
    }

    let ativo = true;

    (async () => {
      const [perfilRes, salvosRes, cuponsRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('display_name, phone, birth_date')
          .eq('id', user.id)
          .single(),
        supabase
          .from('favoritos_locais')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', user.id),
        supabase
          .from('cupons_resgatados')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', user.id),
      ]);

      if (!ativo) return;

      if (!perfilRes.error) setPerfil(perfilRes.data as any);
      if (!salvosRes.error) setTotalSalvos(salvosRes.count ?? 0);
      if (!cuponsRes.error) setTotalCupons(cuponsRes.count ?? 0);
    })();

    return () => {
      ativo = false;
    };
  }, [user?.id]));

  useEffect(() => {
    if (user?.id) aplicarPendente(user.id).catch(() => {});
  }, [user?.id]);

  // Valida o passo 1; devolve a data ISO se estiver tudo certo.
  const validarBasico = (): string | null => {
    // 03/12/2026 (Apple 5.1.1(ii)): telefone é opcional; nascimento continua obrigatório (app 18+).
    if (!nomeSocial || !email || !dataNascimento || !senha) {
      Alert.alert('Campos obrigatórios', 'Por favor, preencha todos os campos.');
      return null;
    }
    if (!aceitaLGPD) {
      Alert.alert('LGPD', 'Autorize o uso dos dados para continuar.');
      return null;
    }
    const dataISO = paraDataISO(dataNascimento);
    if (!dataISO) {
      Alert.alert('Data inválida', 'Informe a data de nascimento no formato DD/MM/AAAA.');
      return null;
    }
    if (!temMaisDe18(dataISO)) {
      Alert.alert('Idade mínima', 'Você precisa ter 18 anos ou mais para criar uma conta.');
      return null;
    }
    return dataISO;
  };

  const handleCadastrar = async () => {
    const dataISO = validarBasico();
    if (!dataISO) {
      setPasso(1);
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password: senha,
        options: {
          data: {
            full_name: nomeSocial,
            social_name: nomeSocial,
            phone: telefone.trim() || null,
            birth_date: dataISO,
          },
        },
      });

      if (error) throw error;

      if (data.session) {
        const novoId = data.session.user.id;
        salvarExtras(novoId, extras).catch(() => {});
        // dez/2026 (B5) — logo depois do cadastro abre UMA vez "Benefícios em 1 toque" (nada vem ligado antes do toque).
        // Os avisos de festas, lembretes e novidades continuam em Conta › Notificações.
        router.push('/beneficios' as any);
      } else {
        guardarPendente(extras).catch(() => {});
        Alert.alert(
          'Quase lá!',
          'Enviamos um e-mail de confirmação. Confirme para poder entrar na sua conta.'
        );
      }
    } catch (err: any) {
      Alert.alert('Não foi possível criar a conta', traduzErroAuth(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEntrar = async () => {
    setErroLogin(null);
    if (!email || !senha) {
      setErroLogin('Informe e-mail (ou WhatsApp, se você é parceiro) e senha.');
      Alert.alert('Atenção', 'Informe e-mail (ou WhatsApp, se você é parceiro) e senha.');
      return;
    }

    // Rodada 145 — parceiro entra com WhatsApp + senha, igual ao portal (e-mail interno calculado do número).
    const viaWhatsApp = pareceWhatsApp(email);
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: emailDeLogin(email), password: senha });
      if (error) throw error;
    } catch (err: any) {
      const msg = traduzErroAuth(err);
      const texto = viaWhatsApp && msg === 'E-mail ou senha incorretos.'
        ? 'WhatsApp ou senha incorretos. Confira o número com DDD. Se for o primeiro acesso, use a senha que a equipe Dicas enviou.'
        : msg;
      setErroLogin(texto);
      Alert.alert('Não foi possível entrar', texto);
    } finally {
      setSubmitting(false);
    }
  };

  // Recuperação de senha: manda o e-mail com o link para a página
  // dicaslgbt.com.br/redefinir-senha. A resposta é sempre a mesma, exista ou
  // não conta com esse e-mail, para não revelar quem tem cadastro.
  const handleEsqueciSenha = async () => {
    const alvo = email.trim();
    // Conta de parceiro por WhatsApp não tem caixa de e-mail: a equipe gera uma senha nova.
    if (pareceWhatsApp(alvo)) {
      Alert.alert(
        'Esqueci minha senha',
        'Quem entra com WhatsApp recebe uma senha nova da equipe Dicas. Chame a equipe no WhatsApp pelo botão "Indicar parceiro" aqui na Conta, ou fale com quem te enviou o acesso.'
      );
      return;
    }
    if (!alvo) {
      Alert.alert('Esqueci minha senha', 'Digite seu e-mail no campo acima e toque em "Esqueci minha senha" de novo.');
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(alvo, {
        redirectTo: `${URL_SITE}/redefinir-senha`,
      });
      if (error && (error.status === 429 || /rate limit|security purposes/i.test(error.message || ''))) {
        throw error;
      }
      Alert.alert(
        'Verifique seu e-mail',
        'Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha. Olhe também a caixa de spam.'
      );
    } catch (err: any) {
      Alert.alert('Não foi possível enviar', traduzErroAuth(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
    setIsModoCadastro(false);
  };

  const handleIndicarAmigos = async () => {
    const mensagemEngajadora = 
      '🌈 Olá! Acabei de encontrar o Dicas LGBT+, um app pra descobrir bares, festas, restaurantes, hospedagens e espaços seguros e acolhedores na cidade.\n\n' +
      `Bora conferir e escolher o nosso próximo rolê juntos? Baixe agora: ${LINK_APP}`;

    try {
      await Share.share({
        message: mensagemEngajadora,
        title: 'Convite · Dicas LGBT+',
      });
    } catch (e) {
      Alert.alert('Erro', 'Não foi possível compartilhar no momento.');
    }
  };

  // 12/12/2026 — link universal do WhatsApp (antes whatsapp:// falhava no iPhone)
  const handleIndicarParceiroWhatsApp = () => abrirWhatsApp(WHATSAPP_DICAS, 'Olá! Quero indicar um parceiro/espaço para o Dicas LGBT+:');

  // App Store 5.1.1(v): a exclusão acontece de verdade, aqui dentro do app
  // (RPC excluir_minha_conta, migration 035 — apaga avaliações, perfil e o
  // login). Só se a função ainda não existir no banco cai no fluxo antigo
  // de pedido manual (solicitacoes_exclusao_conta), pra nunca travar a pessoa.
  const handleExcluirConta = () => {
    Alert.alert(
      'Excluir conta',
      'Isso apaga sua conta, seus favoritos, cupons, check-ins e avaliações de forma permanente. Não dá pra desfazer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: async () => {
            try {
              const { error: rpcError } = await supabase.rpc('excluir_minha_conta');
              if (rpcError) {
                const { error } = await supabase.from('solicitacoes_exclusao_conta').insert({
                  email: user?.email || email,
                  telefone: perfil?.phone || telefone || null,
                  motivo: 'Solicitado pelo app (Conta > Excluir conta) — RPC indisponível: ' + rpcError.message,
                });
                if (error) throw error;
                await handleLogout();
                Alert.alert('Pedido registrado', 'Recebemos sua solicitação e sua conta será apagada em até 48 horas.');
                return;
              }
              await handleLogout();
              Alert.alert('Conta excluída', 'Sua conta e seus dados foram apagados.');
            } catch (err: any) {
              Alert.alert('Não foi possível excluir agora', err?.message || 'Tente novamente em alguns instantes.');
            }
          },
        },
      ]
    );
  };

  const handleCliqueExigente = (rota: string) => {
    if (!isLogado) {
      Alert.alert('Acesso Restrito', 'Faça login ou crie sua conta para acessar seus salvos.', [
        { text: 'Agora não', style: 'cancel' },
        { text: 'Entrar / Criar Conta', onPress: () => setIsModoCadastro(true) },
      ]);
      return;
    }
    router.push(rota as any);
  };

  return (
    <View style={styles.container}>
      {/* 09/12/2026 (Andrea, ref. iFood): brilho roxo/rosa no topo da Conta, que some no fundo escuro. */}
      <Svg pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top + 300 }} width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <SvgGrad id="contaTopo" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#A855F7" stopOpacity="0.55" />
            <Stop offset="0.45" stopColor="#FF4FA3" stopOpacity="0.18" />
            <Stop offset="1" stopColor="#FF4FA3" stopOpacity="0" />
          </SvgGrad>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#contaTopo)" />
      </Svg>
      <SafeAreaView style={[styles.safeArea, { paddingTop: insets.top }]}>
        
        {/* dez/2026 (B5) — Conta enxuta: só o título. */}
        {/* 01/12/2026 — cabeçalho único das abas (a área segura já vem do contêiner) */}
        <CabecalhoAba comInsets={false} />

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          
          {authLoading ? (
            <View style={styles.authBox}>
              <ActivityIndicator color={COLORS.pink} />
            </View>
          ) : !isLogado ? (
            <View style={styles.authBox}>
              {/* 08/12/2026: Entrar | Criar conta no topo (antes "Já tem uma conta?" ficava escondido no fim) */}
              {(!isModoCadastro || passo === 1) && (
                <View style={styles.segAuth} accessibilityRole="tablist">
                  {([['entrar', 'Entrar'], ['criar', 'Criar conta']] as const).map(([k, rot]) => {
                    const ativo = (k === 'criar') === isModoCadastro;
                    return (
                      <TouchableOpacity key={k} style={[styles.segAuthBtn, ativo && styles.segAuthAtivo]} disabled={submitting}
                        onPress={() => { setIsModoCadastro(k === 'criar'); setPasso(1); setComEmail(false); }} accessibilityRole="tab" accessibilityState={{ selected: ativo }}>
                        <Text style={[styles.segAuthTxt, ativo && styles.segAuthTxtAtivo]}>{rot}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
              <Text style={styles.authTitle}>
                {isModoCadastro ? 'Criar sua conta' : 'Entrar na sua conta'}
              </Text>
              <Text style={styles.authSub}>
                {isModoCadastro
                  ? (comEmail && passo === 1 ? 'Leva menos de 1 minuto. Os passos 2 e 3 são opcionais.' : 'Salve lugares, resgate cupons e receba indicações da comunidade.')
                  : 'Que bom te ver de novo.'}
              </Text>

              {/* 10/12/2026 — Apple, Google e Facebook (nome, e-mail e foto vêm da conta; o resto em /completar-perfil) */}
              {/* 10/12/2026 (tarde) — Criar conta: 4 opções limpas; o formulário de e-mail só abre ao tocar no 4º botão */}
              {isModoCadastro && passo === 1 && !comEmail && (
                <View style={{ marginTop: 4 }}>
                  <BotoesSociais aoEscolherEmail={() => setComEmail(true)} />
                  <Text style={styles.aceiteSocial}>
                    Ao continuar, você concorda com os{' '}
                    <Text style={styles.link} onPress={() => void abrirNoApp(`${URL_SITE}/termos-de-uso`)}>Termos de Uso</Text>
                    {' '}e a{' '}
                    <Text style={styles.link} onPress={() => void abrirNoApp(`${URL_SITE}/privacidade`)}>Política de Privacidade</Text>.
                  </Text>
                  <TouchableOpacity style={styles.jaTenhoConta} onPress={() => { setIsModoCadastro(false); setPasso(1); }} accessibilityRole="button">
                    <Text style={styles.jaTenhoContaTxt}>Já tem conta? <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Entrar</Text></Text>
                  </TouchableOpacity>
                </View>
              )}
              {!isModoCadastro && <View style={{ marginTop: 4, marginBottom: 4 }}><BotoesSociais /></View>}

              {isModoCadastro && passo === 1 && comEmail && (
                <TouchableOpacity style={styles.voltarOpcoes} onPress={() => setComEmail(false)} accessibilityRole="button" accessibilityLabel="Voltar para Apple, Google e Facebook">
                  <Feather name="chevron-left" size={16} color={COLORS.textSecondary} />
                  <Text style={styles.voltarOpcoesTxt}>Outras formas de cadastro</Text>
                </TouchableOpacity>
              )}

              {isModoCadastro && formAberto && (
                <View style={styles.passosBarra}>
                  {[1, 2, 3].map((n) => (
                    <View key={n} style={[styles.passoTraco, n <= passo && styles.passoTracoAtivo]} />
                  ))}
                  <Text style={styles.passoTxt}>Passo {passo} de 3</Text>
                </View>
              )}

              {isModoCadastro && passo === 2 && <PassoSobreVoce valor={extras} onMudar={setExtras} />}
              {isModoCadastro && passo === 3 && <PassoGostos valor={extras} onMudar={setExtras} />}

              {(!isModoCadastro || (passo === 1 && comEmail)) && (
                <>
              {isModoCadastro && (
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Nome Social *</Text>
                  <View style={styles.inputContainer}>
                    <Feather name="user" size={16} color={COLORS.textMuted} />
                    <TextInput
                      style={styles.input}
                      placeholder="Seu nome ou apelido"
                      placeholderTextColor={COLORS.textMuted}
                      value={nomeSocial}
                      onChangeText={setNomeSocial}
                    />
                  </View>
                </View>
              )}

              <View style={styles.inputGroup}>
                <Text style={styles.label}>{isModoCadastro ? 'E-mail *' : 'E-mail ou WhatsApp *'}</Text>
                <View style={styles.inputContainer}>
                  <Feather name="mail" size={16} color={COLORS.textMuted} />
                  <TextInput
                    style={styles.input}
                    placeholder={isModoCadastro ? 'seuemail@exemplo.com' : 'seuemail@exemplo.com ou (11) 99999-9999'}
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType={isModoCadastro ? 'email-address' : 'default'}
                    autoCapitalize="none"
                    value={email}
                    onChangeText={setEmail}
                  />
                </View>
              </View>

              {isModoCadastro && (
                <>
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>WhatsApp <Text style={{ fontWeight: '400' }}>(opcional)</Text></Text>
                    <View style={styles.inputContainer}>
                      <Feather name="phone" size={16} color={COLORS.textMuted} />
                      <TextInput
                        style={styles.input}
                        placeholder="(11) 99999-9999"
                        placeholderTextColor={COLORS.textMuted}
                        keyboardType="phone-pad"
                        value={telefone}
                        onChangeText={setTelefone}
                      />
                    </View>
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Data de Nascimento *</Text>
                    <View style={styles.inputContainer}>
                      <Feather name="calendar" size={16} color={COLORS.textMuted} />
                      <TextInput
                        style={styles.input}
                        placeholder="DD/MM/AAAA"
                        placeholderTextColor={COLORS.textMuted}
                        keyboardType="numeric"
                        maxLength={10}
                        value={dataNascimento}
                        onChangeText={(texto) => setDataNascimento(formatarDataNascimento(texto))}
                      />
                    </View>
                  </View>
                </>
              )}

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Senha *</Text>
                <View style={styles.inputContainer}>
                  <Feather name="lock" size={16} color={COLORS.textMuted} />
                  <CampoSenha
                    tipo={isModoCadastro ? 'nova' : 'entrar'}
                    estiloCampo={{ flex: 1, alignSelf: 'stretch' }}
                    style={styles.input}
                    corIcone={COLORS.textMuted}
                    placeholder="••••••••"
                    placeholderTextColor={COLORS.textMuted}
                    value={senha}
                    onChangeText={setSenha}
                    accessibilityLabel="Senha"
                  />
                </View>
              </View>

              {isModoCadastro && (
                <>
                  {/* 08/12/2026: aceite curto (estilo iPhone) + explicação dos dados em letra menor, fora da caixa */}
                  <TouchableOpacity
                    style={styles.lgpdBox}
                    activeOpacity={0.8}
                    onPress={() => setAceitaLGPD(!aceitaLGPD)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: aceitaLGPD }}
                    accessibilityLabel="Li e aceito os Termos de Uso e a Política de Privacidade"
                  >
                    <View style={[styles.checkbox, aceitaLGPD && styles.checkboxActive]}>
                      {aceitaLGPD && <Feather name="check" size={12} color="#FFF" />}
                    </View>
                    <Text style={styles.lgpdText}>
                      Li e aceito os{' '}
                      <Text style={styles.link} onPress={() => void abrirNoApp(`${URL_SITE}/termos-de-uso`)}>Termos de Uso</Text>
                      {' '}e a{' '}
                      <Text style={styles.link} onPress={() => void abrirNoApp(`${URL_SITE}/privacidade`)}>Política de Privacidade</Text>.
                    </Text>
                  </TouchableOpacity>
                  <View style={styles.lgpdNota}>
                    <Feather name="lock" size={13} color={COLORS.textMuted} style={{ marginTop: 2 }} />
                    <Text style={styles.lgpdNotaTxt}>
                      A data de nascimento confirma que você tem 18+. O WhatsApp é opcional, para avisos e ofertas da comunidade. Nada disso aparece para outras pessoas, e você apaga quando quiser em Conta.
                    </Text>
                  </View>
                </>
              )}

                </>
              )}

              {/* 03/12/2026 — mesmo modelo do botão "Fazer check-in" (BotaoPrincipal) */}
              {/* 10/12/2026 — botão no mesmo desenho dos botões Apple/Google/Facebook (52 de altura, raio 14, texto 16/600) */}
              {formAberto && (
                <>
                  <View style={{ marginTop: 12 }}>
                    <Botao
                      titulo={!isModoCadastro ? 'Entrar' : passo === 3 ? 'Criar minha conta' : 'Continuar'}
                      carregando={submitting}
                      onPress={() => {
                        if (!isModoCadastro) return handleEntrar();
                        if (passo === 1) { if (validarBasico()) setPasso(2); return; }
                        if (passo === 2) return setPasso(3);
                        return handleCadastrar();
                      }}
                    />
                  </View>
                  {isModoCadastro && passo < 3 && (
                    <Text style={styles.botaoFormDica}>{passo === 1 ? 'Próximo: como você se identifica (opcional)' : 'Próximo: seus gostos (opcional)'}</Text>
                  )}
                </>
              )}

              {isModoCadastro && passo > 1 && (
                <View style={styles.passosLinks}>
                  <Botao variante="terciario" tamanho="medio" larguraTotal={false} titulo="Voltar" desabilitado={submitting} onPress={() => setPasso((passo - 1) as 1 | 2)} />
                  <Botao
                    variante="terciario" tamanho="medio" larguraTotal={false}
                    titulo={passo === 2 ? 'Pular' : 'Pular e criar conta'}
                    desabilitado={submitting}
                    onPress={() => {
                      if (passo === 2) { setExtras({ ...extras, orientacao: undefined, identidade: undefined, pronomes: undefined, status: undefined, consentimento: false }); setPasso(3); }
                      else { setExtras({ ...extras, gostos: { musica: [], experiencia: [], publico: [] } }); handleCadastrar(); }
                    }}
                  />
                </View>
              )}

              {!isModoCadastro && !!erroLogin && (
                <View style={{ marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: 'rgba(239,68,68,0.12)', borderWidth: 1, borderColor: 'rgba(239,68,68,0.5)' }} accessibilityRole="alert">
                  <Text style={{ color: '#FCA5A5', fontSize: 14, fontWeight: '600', lineHeight: 20 }}>{erroLogin}</Text>
                </View>
              )}

              {!isModoCadastro && (
                <View style={{ marginTop: 4, alignItems: 'center' }}>
                  <Botao variante="terciario" tamanho="medio" larguraTotal={false} titulo="Esqueci minha senha" desabilitado={submitting} onPress={handleEsqueciSenha} />
                </View>
              )}

            </View>
          ) : (
            <>
              {/* dez/2026 (B5) — Conta enxuta. Cartão do perfil: o resto (status, nascimento, gostos, bairro) fica lá dentro. */}
              <Pressable
                style={({ pressed }) => [styles.perfilCartao, pressed && { opacity: 0.85 }]}
                onPress={() => router.push((perfil !== null && !perfil?.birth_date ? '/completar-perfil' : '/meu-perfil') as any)}
                accessibilityRole="button"
                accessibilityLabel={`${nomeConta}. Ver e editar meu perfil`}
              >
                <View style={styles.perfilAvatar}>
                  {fotoConta ? (
                    <Image source={{ uri: fotoConta }} style={styles.perfilFoto} onError={() => setFotoConta(null)} accessibilityIgnoresInvertColors />
                  ) : (
                    <>
                      <FundoCaixaDegrade id="conta-avatar" cores={['#A855F7', '#FF4FA3']} />
                      <Text style={styles.perfilIniciais}>{iniciaisConta}</Text>
                    </>
                  )}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.perfilNome} numberOfLines={1}>{nomeConta}</Text>
                  <Text style={styles.perfilSub} numberOfLines={1}>
                    {perfil !== null && !perfil?.birth_date ? t('conta.completePerfil') : t('conta.verPerfil')}
                  </Text>
                </View>
              </Pressable>

              {/* 02/12/2026: o cartão "<casa> · Abrir Modo Parceiro" desceu para o fim da Conta */}

              {/* 4 atalhos */}
              <View style={styles.atalhos}>
                {[
                  { rota: '/ingressos', icone: 'credit-card', cor: '#FF4FA3', txt: t('conta.ingressos') },
                  { rota: '/minhas-reservas', icone: 'calendar', cor: '#34D399', txt: t('conta.reservas') },
                  { rota: '/coupons', icone: 'tag', cor: '#F59E0B', txt: totalCupons ? `${t('conta.cupons')} · ${totalCupons}` : t('conta.cupons') },
                  { rota: '/favorites', icone: 'heart', cor: '#A855F7', txt: totalSalvos ? `${t('conta.salvos')} · ${totalSalvos}` : t('conta.salvos') },
                ].map((a) => (
                  <Pressable key={a.rota} style={({ pressed }) => [styles.atalho, pressed && { opacity: 0.8 }]} onPress={() => handleCliqueExigente(a.rota)} accessibilityRole="button" accessibilityLabel={a.txt}>
                    <Feather name={a.icone as any} size={22} color={a.cor} />
                    <Text style={styles.atalhoTxt} numberOfLines={1} adjustsFontSizeToFit>{a.txt}</Text>
                  </Pressable>
                ))}
              </View>

              {/* Só aparecem quando há algo: presente de aniversário das casas e os próximos programas (QR da Lista VIP) */}
              <PresentesAniversario />
              <MeusProximos userId={user?.id ?? null} />
            </>
          )}

          {/* Etapa 6 — no aparelho da porta (sessão anônima) o cartão do modo porta fica no topo */}
          {!!session?.user?.is_anonymous && <EntradaEquipe />}

          {/* Privacidade e segurança */}
          <GrupoRecolhivel chave="privacidade" titulo={t('conta.grpPrivacidade')} icone="shield" cor="#3B82F6" resumo={isLogado ? t('conta.grpPrivacidadeResumo') : t('conta.chegueiBem')} abertoInicial={false}>
          <View style={styles.grupoNovo}>
            {[
              ...(isLogado ? [{ rota: '/beneficios', icone: 'shield', cor: '#3B82F6', txt: t('conta.dadosCompartilhados'), det: t('conta.nDe4', { n: String(qtdBeneficios) }) }] : []),
              { rota: '/seguranca', icone: 'home', cor: '#34C759', txt: t('conta.chegueiBem'), det: '' },
              ...(isLogado ? [
                { rota: '/memorias', icone: 'camera', cor: '#FF4FA3', txt: t('conta.memorias'), det: '' },
                // 03/12/2026 — o que a pessoa publicou e denunciou, fácil de achar
                { rota: '/minhas-avaliacoes', icone: 'star', cor: '#F5C451', txt: t('conta.avaliacoes'), det: '' },
                { rota: '/minhas-denuncias', icone: 'flag', cor: '#E5484D', txt: t('conta.denuncias'), det: '' },
                // 03/12/2026 (Apple 1.2 e 5.1.1(v)): pessoas bloqueadas e excluir conta, fáceis de achar.
                { rota: '/bloqueados', icone: 'slash', cor: '#8E8E93', txt: t('conta.bloqueados'), det: '' },
                { rota: '/excluir-conta', icone: 'trash-2', cor: '#FF3B30', txt: t('conta.excluir'), det: '', perigo: true },
                // 02/12/2026: "Onde você mora" saiu daqui — fica no perfil (Ver e editar meu perfil), com o consentimento do bairro
              ] : []),
            ].map((l, i, arr) => (
              <Pressable key={l.rota} style={({ pressed }) => [styles.linhaNova, i < arr.length - 1 && styles.linhaNovaBorda, pressed && { backgroundColor: '#2A2142' }]} onPress={() => router.push(l.rota as any)} accessibilityRole="button" accessibilityLabel={l.det ? `${l.txt}, ${l.det}` : l.txt}>
                <View style={[styles.iconeNovo, { backgroundColor: l.cor }]}><Feather name={l.icone as any} size={15} color="#FFF" /></View>
                <Text style={[styles.linhaNovaTxt, (l as { perigo?: boolean }).perigo && { color: '#FF6B6B', fontWeight: '600' }]}>{l.txt}</Text>
                {!!l.det && <Text style={styles.linhaNovaDet}>{l.det}</Text>}
                <Feather name="chevron-right" size={16} color="#8E86A3" />
              </Pressable>
            ))}
          </View>
          </GrupoRecolhivel>

          {/* 08/12/2026 — TRABALHO: só para quem é de casa parceira ou da equipe Dicas (estilo Ajustes do iPhone) */}
          {isLogado && ((ehParceiro && localParceiro) || ehEquipeDicas) && (
            <>
              <GrupoRecolhivel chave="trabalho" titulo={t('conta.grpTrabalho')} icone="briefcase" cor="#14B8A6" resumo={t('conta.grpTrabalhoResumo')}>
                {/* 12/12/2026 — Modo Parceiro no mesmo cartão de Privacidade, Trabalho e App: ícone em quadrado,
                    título em negrito, nome da casa como subtítulo, borda e fundo suaves na cor do modo, seta. */}
                {ehParceiro && localParceiro && (
                  <Pressable
                    style={({ pressed }) => [styles.grupoCabeca, { marginTop: 0, backgroundColor: `${COR_MODO_PARCEIRO}24`, borderColor: `${COR_MODO_PARCEIRO}55` }, ehEquipeDicas && { marginBottom: 10 }, pressed && { opacity: 0.8 }]}
                    onPress={() => { definirModo('parceiro'); router.push('/parceiro' as any); }}
                    accessibilityRole="button"
                    accessibilityLabel={`${t('conta.modoParceiro')}, ${localParceiro.nome}`}
                  >
                    <View style={[styles.iconeNovo, { backgroundColor: COR_MODO_PARCEIRO }]}><Feather name="briefcase" size={15} color="#FFF" /></View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.grupoCabecaTxt} numberOfLines={1}>{t('conta.modoParceiro')}</Text>
                      <Text style={styles.grupoResumo} numberOfLines={1}>{localParceiro.nome}{(locaisParceiro?.length || 0) > 1 ? ` +${locaisParceiro.length - 1}` : ''}</Text>
                    </View>
                    <Feather name="chevron-right" size={18} color="#CFC6E4" />
                  </Pressable>
                )}
                {ehEquipeDicas && <View style={styles.grupoNovo}><CartaoEquipeDicas naLista /></View>}
              </GrupoRecolhivel>
            </>
          )}

          {/* App */}
          <GrupoRecolhivel chave="app" titulo={t('conta.grpApp')} icone="smartphone" cor="#8B5CF6" resumo={t('conta.grpAppResumo')}>
          <View style={styles.grupoNovo}>
            {[
              // 02/12/2026 — Modo Parceiro como linha do grupo App (antes era um cartão branco grande)
              // 08/12/2026: Modo Parceiro e Modo equipe foram para o grupo TRABALHO, acima
              // 03/12/2026: "Entrar em outra casa com código" saiu daqui — a entrada de equipe fica só no rodapé (Acesso da equipe)
              ...(isLogado ? [{ chave: 'notif', icone: 'bell', cor: '#FF3B30', txt: t('conta.notificacoes'), det: '', onPress: () => router.push('/notificacoes') }] : []),
              { chave: 'idioma', icone: 'globe', cor: '#8E8E93', txt: t('conta.idioma'), det: idiomaAtual.nome, onPress: proximoIdioma },
              { chave: 'ajuda', icone: 'help-circle', cor: '#5E5CE6', txt: t('conta.ajuda'), det: '', onPress: () => router.push('/ajuda-app' as any) },
            ].map((l, i, arr) => (
              <Pressable key={l.chave} style={({ pressed }) => [styles.linhaNova, i < arr.length - 1 && styles.linhaNovaBorda, pressed && { backgroundColor: '#2A2142' }]} onPress={l.onPress} accessibilityRole="button" accessibilityLabel={l.det ? `${l.txt}, ${l.det}` : l.txt}>
                <View style={[styles.iconeNovo, { backgroundColor: l.cor }]}><Feather name={l.icone as any} size={15} color="#FFF" /></View>
                <Text style={styles.linhaNovaTxt}>{l.txt}</Text>
                {!!l.det && <Text style={styles.linhaNovaDet}>{l.det}</Text>}
                <Feather name="chevron-right" size={16} color="#8E86A3" />
              </Pressable>
            ))}
          </View>
          </GrupoRecolhivel>

          {/* Caixa de entrada (comunicados) e últimas ações — o atalho de avisos da Home pode abrir aqui (?aba=inbox) */}
          {isLogado && <View style={{ marginTop: 24 }}><ContaAtividade userId={user?.id ?? null} abaInicial={aba === 'inbox' ? 'inbox' : undefined} /></View>}

          {/* 03/12/2026: a seção "Trabalha em uma casa parceira?" saiu da Conta (confundia clientes).
              Quem é de equipe entra pelo link discreto do rodapé, que abre /acesso-equipe. */}

          {/* 11/12/2026 — ordem do rodapé: negócio (cartão igual aos outros grupos) → Sair → links legais, pequenos e no fim */}
          {!session?.user?.is_anonymous && (
            <>
              <Text style={styles.grupoTituloNovo}>{t('conta.seuNegocio')}</Text>
              {/* 18/12/2026 (Andrea): mesmo formato dos cartões de cima (Privacidade, App), na cor rosa */}
              <Pressable style={({ pressed }) => [styles.grupoCabeca, { backgroundColor: '#D0206F24', borderColor: '#D0206F55' }, pressed && { opacity: 0.8 }]} onPress={() => router.push('/acesso-equipe' as any)} accessibilityRole="link" accessibilityLabel={`${t('conta.negocioTit')} ${t('conta.negocioSub')}`}>
                <View style={[styles.iconeNovo, { backgroundColor: '#D0206F' }]}><Feather name="briefcase" size={15} color="#FFF" /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.grupoCabecaTxt} numberOfLines={1}>{t('conta.negocioTit')}</Text>
                  <Text style={styles.grupoResumo} numberOfLines={1}>{t('conta.negocioSub')}</Text>
                </View>
                <Feather name="chevron-right" size={18} color="#CFC6E4" />
              </Pressable>
            </>
          )}
          {isLogado && (
            <Pressable onPress={handleLogout} accessibilityRole="button" style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 20 }}>
              <Text style={{ color: '#FF6B81', fontSize: 15, fontWeight: '600' }}>{t('conta.sair')}</Text>
            </Pressable>
          )}
          <View style={styles.rodapeLegal}>
            <Pressable onPress={() => void abrirNoApp(`${URL_SITE}/privacidade`)} accessibilityRole="link" hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}>
              <Text style={styles.rodapeLegalTxt}>{t('conta.privacidade')}</Text>
            </Pressable>
            <Text style={styles.rodapeLegalTxt}>·</Text>
            <Pressable onPress={() => void abrirNoApp(`${URL_SITE}/termos-de-uso`)} accessibilityRole="link" hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}>
              <Text style={styles.rodapeLegalTxt}>{t('conta.termos')}</Text>
            </Pressable>
          </View>

        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  // dez/2026 (B5) — Conta enxuta (cores do app do público)
  contaTitulo: { color: '#FFFFFF', fontSize: 32, lineHeight: 38, fontWeight: '800', paddingHorizontal: 18, paddingTop: 8, paddingBottom: 10 },
  // 09/12/2026 (ref. iFood): perfil solto sobre o brilho do topo, avatar maior com aro e link rosa embaixo do nome.
  perfilCartao: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 2, paddingTop: 8, paddingBottom: 14 },
  perfilAvatar: { width: 56, height: 56, borderRadius: 28, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: 'rgba(255,255,255,0.9)' },
  perfilIniciais: { color: '#FFFFFF', fontSize: 19, fontWeight: '700' },
  perfilFoto: { width: '100%', height: '100%' },
  perfilNome: { color: '#FFFFFF', fontSize: 20, fontWeight: '700' },
  perfilSub: { color: '#FF4FA3', fontSize: 14, fontWeight: '500', marginTop: 2 },
  atalhos: { flexDirection: 'row', gap: 8, marginTop: 12 },
  atalho: { flex: 1, height: 74, borderRadius: 18, backgroundColor: '#1C1530', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 4 },
  atalhoTxt: { color: '#DCD5E8', fontSize: 12, fontWeight: '600' },
  // 02/12/2026: mesmo título de seção do app todo e espaçamento igual entre os grupos (28 antes, 10 depois)
  grupoTituloNovo: { ...TITULO_SECAO, marginTop: 28, marginBottom: 10, marginHorizontal: 4 },
  grupoCabeca: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, marginTop: 10, // 14/12: mesmo espaço (10) entre todas as caixas
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, borderWidth: 1 },
  grupoCabecaTxt: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  grupoResumo: { color: '#CFC6E4', fontSize: 12, marginTop: 2 },
  grupoNovo: { backgroundColor: '#1C1530', borderRadius: 18, overflow: 'hidden' },
  linhaNova: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 52 },
  linhaNovaBorda: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#2E2545' },
  iconeNovo: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  linhaNovaTxt: { flex: 1, color: '#FFFFFF', fontSize: 15 },
  linhaNovaDet: { color: '#B8B0C8', fontSize: 14 },
  rodapeLegal: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12, marginTop: 28, paddingBottom: 24 },
  rodapeLegalTxt: { color: '#8E86A3', fontSize: 12 },
  rodapeConta: { flexDirection: 'row', justifyContent: 'center', gap: 18, marginTop: 20 },
  rodapeEquipe: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, alignSelf: 'center', paddingHorizontal: 8, marginTop: -6, marginBottom: 8 }, // 04/12: logo abaixo de Privacidade · Termos
  rodapeEquipeTxt: { color: '#8E86A3', fontSize: 12 },
  rodapeLink: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  rodapeTxt: { color: '#B8B0C8', fontSize: 13 },
  linhaReservas: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#161520', borderColor: '#232230', borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, minHeight: 52, marginBottom: 8 },
  linhaReservasTxt: { flex: 1, color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  container: { flex: 1, backgroundColor: '#0F0A1A' },
  safeArea: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8, marginBottom: 16 },
  logo: { width: 140, height: 34 },
  appSub: { fontSize: 11, fontWeight: '500', color: COLORS.textSecondary, marginTop: 2 },
  headerTitle: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5, lineHeight: 32, color: COLORS.textPrimary, paddingHorizontal: 16, marginTop: 4, marginBottom: 16 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 120 }, // 08/12/2026: o botão Continuar não fica atrás das abas

  statsRow: { flexDirection: 'row', gap: 8, marginTop: 0, marginBottom: 14 },
  // Rodada 146 — mais compacto e no mesmo padrão dos grupos da Conta: cartão escuro, ícone em quadradinho arredondado.
  statBox: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 2,
    paddingVertical: 10,
    borderRadius: 14,
    paddingHorizontal: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statIcone: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  statNum: { position: 'absolute', top: 12, right: 12, fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
  statLabel: { flexShrink: 1, fontSize: 12, fontWeight: '600', color: COLORS.textMuted },

  authBox: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 0, // 02/12/2026 — o espaço até "Privacidade e segurança" vem do título (28), igual entre todos os grupos
  },
  passosBarra: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 14 },
  passoTraco: { flex: 1, height: 4, borderRadius: 2, backgroundColor: '#2A2A38' },
  passoTracoAtivo: { backgroundColor: COLORS.pink },
  passoTxt: { fontSize: 11, color: COLORS.textMuted, marginLeft: 4 },
  passosLinks: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4, marginTop: 4 },
  authTitle: { fontSize: 24, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 6, letterSpacing: -0.3 },
  authSub: { fontSize: 14, lineHeight: 20, color: COLORS.textSecondary, marginBottom: 20 },
  aceiteSocial: { fontSize: 12, lineHeight: 18, color: COLORS.textMuted, textAlign: 'center', marginTop: 14, paddingHorizontal: 12 },
  jaTenhoConta: { alignItems: 'center', paddingTop: 16, paddingBottom: 4, marginTop: 18, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.10)' },
  jaTenhoContaTxt: { fontSize: 14, color: COLORS.textSecondary },
  voltarOpcoes: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start', paddingVertical: 6, marginBottom: 10, marginLeft: -4 },
  voltarOpcoesTxt: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },

  inputGroup: { marginBottom: 12 },
  botaoForm: { height: 52, borderRadius: 14, backgroundColor: '#FF4FA3', alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  botaoFormTxt: { color: '#FFFFFF', fontSize: 16, fontWeight: '600', letterSpacing: 0.1 },
  botaoFormDica: { color: COLORS.textMuted, fontSize: 12, textAlign: 'center', marginTop: 8 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 6 }, // 10/12: 11 era miúdo perto dos botões
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.background,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    height: 52, // 10/12/2026: mesma altura e raio dos botões
  },
  input: { flex: 1, color: COLORS.textPrimary, fontSize: 16 }, // 08/12/2026: 16 como no iPhone (12 ficava miúdo e espaçava a dica)

  lgpdBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginVertical: 10,
    padding: 10,
    backgroundColor: COLORS.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: COLORS.purple,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  checkboxActive: { backgroundColor: COLORS.purple },
  segAuth: { flexDirection: 'row', backgroundColor: COLORS.background, borderRadius: 12, padding: 3, marginBottom: 22, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  segAuthBtn: { flex: 1, minHeight: 40, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  segAuthAtivo: { backgroundColor: '#2A2142', borderWidth: 1, borderColor: 'rgba(225,48,108,0.45)' },
  segAuthTxt: { color: COLORS.textSecondary, fontSize: 14, fontWeight: '600' },
  segAuthTxtAtivo: { color: '#FFFFFF', fontWeight: '800' },
  lgpdNota: { flexDirection: 'row', gap: 8, paddingHorizontal: 6, marginTop: 10 },
  lgpdNotaTxt: { flex: 1, color: COLORS.textMuted, fontSize: 12, lineHeight: 17 },
  lgpdText: { flex: 1, fontSize: 14, color: COLORS.textSecondary, lineHeight: 20 },
  bold: { fontWeight: '700', color: COLORS.textPrimary },
  link: { fontWeight: '600', color: COLORS.pink, textDecorationLine: 'underline', textDecorationColor: 'rgba(225,48,108,0.55)' },

  actionBtn: {
    height: 44,
    backgroundColor: COLORS.pink,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  actionBtnText: { color: '#FFF', fontWeight: '700', fontSize: 12 },

  switchAuthBtn: { marginTop: 12, alignItems: 'center' },
  switchAuthText: { fontSize: 14, fontWeight: '600', color: COLORS.purple },

  profileCard: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 8,
    marginBottom: 14,
  },
  heroTopo: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 14, gap: 12 },
  heroBase: { paddingHorizontal: 14, paddingBottom: 12, paddingTop: 4 },
  completarBox: { marginBottom: 4 },
  completarTitulo: { fontSize: 14, fontWeight: '800', color: COLORS.textPrimary },
  completarSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 4, marginBottom: 10, lineHeight: 17 },
  completarInput: { height: 44, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, backgroundColor: '#14141B', paddingHorizontal: 12, color: COLORS.textPrimary, fontSize: 14, marginBottom: 8 },
  completarBtn: { height: 44, borderRadius: BOTAO.raio, backgroundColor: BOTAO.fundo, borderWidth: 1, borderColor: BOTAO.borda, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  completarBtnTxt: { color: '#FFF', fontSize: 14, fontWeight: '600' },
  dadosResumo: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, height: 44 },
  dadosResumoTxt: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  dadosResumoSub: { flex: 1, fontSize: 12, color: COLORS.textMuted },
  heroDica: { fontSize: 11, color: 'rgba(255,255,255,0.7)', marginTop: 4 },
  dadosLinha: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  dadoItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.purple,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  avatarInitials: { fontSize: 17, fontWeight: '800', color: '#FFF' },
  userName: { fontSize: 17, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.2 },
  heroLinha2: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 5 },
  heroChip: { backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  heroChipTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  userEmail: { flexShrink: 1, fontSize: 12, color: 'rgba(255,255,255,0.75)' },
  infoDivider: { height: 1, backgroundColor: COLORS.border, width: '100%', marginVertical: 12 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  infoText: { fontSize: 12, color: COLORS.textSecondary },

  sectionBlock: { marginBottom: 20 },
  sectionTitle: { ...TITULO_SECAO, marginBottom: 8, marginLeft: 4 },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
    gap: 12,
  },
  menuIconBg: { width: 32, height: 32, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  menuItemText: { fontSize: 12, fontWeight: '600', color: COLORS.textPrimary },
  menuItemSub: { fontSize: 10, color: COLORS.textSecondary, marginTop: 1 },

  grupoTitulo: { ...TITULO_SECAO, marginTop: 8, marginBottom: 8, marginLeft: 6 },
  grupoCard: { backgroundColor: COLORS.card, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, overflow: 'hidden', marginBottom: 18 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 13 },
  linhaBorda: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  linhaUltima: {},
  valorPilula: { backgroundColor: '#232230', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  valorPilulaTxt: { fontSize: 11, fontWeight: '700', color: COLORS.textPrimary },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 10,
  },
  logoutBtnText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
});