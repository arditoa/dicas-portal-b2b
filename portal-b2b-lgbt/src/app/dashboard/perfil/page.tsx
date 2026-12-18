'use client';
import { Check, KeyRound, Loader2, Lock, MapPin, Save, Upload } from 'lucide-react';
import { TIPOS_SERVICO } from '../../../lib/servicosTipos';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import { idsMarcaAtiva } from '../../../lib/marcaAtiva';
import { buscarCoordenadas } from '../../../lib/geocodificar';
import { erroFotoNaoSuportada } from '../../../lib/validarFoto';
import { telefoneParecCurto } from '../../../lib/parceiroAuth';
import {
  HorarioFuncionamento,
  limparHorarioFuncionamento,
  normalizarHorarioFuncionamento,
} from '../../../lib/horarios';
import CampoHorarioFuncionamento from '../../../components/CampoHorarioFuncionamento';
import TrazerDoInstagram from '../../../components/TrazerDoInstagram';
import SeletorRelacaoComunidade from '../../../components/cadastro/SeletorRelacaoComunidade';
import SeletorCategorias from '../../../components/cadastro/SeletorCategorias';
import Tick from '../../../components/cadastro/Tick';
import { EscolhaCategoria, escolhasDoBanco, faltandoNasEscolhas, rotuloCategoria, subcategoriasFinais } from '../../../lib/limitesCategoria';
import { nomeDaRazaoSocial } from '../../../lib/texto';

// Upload de foto real (Rodada 17) — bucket "fotos-locais" (ver
// 007_storage_fotos_locais.sql). Convenção de caminho: "<local_id>/<nome>",
// porque é nesse primeiro segmento que a RLS do bucket se apoia pra saber
// se quem está enviando é o dono daquele local. Bucket é público pra
// LEITURA (o app final não teria como logar pra ver a foto), então
// getPublicUrl já devolve um link direto, sem precisar de signed URL.
const TAMANHO_MAXIMO_MB = 5;

// "Minha Página" — o parceiro edita aqui tudo que a RLS de `locais` já
// deixa o DONO alterar sozinho (ver locais_update_dono_ou_admin em
// 001_migrar_para_locais.sql): nome, categoria, subcategoria, descrição,
// contato, foto de capa, e as próprias tags de público. Campos como
// status/safe_space/plano_destaque continuam só-admin de propósito (o
// trigger protect_admin_fields_locais reverte se o dono tentar mudar) —
// por isso NÃO aparecem aqui como editáveis; aparecem só como informação.

// Taxonomia revisada (Rodada 25) — mesma lista usada nos cadastros
// públicos. "todos" não aparece aqui de propósito: nenhuma tag marcada já
// significa "todo mundo" (ver alternarTag abaixo).
const PUBLICO_OPCOES = [
  { slug: 'lesbica', label: 'Mulheres lésbicas' },
  { slug: 'gay', label: 'Homens gays' },
  { slug: 'bi', label: 'Bissexuais' },
  { slug: 'trans', label: 'Trans e travestis' },
  { slug: 'nao_binario', label: 'Não binário' },
  { slug: 'queer', label: 'Queer' },
  { slug: 'ursos', label: 'Ursos' },
  { slug: 'daddy', label: 'Daddy' },
  { slug: 'leather', label: 'Leather' },
  { slug: 'drag', label: 'Drag' },
  { slug: 'misto_lgbt', label: 'Misto LGBT+' },
  { slug: 'aliados', label: 'Aliados' },
] as const;

// Tags de experiência saíram do cadastro e do perfil (nov/2026): a experiência do local agora é marcada pelo admin
// (locais.experiencias). O campo `tags` continua no banco e é gravado como veio, para não apagar dados antigos.

// Preencher é livre pra qualquer plano;
// o que aparece no app pro usuário final é decidido por
// `publicaRecursosNoApp`. Vídeo é só LINK (Instagram/Reels/YouTube),
// nunca upload de arquivo — decisão da Andrea pra não gerar custo de
// armazenamento de vídeo.
const LIMITE_GALERIA_FOTOS = 6;

// Única checagem de plano que sobrou nesta tela — não trava preenchimento,
// só decide a frase de aviso que aparece embaixo de cada campo premium
// (a checagem que realmente importa pro usuário final é a mesma regra
// espelhada em business/[id].tsx no app).
function publicaRecursosNoApp(planoComercial: string, planoComercialStatus: string): boolean {
  if (planoComercialStatus !== 'ativo') return false;
  return planoComercial === 'premium' || planoComercial === 'fundador';
}

type Local = {
  id: string;
  nome: string;
  categoria: string;
  subcategoria: string | null;
  descricao: string | null;
  bairro: string | null;
  // Rodada 57 — "bairro para exibir": campo só de apresentação, pedido
  // da Andrea ("Augusta fica melhor que Consolação"). NUNCA usado pra
  // geocodificação/endereço real (buscarCoordenadas continua usando só
  // `bairro`) — só troca o texto mostrado nos cards/telas do app quando
  // preenchido (ver fallback no app: bairro_exibicao || bairro || cidade).
  bairro_exibicao: string | null;
  cidade: string;
  endereco: string | null;
  // Rodada 61 (fazer direito) — só usados por Serviços (atendimento_tipo/
  // especialidade) ou Produtos (link_loja_online); ver migration 034.
  atendimento_tipo: string | null;
  especialidade: string | null;
  link_loja_online: string | null;
  instagram: string | null;
  contato_nome: string | null;
  contato_email: string | null;
  contato_telefone: string | null;
  foto_capa_url: string | null;
  // Rodada 57 — logo do local (separado da foto de capa), pro banner
  // "Membro Fundador" da Home usar em vez da foto de capa (que costuma
  // ser uma foto do ambiente, não um logo). Opcional — app cai pra
  // foto_capa_url quando não tiver logo_url.
  logo_url: string | null;
  lat: number | null;
  lng: number | null;
  publico_tags: string[];
  // Rodada 134 — relação com a comunidade (selo "Lugar LGBT+" etc. na
  // tela do local no app). Antes só dava pra escolher no cadastro.
  classificacao_lgbt: string | null;
  tags: string[];
  plano_comercial: string;
  plano_comercial_status: string;
  status: string;
  plano_destaque: string;
  horario_funcionamento: HorarioFuncionamento;
  galeria_fotos: string[];
  video_url: string | null;
  programacao_texto: string | null;
  programacao_imagem_url: string | null;
};

export default function MinhaPaginaPage() {
  const router = useRouter();
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [local, setLocal] = useState<Local | null>(null);
  const [salvo, setSalvo] = useState(false);
  const [erro, setErro] = useState('');
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const [enviandoLogo, setEnviandoLogo] = useState(false);
  // 18/12/2026 — posts fixos no topo do perfil do app (migração 196: locais.fixados). null = sem a migração (some o botão).
  const [fixados, setFixados] = useState<string[] | null>(null);
  const [galeriaNoBanco, setGaleriaNoBanco] = useState<{ fotos: string[]; video: string | null }>({ fotos: [], video: null });
  const [fixando, setFixando] = useState<string | null>(null);
  const [avisoFixar, setAvisoFixar] = useState('');
  // 02/12/2026 — razão social (só leitura) + "usar nome fantasia" + várias categorias (migration 171).
  const [razaoSocial, setRazaoSocial] = useState('');
  const [usaNomeFantasia, setUsaNomeFantasia] = useState(true);
  const [temColunas171, setTemColunas171] = useState(false);
  const [escolhas, setEscolhas] = useState<EscolhaCategoria[]>([]);

  // Rodada 22: muita conta de parceiro agora nasce com senha temporária
  // gerada na aprovação (ver /api/aprovar-local) — este bloco é o único
  // lugar onde ele pode trocar essa senha por uma escolhida por ele.
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [trocandoSenha, setTrocandoSenha] = useState(false);
  const [senhaTrocada, setSenhaTrocada] = useState(false);
  const [erroSenha, setErroSenha] = useState('');
  const [buscandoCoordenadas, setBuscandoCoordenadas] = useState(false);
  const inputArquivoRef = useRef<HTMLInputElement>(null);
  const inputGaleriaRef = useRef<HTMLInputElement>(null);
  const inputLogoRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    (async () => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData?.user) {
        router.push('/login');
        return;
      }
      const { data, error } = await supabase
        .from('locais')
        .select(
          'id, nome, categoria, subcategoria, descricao, bairro, bairro_exibicao, cidade, endereco, atendimento_tipo, especialidade, link_loja_online, lat, lng, instagram, contato_nome, contato_email, contato_telefone, foto_capa_url, logo_url, publico_tags, classificacao_lgbt, tags, plano_comercial, plano_comercial_status, status, plano_destaque, horario_funcionamento, galeria_fotos, video_url, programacao_texto, programacao_imagem_url'
        )
        .eq('owner_id', userData.user.id).in('id', idsMarcaAtiva())
        .maybeSingle();

      if (error || !data) {
        router.push('/dashboard');
        return;
      }
      // Colunas da migration 171 em consulta separada: sem a migration, a página continua funcionando como antes.
      const base = data as Local;
      let subsPrincipal: string[] | null = null;
      let extras: { categoria: string; subcategoria: string | null; subcategorias?: string[] | null }[] = [];
      const { data: n171, error: e171 } = await supabase.from('locais').select('razao_social, usa_nome_fantasia, subcategorias').eq('id', base.id).maybeSingle();
      if (!e171 && n171) {
        setTemColunas171(true);
        setRazaoSocial((n171 as any).razao_social || '');
        setUsaNomeFantasia((n171 as any).usa_nome_fantasia !== false);
        subsPrincipal = (n171 as any).subcategorias || null;
        const { data: ex } = await supabase.from('local_categorias_extra').select('categoria, subcategoria, subcategorias').eq('local_id', base.id);
        extras = (ex as any[]) || [];
      } else {
        const { data: ex } = await supabase.from('local_categorias_extra').select('categoria, subcategoria').eq('local_id', base.id);
        extras = (ex as any[]) || [];
      }
      setEscolhas(escolhasDoBanco({ categoria: base.categoria, subcategoria: base.subcategoria, subcategorias: subsPrincipal }, extras));
      setLocal({
        ...(data as Local),
        horario_funcionamento: normalizarHorarioFuncionamento(
          (data as Local).horario_funcionamento
        ),
        galeria_fotos: (data as Local).galeria_fotos || [],
      });
      setGaleriaNoBanco({ fotos: (data as Local).galeria_fotos || [], video: (data as Local).video_url || null });
      const { data: fx, error: eFx } = await supabase.from('locais').select('fixados').eq('id', base.id).maybeSingle();
      setFixados(eFx ? null : ((fx as { fixados: string[] | null } | null)?.fixados || []));
      setCarregando(false);
    })();
  }, [router]);

  const alternarTag = (slug: string) => {
    if (!local) return;
    const atuais = local.publico_tags.filter((t) => t !== 'todos');
    const ligado = atuais.includes(slug);
    const novas = ligado ? atuais.filter((t) => t !== slug) : [...atuais, slug];
    setLocal({ ...local, publico_tags: novas.length > 0 ? novas : ['todos'] });
  };

  const buscarCoordenadasDoEndereco = async () => {
    if (!local) return;
    const consulta = [local.endereco, local.bairro, local.cidade, 'Brasil'].filter(Boolean).join(', ');
    if (!consulta.trim()) {
      setErro('Preencha ao menos a cidade antes de buscar a localização.');
      return;
    }
    setBuscandoCoordenadas(true);
    setErro('');
    const coordenadas = await buscarCoordenadas(consulta);
    setBuscandoCoordenadas(false);
    if (!coordenadas) {
      setErro('Não encontramos esse endereço automaticamente — pode digitar a latitude/longitude à mão (ex: procurando o local no Google Maps e copiando os números que aparecem na barra de endereço).');
      return;
    }
    setLocal({ ...local, lat: coordenadas.lat, lng: coordenadas.lng });
  };

  const enviarFoto = async (arquivo: File) => {
    if (!local) return;
    setErro('');

    if (!arquivo.type.startsWith('image/')) {
      setErro('Envie um arquivo de imagem (JPG, PNG ou WebP).');
      return;
    }
    if (arquivo.size > TAMANHO_MAXIMO_MB * 1024 * 1024) {
      setErro(`A imagem precisa ter até ${TAMANHO_MAXIMO_MB}MB.`);
      return;
    }

    setEnviandoFoto(true);
    const extensao = arquivo.name.split('.').pop() || 'jpg';
    // nome novo a cada envio (timestamp) — evita cache de CDN mostrando a
    // foto antiga depois de trocar, e não deixa o dono de um local
    // sobrescrever arquivo de outro (a RLS já garante isso, isto é só
    // organização).
    const caminho = `${local.id}/capa-${Date.now()}.${extensao}`;

    const { error: erroUpload } = await supabase.storage
      .from('fotos-locais')
      .upload(caminho, arquivo, { cacheControl: '3600', upsert: false });

    if (erroUpload) {
      setErro(`Não deu pra enviar a foto: ${erroUpload.message}`);
      setEnviandoFoto(false);
      return;
    }

    const { data } = supabase.storage.from('fotos-locais').getPublicUrl(caminho);
    setLocal({ ...local, foto_capa_url: data.publicUrl });
    setEnviandoFoto(false);
  };

  // Rodada 57 — logo do local, mesmo bucket/padrão de enviarFoto (capa),
  // só muda o prefixo do caminho ("logo-" em vez de "capa-") e o campo
  // que recebe a URL (logo_url em vez de foto_capa_url).
  const enviarLogo = async (arquivo: File) => {
    if (!local) return;
    setErro('');

    if (!arquivo.type.startsWith('image/')) {
      setErro('Envie um arquivo de imagem (JPG, PNG ou WebP).');
      return;
    }
    if (arquivo.size > TAMANHO_MAXIMO_MB * 1024 * 1024) {
      setErro(`A imagem precisa ter até ${TAMANHO_MAXIMO_MB}MB.`);
      return;
    }

    setEnviandoLogo(true);
    const extensao = arquivo.name.split('.').pop() || 'jpg';
    const caminho = `${local.id}/logo-${Date.now()}.${extensao}`;

    const { error: erroUpload } = await supabase.storage
      .from('fotos-locais')
      .upload(caminho, arquivo, { cacheControl: '3600', upsert: false });

    if (erroUpload) {
      setErro(`Não deu pra enviar o logo: ${erroUpload.message}`);
      setEnviandoLogo(false);
      return;
    }

    const { data } = supabase.storage.from('fotos-locais').getPublicUrl(caminho);
    setLocal({ ...local, logo_url: data.publicUrl });
    setEnviandoLogo(false);
  };

  const enviarFotoGaleria = async (arquivo: File) => {
    if (!local) return;
    setErro('');
    if (!arquivo.type.startsWith('image/')) {
      setErro('Envie um arquivo de imagem (JPG, PNG ou WebP).');
      return;
    }
    if (arquivo.size > TAMANHO_MAXIMO_MB * 1024 * 1024) {
      setErro(`A imagem precisa ter até ${TAMANHO_MAXIMO_MB}MB.`);
      return;
    }
    if (local.galeria_fotos.length >= LIMITE_GALERIA_FOTOS) {
      setErro(`Limite de ${LIMITE_GALERIA_FOTOS} fotos na galeria.`);
      return;
    }
    setEnviandoFoto(true);
    const extensao = arquivo.name.split('.').pop() || 'jpg';
    const caminho = `${local.id}/galeria-${Date.now()}.${extensao}`;
    const { error: erroUpload } = await supabase.storage
      .from('fotos-locais')
      .upload(caminho, arquivo, { cacheControl: '3600', upsert: false });
    if (erroUpload) {
      setErro(`Não deu pra enviar a foto: ${erroUpload.message}`);
      setEnviandoFoto(false);
      return;
    }
    const { data } = supabase.storage.from('fotos-locais').getPublicUrl(caminho);
    setLocal({ ...local, galeria_fotos: [...local.galeria_fotos, data.publicUrl] });
    setEnviandoFoto(false);
  };

  // 18/12/2026 — vídeo de apresentação (arquivo): até 60 s e 50 MB, no bucket videos-locais (migração 197).
  const [enviandoVideo, setEnviandoVideo] = useState(false);
  const [erroVideo, setErroVideo] = useState('');
  const duracaoDoVideo = (arq: File) =>
    new Promise<number>((ok) => {
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.onloadedmetadata = () => { URL.revokeObjectURL(v.src); ok(v.duration || 0); };
      v.onerror = () => ok(0);
      v.src = URL.createObjectURL(arq);
    });
  const enviarVideoCasa = async (arq: File) => {
    if (!local) return;
    setErroVideo('');
    if (arq.size > 50 * 1024 * 1024) { setErroVideo('O vídeo passou de 50 MB. Grave mais curto ou em qualidade menor.'); return; }
    const dur = await duracaoDoVideo(arq);
    if (dur > 61) { setErroVideo('O vídeo tem mais de 60 segundos. Corte e tente de novo.'); return; }
    setEnviandoVideo(true);
    const ext = (arq.name.split('.').pop() || 'mp4').toLowerCase();
    const caminho = `${local.id}/video-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('videos-locais').upload(caminho, arq, { cacheControl: '3600', upsert: false, contentType: arq.type || 'video/mp4' });
    setEnviandoVideo(false);
    if (error) {
      setErroVideo(error.message.toLowerCase().includes('not found') ? 'O envio de vídeo ainda não foi ligado. Fale com a equipe Dicas.' : `Não deu para enviar o vídeo: ${error.message}`);
      return;
    }
    const url = supabase.storage.from('videos-locais').getPublicUrl(caminho).data.publicUrl;
    setLocal({ ...local, video_url: url });
  };

  const removerFotoGaleria = (url: string) => {
    if (!local) return;
    setLocal({ ...local, galeria_fotos: local.galeria_fotos.filter((f) => f !== url) });
  };

  // Fixar no topo: grava na hora (só a lista de fixos). Limite do plano: Gratuito 0 · Intermediário 1 · Premium e Fundador 2.
  const limiteFixos = (() => {
    if (!local || local.plano_comercial_status !== 'ativo') return 0;
    if (local.plano_comercial === 'premium' || local.plano_comercial === 'fundador') return 2;
    return local.plano_comercial === 'intermediario' ? 1 : 0;
  })();
  const alternarFixado = async (url: string) => {
    if (!local || fixados === null) return;
    setAvisoFixar('');
    const jaFixo = fixados.includes(url);
    if (!jaFixo) {
      const noBanco = galeriaNoBanco.fotos.includes(url) || (!!galeriaNoBanco.video && galeriaNoBanco.video === url);
      if (!noBanco) { setAvisoFixar('Salve a página primeiro e depois fixe este post.'); return; }
      if (fixados.length >= limiteFixos) {
        setAvisoFixar(limiteFixos === 0
          ? 'Seu plano não fixa posts. Para fixar, conheça o Intermediário ou o Premium.'
          : limiteFixos === 1 ? 'Seu plano fixa 1 post. Para fixar 2, conheça o Premium.' : 'Dá para fixar até 2 posts. Tire um para fixar outro.');
        return;
      }
    }
    const novo = jaFixo ? fixados.filter((f) => f !== url) : [...fixados, url];
    setFixando(url);
    const { error } = await supabase.from('locais').update({ fixados: novo }).eq('id', local.id);
    setFixando(null);
    if (error) { setAvisoFixar(error.message); return; }
    setFixados(novo);
  };
  const botaoFixar = (url: string) => {
    if (fixados === null) return null;
    const pos = fixados.indexOf(url);
    return (
      <button
        type="button"
        onClick={() => void alternarFixado(url)}
        disabled={fixando === url}
        className={`absolute bottom-1 left-1 right-1 rounded-md text-[10px] font-bold py-1 px-1 transition ${pos >= 0 ? 'bg-[#E1306C] text-white' : 'bg-black/70 text-white hover:bg-black/85'}`}
        title={pos >= 0 ? 'Tirar do topo' : 'Fixar no topo do perfil no app'}
      >
        {fixando === url ? '...' : pos >= 0 ? `📌 Fixado ${pos + 1}º · tirar` : '📌 Fixar no topo'}
      </button>
    );
  };

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!local) return;
    setErro('');
    setSalvo(false);
    const faltaCat = faltandoNasEscolhas(escolhas);
    if (faltaCat.length > 0) { setErro(faltaCat.join(' · ')); return; }
    const principal = escolhas[0];
    const subsPrincipal = subcategoriasFinais(principal);
    const usandoFantasia = !razaoSocial || usaNomeFantasia;
    const nomeFinal = usandoFantasia ? local.nome.trim() : nomeDaRazaoSocial(razaoSocial);
    if (!nomeFinal) { setErro('Escreva o nome do local.'); return; }
    setSalvando(true);

    const { error } = await supabase
      .from('locais')
      .update({
        nome: nomeFinal,
        categoria: principal.categoria,
        subcategoria: subsPrincipal[0] ?? null,
        ...(temColunas171 ? { subcategorias: subsPrincipal.length ? subsPrincipal : null, usa_nome_fantasia: usandoFantasia } : {}),
        descricao: local.descricao,
        bairro: local.bairro,
        bairro_exibicao: local.bairro_exibicao,
        cidade: local.cidade,
        endereco: local.endereco,
        atendimento_tipo: local.categoria === 'servicos' ? (local.atendimento_tipo || null) : null,
        especialidade: local.categoria === 'servicos' ? (local.especialidade || null) : null,
        link_loja_online: local.categoria === 'produtos' ? (local.link_loja_online || null) : null,
        instagram: local.instagram,
        contato_nome: local.contato_nome,
        contato_email: local.contato_email,
        contato_telefone: local.contato_telefone,
        foto_capa_url: local.foto_capa_url,
        logo_url: local.logo_url,
        lat: local.lat,
        lng: local.lng,
        publico_tags: local.publico_tags,
        classificacao_lgbt: local.classificacao_lgbt || null,
        tags: local.tags,
        horario_funcionamento: limparHorarioFuncionamento(local.horario_funcionamento),
        galeria_fotos: local.galeria_fotos,
        video_url: local.video_url,
        programacao_texto: local.programacao_texto?.trim() || null,
        programacao_imagem_url: local.programacao_imagem_url || null,
      })
      .eq('id', local.id);

    if (error) {
      setErro(error.message);
      setSalvando(false);
      return;
    }
    // Categorias extras (até 2): só na lista, sem destaque. Precisa da migration 171 (o dono passa a poder editar).
    if (temColunas171) {
      const { error: eDel } = await supabase.from('local_categorias_extra').delete().eq('local_id', local.id);
      const extras = escolhas.slice(1).map((e) => {
        const subs = subcategoriasFinais(e);
        return { local_id: local.id, categoria: e.categoria, subcategoria: subs[0] ?? null, subcategorias: subs.length ? subs : null };
      });
      const { error: eIns } = !eDel && extras.length ? await supabase.from('local_categorias_extra').insert(extras) : { error: eDel };
      if (eIns) { setErro(`Dados salvos, mas as categorias extras não: ${eIns.message}`); setSalvando(false); return; }
    }
    setLocal({ ...local, nome: nomeFinal, categoria: principal.categoria, subcategoria: subsPrincipal[0] ?? null });
    setGaleriaNoBanco({ fotos: local.galeria_fotos, video: local.video_url || null });
    // o banco tira dos fixos o que saiu da galeria: relê
    if (fixados !== null) {
      const { data: fx } = await supabase.from('locais').select('fixados').eq('id', local.id).maybeSingle();
      setFixados((fx as { fixados: string[] | null } | null)?.fixados || []);
    }
    setSalvo(true);
    setSalvando(false);
  };

  if (carregando || !local) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="animate-spin text-[#E1306C]" size={28} />
      </div>
    );
  }

  return (
    <div className="p-8 max-w-2xl mx-auto text-white">

      <h1 className="text-2xl font-black mb-1">Minha Página</h1>
      <p className="text-[#A0A0B2] text-xs mb-2">
        É assim que seu local aparece pro usuário final do app — nome, fotos e categoria.
      </p>
      <p className="text-[11px] text-[#626274] mb-8">
        Selo, destaque e status de aprovação não ficam aqui de propósito — quem confirma isso é a
        Andrea, depois que o pagamento do plano é confirmado (ver <Link href="/planos" className="underline hover:text-white">planos</Link>).
        Hoje: status <b className="text-[#D0D0E0]">{local.status}</b>, destaque{' '}
        <b className="text-[#D0D0E0]">{local.plano_destaque}</b>.
      </p>

      <div className="bg-[#161520] border border-[#232230] rounded-2xl p-5 mb-8">
        <h2 className="text-sm font-bold mb-1 flex items-center gap-2"><KeyRound size={14} className="text-[#E1306C]" /> Segurança da conta</h2>
        <p className="text-[11px] text-[#626274] mb-3">
          Se você entrou com a senha temporária que a Andrea mandou por WhatsApp, troque por uma sua aqui.
        </p>
        {erroSenha && <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-2.5 rounded-lg text-xs mb-3">{erroSenha}</div>}
        {senhaTrocada && (
          <div className="bg-[#4CAF7D]/10 border border-[#4CAF7D]/30 text-[#4CAF7D] p-2.5 rounded-lg text-xs mb-3 flex items-center gap-2">
            <Check size={14} /> Senha atualizada.
          </div>
        )}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setErroSenha('');
            setSenhaTrocada(false);
            if (novaSenha.length < 6) {
              setErroSenha('A senha precisa ter pelo menos 6 caracteres.');
              return;
            }
            if (novaSenha !== confirmarSenha) {
              setErroSenha('As senhas não são iguais.');
              return;
            }
            setTrocandoSenha(true);
            const { error } = await supabase.auth.updateUser({ password: novaSenha, data: { senha_trocada: true } });
            setTrocandoSenha(false);
            if (error) {
              setErroSenha(error.message);
              return;
            }
            setNovaSenha('');
            setConfirmarSenha('');
            setSenhaTrocada(true);
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="password"
            required
            minLength={6}
            value={novaSenha}
            onChange={(e) => setNovaSenha(e.target.value)}
            placeholder="Nova senha"
            className="flex-1 bg-[#0B0B0E] border border-[#232230] rounded-lg py-2.5 px-3 text-white text-sm focus:outline-none focus:border-[#E1306C]"
          />
          <input
            type="password"
            required
            minLength={6}
            value={confirmarSenha}
            onChange={(e) => setConfirmarSenha(e.target.value)}
            placeholder="Confirmar nova senha"
            className="flex-1 bg-[#0B0B0E] border border-[#232230] rounded-lg py-2.5 px-3 text-white text-sm focus:outline-none focus:border-[#E1306C]"
          />
          <button
            type="submit"
            disabled={trocandoSenha}
            className="bg-[#E1306C] hover:bg-[#C2285C] text-white font-bold py-2.5 px-4 rounded-lg text-xs whitespace-nowrap"
          >
            {trocandoSenha ? 'Trocando...' : 'Trocar senha'}
          </button>
        </form>
      </div>

      {erro && <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-xl text-xs mb-6">{erro}</div>}
      {salvo && (
        <div className="bg-[#4CAF7D]/10 border border-[#4CAF7D]/30 text-[#4CAF7D] p-3 rounded-xl text-xs mb-6 flex items-center gap-2">
          <Check size={14} /> Salvo.
        </div>
      )}

      <form onSubmit={salvar} className="space-y-6">
        <div>
          <label className="text-[11px] font-bold text-[#A0A0B2] uppercase block mb-2">Foto de capa</label>
          {local.foto_capa_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={local.foto_capa_url}
              alt="Prévia da foto de capa"
              className="w-full h-40 object-cover rounded-xl mb-2 border border-[#232230]"
              onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')}
            />
          )}
          <input
            ref={inputArquivoRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const arquivo = e.target.files?.[0];
              if (arquivo) enviarFoto(arquivo);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={enviandoFoto}
            onClick={() => inputArquivoRef.current?.click()}
            className="w-full bg-[#161520] border border-dashed border-[#232230] hover:border-[#E1306C]/50 rounded-xl py-3.5 px-4 text-[#D0D0E0] text-sm font-bold flex items-center justify-center gap-2 transition"
          >
            {enviandoFoto ? <Loader2 className="animate-spin" size={16} /> : <Upload size={16} />}
            {enviandoFoto ? 'Enviando...' : local.foto_capa_url ? 'Trocar foto' : 'Enviar foto do computador/celular'}
          </button>
          <p className="text-[10px] text-[#626274] mt-1">
            JPG, PNG ou WebP, até {TAMANHO_MAXIMO_MB}MB. A foto já aparece pro usuário final assim que
            você clicar em &quot;Salvar&quot; mais abaixo.
          </p>
        </div>

        <div>
          <label className="text-[11px] font-bold text-[#A0A0B2] uppercase block mb-2">Logo do local (opcional)</label>
          {local.logo_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={local.logo_url}
              alt="Prévia do logo"
              className="w-20 h-20 object-cover rounded-full mb-2 border border-[#232230]"
              onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')}
            />
          )}
          <input
            ref={inputLogoRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const arquivo = e.target.files?.[0];
              if (arquivo) enviarLogo(arquivo);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={enviandoLogo}
            onClick={() => inputLogoRef.current?.click()}
            className="w-full bg-[#161520] border border-dashed border-[#232230] hover:border-[#E1306C]/50 rounded-xl py-3.5 px-4 text-[#D0D0E0] text-sm font-bold flex items-center justify-center gap-2 transition"
          >
            {enviandoLogo ? <Loader2 className="animate-spin" size={16} /> : <Upload size={16} />}
            {enviandoLogo ? 'Enviando...' : local.logo_url ? 'Trocar logo' : 'Enviar logo do computador/celular'}
          </button>
          <p className="text-[10px] text-[#626274] mt-1">
            JPG, PNG ou WebP, até {TAMANHO_MAXIMO_MB}MB. Diferente da foto de capa (que costuma ser uma
            foto do ambiente) — o logo é usado onde o app mostra locais em formato de selo/avatar
            pequeno e redondo, como no banner &quot;Membro Fundador&quot;. Sem logo, o app usa a foto de
            capa nesses lugares.
          </p>
        </div>

        {razaoSocial && (
          <div>
            <label className="text-[11px] font-bold text-[#A0A0B2] uppercase block mb-2">Razão social</label>
            <div className="flex items-center gap-2 w-full bg-[#0E0E14] border border-[#232230] rounded-xl py-3 px-4 text-sm text-[#CFCFE0]">
              <Lock className="w-3.5 h-3.5 text-[#626274] shrink-0" />
              <span className="truncate">{razaoSocial}</span>
            </div>
            <p className="text-[11px] text-[#626274] mt-1.5">Vem do CNPJ — usada no contrato e na nota. Para corrigir, fale com a equipe.</p>
            <button
              type="button"
              role="checkbox"
              aria-checked={usaNomeFantasia}
              onClick={() => setUsaNomeFantasia((v) => !v)}
              className={`mt-3 w-full flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-left transition ${
                usaNomeFantasia ? 'border-[#E1306C] bg-[#E1306C]/10' : 'border-[#232230] bg-[#161520]'
              }`}
            >
              <Tick marcado={usaNomeFantasia} quadrado />
              <span className="text-sm font-semibold text-white">Usar nome fantasia no app</span>
            </button>
          </div>
        )}

        {(!razaoSocial || usaNomeFantasia) && (
          <div>
            <label className="text-[11px] font-bold text-[#A0A0B2] uppercase block mb-2">
              {razaoSocial ? 'Nome fantasia (como aparece no app)' : 'Nome do local (como aparece no app)'}
            </label>
            <input
              type="text"
              required
              value={local.nome}
              onChange={(e) => setLocal({ ...local, nome: e.target.value })}
              className="w-full bg-[#161520] border border-[#232230] rounded-xl py-3 px-4 text-white text-sm focus:outline-none focus:border-[#E1306C]"
            />
            <p className="text-xs text-[#A0A0B2] mt-2">Use o nome que os clientes já conhecem. Evite escrever tudo em maiúsculas.</p>
          </div>
        )}
        <p className="text-xs text-[#CFCFE0] -mt-2">
          No app aparece: <b className="text-white">{!razaoSocial || usaNomeFantasia ? local.nome : nomeDaRazaoSocial(razaoSocial)}</b>
        </p>

        <div>
          <label className="text-[11px] font-bold text-[#A0A0B2] uppercase block mb-2">Sobre o seu negócio</label>
          <textarea
            value={local.descricao || ''}
            onChange={(e) => setLocal({ ...local, descricao: e.target.value.slice(0, 800) })}
            rows={6}
            maxLength={800}
            placeholder="Conte sua história, o clima do lugar, o que o público encontra aí, diferenciais e como você acolhe a comunidade LGBT+."
            className="w-full bg-[#161520] border border-[#232230] rounded-xl py-3 px-4 text-white text-sm focus:outline-none focus:border-[#E1306C]"
          />
          <p className="text-[10px] text-[#626274] mt-1 flex justify-between">
            <span>Aparece no card &quot;Sobre&quot; da sua página no app. Quebras de linha são mantidas.</span>
            <span>{(local.descricao || '').length}/800</span>
          </p>
        </div>

        <div>
          <SeletorCategorias
            escolhas={escolhas}
            onChange={(e) => {
              setEscolhas(e);
              if (e[0]) setLocal({ ...local, categoria: e[0].categoria });
            }}
            disabled={salvando}
          />
          {escolhas[0] && (
            <p className="mt-3 rounded-xl border border-[#232230] bg-[#0B0B0E] p-3 text-xs text-[#CFCFE0] leading-relaxed">
              Seu destaque aparece em <b className="text-white">{rotuloCategoria(escolhas[0].categoria)}</b>.
              {escolhas.length > 1 && (
                <> Em {escolhas.slice(1).map((e) => rotuloCategoria(e.categoria)).join(' e ')} seu local aparece na lista.</>
              )}{' '}
              Para trocar, toque em &quot;Tornar principal&quot; e salve.
            </p>
          )}
          {!temColunas171 && (
            <p className="mt-2 text-[11px] text-amber-400">Várias categorias ficam disponíveis assim que a equipe atualizar o sistema (migration 171).</p>
          )}
        </div>

        <datalist id="tipos-servico">
          {TIPOS_SERVICO.map((t) => (
            <option key={t.rotulo} value={t.rotulo} />
          ))}
        </datalist>

        {local.categoria === 'servicos' && (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[11px] font-bold text-[#A0A0B2] uppercase block mb-2">Atendimento</label>
              <select
                value={local.atendimento_tipo || ''}
                onChange={(e) => setLocal({ ...local, atendimento_tipo: e.target.value || null })}
                className="w-full bg-[#161520] border border-[#232230] rounded-xl py-3 px-4 text-white text-sm focus:outline-none focus:border-[#E1306C]"
              >
                <option value="">Selecione...</option>
                <option value="presencial">Presencial</option>
                <option value="online">Online / à distância</option>
                <option value="ambos">Presencial e online</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#A0A0B2] uppercase block mb-2">Especialidade</label>
              <input
                type="text"
                value={local.especialidade || ''}
                onChange={(e) => setLocal({ ...local, especialidade: e.target.value })}
                placeholder="Ex: Advocacia LGBT+, Psicologia, Estética"
                className="w-full bg-[#161520] border border-[#232230] rounded-xl py-3 px-4 text-white text-sm focus:outline-none focus:border-[#E1306C]"
              />
            </div>
          </div>
        )}

        {local.categoria === 'produtos' && (
          <div>
            <label className="text-[11px] font-bold text-[#A0A0B2] uppercase block mb-2">
              Link da loja online (opcional)
            </label>
            <input
              type="url"
              value={local.link_loja_online || ''}
              onChange={(e) => setLocal({ ...local, link_loja_online: e.target.value })}
              placeholder="https://..."
              className="w-full bg-[#161520] border border-[#232230] rounded-xl py-3 px-4 text-white text-sm focus:outline-none focus:border-[#E1306C]"
            />
          </div>
        )}

        <SeletorRelacaoComunidade
          valor={local.classificacao_lgbt || ''}
          onChange={(v) => setLocal({ ...local, classificacao_lgbt: v || null })}
          disabled={salvando}
          permiteDesmarcar
          obrigatorio={false}
        />

        <div>
          <label className="text-[11px] font-bold text-[#A0A0B2] uppercase block mb-2">
            Tags de público (aparece nos filtros do app e do mapa)
          </label>
          <div className="flex flex-wrap gap-2">
            {PUBLICO_OPCOES.map((op) => {
              const ligado = local.publico_tags.includes(op.slug);
              return (
                <button
                  type="button"
                  key={op.slug}
                  onClick={() => alternarTag(op.slug)}
                  className={`text-xs font-bold px-3 py-2 rounded-full border transition ${
                    ligado
                      ? 'bg-[#E1306C] border-[#E1306C] text-white'
                      : 'bg-[#161520] border-[#232230] text-[#A0A0B2] hover:border-[#E1306C]/50'
                  }`}
                >
                  {op.label}
                </button>
              );
            })}
          </div>
          <p className="text-[10px] text-[#626274] mt-2">
            Nenhuma marcada = mostra pra todo mundo, sem tag específica.
          </p>
        </div>

        <div>
          <label className="text-[11px] font-bold text-[#A0A0B2] uppercase block mb-2">
            Horário de funcionamento
          </label>
          <CampoHorarioFuncionamento
            value={local.horario_funcionamento}
            onChange={(h) => setLocal({ ...local, horario_funcionamento: h })}
            disabled={salvando}
          />
        </div>

        <div>
          {(() => {
            const publicaNoApp = publicaRecursosNoApp(local.plano_comercial, local.plano_comercial_status);
            return (
              <>
                <label className="text-[11px] font-bold text-[#A0A0B2] uppercase block mb-2">
                  Galeria de fotos (carrossel no perfil do app)
                </label>
                {local.galeria_fotos.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mb-3">
                    {local.galeria_fotos.map((url) => (
                      <div key={url} className="relative group">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt="Foto da galeria"
                          className="w-full h-24 object-cover rounded-lg border border-[#232230]"
                        />
                        {botaoFixar(url)}
                        <button
                          type="button"
                          onClick={() => removerFotoGaleria(url)}
                          className="absolute top-1 right-1 bg-black/70 hover:bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs"
                          title="Remover"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <input
                  ref={inputGaleriaRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const arquivo = e.target.files?.[0];
                    if (arquivo) enviarFotoGaleria(arquivo);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  disabled={enviandoFoto || local.galeria_fotos.length >= LIMITE_GALERIA_FOTOS}
                  onClick={() => inputGaleriaRef.current?.click()}
                  className="w-full bg-[#161520] border border-dashed border-[#232230] hover:border-[#E1306C]/50 rounded-xl py-3.5 px-4 text-[#D0D0E0] text-sm font-bold flex items-center justify-center gap-2 transition disabled:opacity-40"
                >
                  {enviandoFoto ? <Loader2 className="animate-spin" size={16} /> : <Upload size={16} />}
                  {enviandoFoto ? 'Enviando...' : 'Adicionar foto à galeria'}
                </button>
                {/* 18/12/2026 — puxar foto ou vídeo do Instagram conectado da casa */}
                <TrazerDoInstagram
                  localId={local.id}
                  desabilitado={local.galeria_fotos.length >= LIMITE_GALERIA_FOTOS}
                  aoEscolherFoto={(url) => setLocal({ ...local, galeria_fotos: [...local.galeria_fotos.filter((f) => f !== url), url].slice(0, LIMITE_GALERIA_FOTOS) })}
                  aoEscolherVideo={(link) => setLocal({ ...local, video_url: link })}
                />
                <p className="text-[10px] text-[#626274] mt-1">
                  {local.galeria_fotos.length}/{LIMITE_GALERIA_FOTOS} fotos — JPG, PNG ou WebP, até {TAMANHO_MAXIMO_MB}MB cada.
                </p>
                {fixados !== null && (
                  <p className="text-[11px] text-[#A0A0B2] mt-1">
                    📌 Fixar no topo: o post aparece primeiro no perfil da casa no app, com um alfinete.{' '}
                    {limiteFixos === 0 ? 'Seu plano não fixa posts.' : `Seu plano fixa ${limiteFixos} post${limiteFixos > 1 ? 's' : ''} (fixados: ${fixados.length}).`}
                  </p>
                )}
                {!!avisoFixar && (
                  <p className="text-xs text-[#E1A93A] bg-[#E1A93A]/10 border border-[#E1A93A]/30 rounded-xl p-3 mt-2">
                    {avisoFixar}{avisoFixar.includes('conheça') && <> Veja em <Link href="/planos" className="underline hover:text-white">planos</Link>.</>}
                  </p>
                )}
                {!publicaNoApp && (
                  <p className="text-xs text-[#E1A93A] bg-[#E1A93A]/10 border border-[#E1A93A]/30 rounded-xl p-3 mt-2">
                    Fica salvo aqui, mas só aparece pros usuários no app quando seu plano for{' '}
                    <b>Premium</b> ou <b>Fundador</b> (ativo). Veja em{' '}
                    <Link href="/planos" className="underline hover:text-white">planos</Link>.
                  </p>
                )}
              </>
            );
          })()}
        </div>

        <div>
          {(() => {
            const publicaNoApp = publicaRecursosNoApp(local.plano_comercial, local.plano_comercial_status);
            return (
              <>
                {/* 18/12/2026 — vídeo de apresentação: enviar arquivo (até 60 s / 50 MB, bucket videos-locais, migração 197) ou colar link */}
                <label className="text-[11px] font-bold text-[#A0A0B2] uppercase block mb-2">Vídeo de apresentação</label>
                <input
                  type="file"
                  accept="video/mp4,video/quicktime,video/webm"
                  className="hidden"
                  id="enviar-video-casa"
                  onChange={(e) => {
                    const arq = e.target.files?.[0];
                    e.target.value = '';
                    if (arq) void enviarVideoCasa(arq);
                  }}
                />
                <button
                  type="button"
                  disabled={enviandoVideo}
                  onClick={() => document.getElementById('enviar-video-casa')?.click()}
                  className="w-full bg-[#161520] border border-dashed border-[#232230] hover:border-[#E1306C]/50 rounded-xl py-3.5 px-4 text-[#D0D0E0] text-sm font-bold flex items-center justify-center gap-2 transition disabled:opacity-40 mb-2"
                >
                  {enviandoVideo ? <Loader2 className="animate-spin" size={16} /> : <Upload size={16} />}
                  {enviandoVideo ? 'Enviando o vídeo...' : 'Enviar vídeo (até 60 segundos)'}
                </button>
                {!!erroVideo && <p className="text-xs text-[#FF6B9A] mb-2">{erroVideo}</p>}
                <label className="text-[11px] font-bold text-[#A0A0B2] uppercase block mb-2">
                  Ou o link do Instagram, Reels ou YouTube
                </label>
                <input
                  type="url"
                  value={local.video_url || ''}
                  onChange={(e) => setLocal({ ...local, video_url: e.target.value })}
                  placeholder="https://instagram.com/reel/..."
                  className="w-full bg-[#161520] border border-[#232230] rounded-xl py-3 px-4 text-white text-sm focus:outline-none focus:border-[#E1306C]"
                />
                <p className="text-[10px] text-[#626274] mt-2">
                  Em pé, até 60 segundos: conte quem vocês são. Enviou o arquivo? Ele toca dentro do app. Link do Instagram/YouTube abre fora.
                </p>
                {fixados !== null && !!local.video_url && (
                  <div className="relative mt-2 h-9">{botaoFixar(local.video_url)}</div>
                )}
                {!publicaNoApp && (
                  <p className="text-xs text-[#E1A93A] bg-[#E1A93A]/10 border border-[#E1A93A]/30 rounded-xl p-3 mt-2">
                    Fica salvo aqui, mas só aparece pros usuários no app quando seu plano for{' '}
                    <b>Premium</b> ou <b>Fundador</b> (ativo). Veja em{' '}
                    <Link href="/planos" className="underline hover:text-white">planos</Link>.
                  </p>
                )}
              </>
            );
          })()}
        </div>

        <div className="bg-[#7E57C2]/10 border border-[#7E57C2]/30 rounded-2xl p-4">
          <p className="text-[11px] font-bold text-[#B39DDB] uppercase mb-1">Programação da semana</p>
          <p className="text-xs text-[#D0D0E0] mb-3">
            A programação semanal não fica mais no perfil: agora você publica na{' '}
            <b>Agenda da semana</b> e ela aparece na aba <b>Eventos → Essa semana</b> do app, onde o
            público procura o que fazer. Lá você preenche dia a dia, envia o cartaz (flyer) e pode deixar
            a próxima semana pronta.
          </p>
          <Link
            href="/dashboard/agenda"
            className="inline-block bg-[#E1306C] hover:bg-[#C2285C] text-white text-xs font-bold px-4 py-2.5 rounded-xl transition"
          >
            Abrir Agenda da semana
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-[11px] font-bold text-[#A0A0B2] uppercase block mb-2">Bairro</label>
            <input
              type="text"
              value={local.bairro || ''}
              onChange={(e) => setLocal({ ...local, bairro: e.target.value })}
              className="w-full bg-[#161520] border border-[#232230] rounded-xl py-3 px-4 text-white text-sm focus:outline-none focus:border-[#E1306C]"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#A0A0B2] uppercase block mb-2">
              Cidade{['servicos', 'turismo', 'produtos'].includes(local.categoria) ? ' (opcional)' : ''}
            </label>
            <input
              type="text"
              required={!['servicos', 'turismo', 'produtos'].includes(local.categoria)}
              value={local.cidade}
              onChange={(e) => setLocal({ ...local, cidade: e.target.value })}
              className="w-full bg-[#161520] border border-[#232230] rounded-xl py-3 px-4 text-white text-sm focus:outline-none focus:border-[#E1306C]"
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-bold text-[#A0A0B2] uppercase block mb-2">
            Bairro para exibir no app (opcional)
          </label>
          <input
            type="text"
            value={local.bairro_exibicao || ''}
            onChange={(e) => setLocal({ ...local, bairro_exibicao: e.target.value })}
            placeholder={`Deixe em branco pra mostrar "${local.bairro || 'seu bairro'}"`}
            className="w-full bg-[#161520] border border-[#232230] rounded-xl py-3 px-4 text-white text-sm focus:outline-none focus:border-[#E1306C]"
          />
          <p className="text-[10px] text-[#626274] mt-1">
            Só muda o texto mostrado pro usuário do app — não muda o endereço real nem a localização no
            mapa. Preencha só se um nome mais conhecido representar melhor onde você fica, por exemplo
            &quot;Augusta&quot; em vez de &quot;Consolação&quot;.
          </p>
        </div>

        <div>
          <label className="text-[11px] font-bold text-[#A0A0B2] uppercase block mb-2">Endereço</label>
          <input
            type="text"
            value={local.endereco || ''}
            onChange={(e) => setLocal({ ...local, endereco: e.target.value })}
            className="w-full bg-[#161520] border border-[#232230] rounded-xl py-3 px-4 text-white text-sm focus:outline-none focus:border-[#E1306C]"
          />
        </div>

        <div>
          <label className="text-[11px] font-bold text-[#A0A0B2] uppercase block mb-2 flex items-center gap-1.5">
            <MapPin size={12} /> Localização no mapa
          </label>
          <p className="text-[10px] text-[#626274] mb-2">
            É essa coordenada que faz o botão &quot;Ver no mapa&quot; funcionar no app. Sem ela, o
            app mostra &quot;local não informou coordenadas&quot;.
          </p>
          <button
            type="button"
            onClick={buscarCoordenadasDoEndereco}
            disabled={buscandoCoordenadas}
            className="w-full bg-[#161520] border border-dashed border-[#232230] hover:border-[#E1306C]/50 rounded-xl py-3 px-4 text-[#D0D0E0] text-sm font-bold flex items-center justify-center gap-2 transition mb-2"
          >
            {buscandoCoordenadas ? <Loader2 className="animate-spin" size={16} /> : <MapPin size={16} />}
            {buscandoCoordenadas ? 'Buscando...' : 'Buscar automaticamente pelo endereço'}
          </button>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              step="any"
              value={local.lat ?? ''}
              onChange={(e) => setLocal({ ...local, lat: e.target.value === '' ? null : Number(e.target.value) })}
              placeholder="Latitude"
              className="w-full bg-[#161520] border border-[#232230] rounded-xl py-3 px-4 text-white text-sm focus:outline-none focus:border-[#E1306C]"
            />
            <input
              type="number"
              step="any"
              value={local.lng ?? ''}
              onChange={(e) => setLocal({ ...local, lng: e.target.value === '' ? null : Number(e.target.value) })}
              placeholder="Longitude"
              className="w-full bg-[#161520] border border-[#232230] rounded-xl py-3 px-4 text-white text-sm focus:outline-none focus:border-[#E1306C]"
            />
          </div>
          <p className="text-[10px] text-[#626274] mt-2">
            {local.lat != null && local.lng != null
              ? 'Preenchido — não esqueça de clicar em "Salvar" no fim da página.'
              : 'Ainda sem coordenada — o mapa vai continuar avisando "não informou coordenadas" até preencher.'}
          </p>
        </div>

        <div>
          <label className="text-[11px] font-bold text-[#A0A0B2] uppercase block mb-2">Instagram (@usuário)</label>
          <input
            type="text"
            value={local.instagram || ''}
            onChange={(e) => setLocal({ ...local, instagram: e.target.value })}
            placeholder="@seulocal"
            className="w-full bg-[#161520] border border-[#232230] rounded-xl py-3 px-4 text-white text-sm focus:outline-none focus:border-[#E1306C]"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-[11px] font-bold text-[#A0A0B2] uppercase block mb-2">Contato — nome</label>
            <input
              type="text"
              value={local.contato_nome || ''}
              onChange={(e) => setLocal({ ...local, contato_nome: e.target.value })}
              className="w-full bg-[#161520] border border-[#232230] rounded-xl py-3 px-4 text-white text-sm focus:outline-none focus:border-[#E1306C]"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#A0A0B2] uppercase block mb-2">WhatsApp</label>
            <input
              type="text"
              value={local.contato_telefone || ''}
              onChange={(e) => setLocal({ ...local, contato_telefone: e.target.value })}
              className="w-full bg-[#161520] border border-[#232230] rounded-xl py-3 px-4 text-white text-sm focus:outline-none focus:border-[#E1306C]"
            />
            {telefoneParecCurto(local.contato_telefone || '') && (
              <p className="text-xs text-amber-400 mt-2">
                Esse número parece incompleto — confere se o DDD está incluído? Um WhatsApp
                incompleto faz o link de acesso apontar pro número errado.
              </p>
            )}
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#A0A0B2] uppercase block mb-2">E-mail</label>
            <input
              type="email"
              value={local.contato_email || ''}
              onChange={(e) => setLocal({ ...local, contato_email: e.target.value })}
              className="w-full bg-[#161520] border border-[#232230] rounded-xl py-3 px-4 text-white text-sm focus:outline-none focus:border-[#E1306C]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={salvando}
          className="w-full bg-[#E1306C] hover:bg-[#C2285C] text-white font-bold py-3.5 rounded-xl transition text-sm flex items-center justify-center gap-2"
        >
          {salvando ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
          Salvar
        </button>
      </form>
    </div>
  );
}
