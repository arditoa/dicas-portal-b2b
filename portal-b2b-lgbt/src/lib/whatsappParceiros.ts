// 16/12/2026 — Portal ADM › WhatsApp dos parceiros: grupos, textos e montagem da mensagem.
// Usado pela rota /api/admin/whatsapp-parceiros e pela tela PainelWhatsappParceiros.

export type Grupo = 'fundador' | 'sem_foto' | 'sem_descricao' | 'completa';
export const GRUPOS: { id: Grupo; nome: string }[] = [
  { id: 'fundador', nome: 'Fundadores' },
  { id: 'sem_foto', nome: 'Sem foto' },
  { id: 'sem_descricao', nome: 'Com foto, sem descrição' },
  { id: 'completa', nome: 'Página completa' },
];

export type Parceiro = {
  owner_id: string;
  nome: string; // locais da mesma pessoa, juntos: "Churras do Fiofó e Vilinha da Cris"
  locais: { id: string; nome: string }[];
  contato: string; // primeiro nome, ou '' quando não há
  telefone: string; // só dígitos, com 55 ('' = sem número)
  telefoneOk: boolean;
  login: string; // "11 98888-7777"
  grupo: Grupo;
  faltas: string[];
  primeiroAcesso: boolean; // ainda não criou a própria senha
  ultimoAcesso: string | null;
  situacao: 'enviado' | 'nao_quer' | null;
  vezes: number;
  enviadoEm: string | null;
};

export type ChaveModelo = 'abertura' | Grupo | 'primeiro_acesso' | 'ja_tem_senha' | 'fechamento';
export const NOMES_MODELO: Record<ChaveModelo, string> = {
  abertura: 'Abertura (todos)',
  fundador: 'Pedido · Fundadores',
  sem_foto: 'Pedido · Sem foto',
  sem_descricao: 'Pedido · Com foto, sem descrição',
  completa: 'Pedido · Página completa',
  primeiro_acesso: 'Como entrar · Primeiro acesso',
  ja_tem_senha: 'Como entrar · Já criou senha',
  fechamento: 'Fechamento (todos)',
};

const LOJAS = 'iPhone: https://apps.apple.com/br/app/dicas-lgbt/id6842511969\nAndroid: https://play.google.com/store/apps/details?id=com.dicaslgbt.app';
export const MODELOS_PADRAO: Record<ChaveModelo, string> = {
  abertura: 'Olá, {nome}! Aqui é a equipe do Dicas LGBT+ 🏳️‍🌈\n\nQue bom ter {local} com a gente neste momento histórico. O lançamento oficial para o público será na segunda semana de janeiro, mas o app já está na App Store e no Google Play, e você entra antes de todo mundo.',
  fundador: 'Você faz parte do grupo de Fundadores, que tem lugar de destaque no app. Entre para deixar a sua página pronta para o lançamento.{falta}',
  sem_foto: 'Sua página já está no ar, mas ainda está sem foto, que é a primeira coisa que o público vê. Dá para resolver pelo celular em poucos minutos.{falta}',
  sem_descricao: 'Sua página já está no ar e com foto. Só falta a descrição: duas ou três frases contando o que você oferece e por que o público LGBT+ vai se sentir bem com você.',
  completa: 'Sua página já está no ar, com foto e descrição. Entre para conferir se está tudo certo e deixe horários e novidades em dia para o lançamento.',
  primeiro_acesso: `Como entrar:\n1. Baixe o app Dicas LGBT+\n${LOJAS}\n2. Na aba Conta, toque em Entrar. Não precisa criar conta nova, a sua já existe.\n3. Use estes dados:\nWhatsApp: {login}\nSenha provisória: {senha}\n4. Crie a sua senha, ligue os avisos e pronto: o app abre no Modo parceiro. Para completar a página, vá em Meu espaço > Minha página.`,
  ja_tem_senha: `Como entrar:\n1. Baixe o app Dicas LGBT+\n${LOJAS}\n2. Na aba Conta, toque em Entrar e digite seu WhatsApp ({login}) e a senha que você já criou.\n3. O app abre no Modo parceiro. Sua página fica em Meu espaço > Minha página.\n\nEsqueceu a senha? Responda SENHA que enviamos uma nova.`,
  fechamento: 'Se preferir, mande as fotos e o texto por aqui que a gente ajuda a colocar no app.\n\nEquipe Dicas LGBT+',
};

/** Monta a mensagem. `senha` só existe na hora do envio; na prévia entra um aviso no lugar. */
export function montarMensagem(p: Parceiro, modelos: Record<ChaveModelo, string>, senha: string | null): string {
  const acesso = p.primeiroAcesso || senha ? modelos.primeiro_acesso : modelos.ja_tem_senha;
  const falta = p.faltas.length ? ` Falta: ${p.faltas.join(' e ')}.` : '';
  const valores: Record<string, string> = {
    nome: p.contato || `equipe ${p.nome}`,
    local: p.nome,
    falta,
    login: p.login,
    senha: senha ?? '(gerada no envio)',
  };
  // Uma passada só: um nome de local que tenha "{senha}" não é trocado de novo.
  return [modelos.abertura, modelos[p.grupo], acesso, modelos.fechamento]
    .join('\n\n')
    .replace(/\{(nome|local|falta|login|senha)\}/g, (_, k: string) => valores[k]);
}
