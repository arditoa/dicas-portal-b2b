// Rodada 23 — extraído de /api/aprovar-local pra ser compartilhado com
// /login também (precisa calcular o MESMO e-mail sintético dos dois
// lados: na criação da conta e na hora de entrar).
//
// Por que e-mail sintético em vez de telefone de verdade no Supabase Auth:
// o parceiro digita o WhatsApp e é assim que ele pensa no próprio login,
// mas o provedor "Phone" do Supabase Auth está desativado neste projeto
// (dá "Phone logins are disabled" ao tentar entrar) — ativá-lo pelo
// painel normalmente exige configurar um provedor de SMS (Twilio etc.),
// que é exatamente o custo/complexidade que a Andrea queria evitar ao
// pedir login por WhatsApp em vez de e-mail. Como o provedor de e-mail
// já está ativo e funcionando (usado pelo cadastro manual), a conta do
// parceiro é criada com um e-mail fixo e determinístico calculado a
// partir do próprio WhatsApp (nunca enviado a lugar nenhum, só usado
// internamente pelo Supabase Auth) — o parceiro nunca vê nem digita esse
// e-mail, só o WhatsApp e a senha.

// Rodada 31 — bug real reportado pela Andrea: o link de WhatsApp com a
// senha (montado com este número) "direcionava errado" pra alguns
// locais. Causa: a checagem antiga (`startsWith('55')`) decidia se o
// número JÁ tinha código do país olhando os 2 primeiros dígitos — mas
// DDD 55 é um DDD real (Santa Maria/RS e região). Um celular de lá sem
// código do país já COMEÇA com "55" só por coincidência do DDD
// (ex.: "55999998888", 11 dígitos), e a checagem antiga achava que já
// tinha código do país e não completava — o link saía sem o "55" de
// verdade, apontando pra um número errado/inválido no wa.me.
//
// Corrigido decidindo por TAMANHO em vez de conteúdo: um número
// brasileiro sem código do país sempre tem 10 (fixo, DDD+8) ou 11
// (celular, DDD+9+8) dígitos; com código do país, 12 ou 13. Isso não
// tem ambiguidade nenhuma, porque DDD é sempre 2 dígitos e número local
// é sempre 8 ou 9 — não existe outra leitura possível pra cada tamanho.
// Zeros de tronco (alguém digitando "0" antes do DDD, comum em discagem
// de fixo) são removidos antes de contar, senão o tamanho também engana.
export function normalizarTelefoneBR(whatsapp: string): string {
  const digitos = whatsapp.replace(/\D/g, '').replace(/^0+/, '');
  if (digitos.length === 10 || digitos.length === 11) {
    return `55${digitos}`;
  }
  return digitos;
}

// Rodada 31 — os campos de WhatsApp em todo o portal são texto livre,
// sem máscara nem validação (qualquer coisa passa: número sem DDD,
// número incompleto, etc.), o que também pode ter contribuído pro link
// "errado" que a Andrea reportou — o link fica coerente pro que foi
// digitado, mas se o que foi digitado já estava incompleto, nenhuma
// normalização resolve. Esta função dá um aviso ANTES de enviar, sem
// travar o formulário pra sempre (ainda dá pra confirmar mesmo assim se
// a pessoa tiver certeza que está certo — número de fora do Brasil, por
// exemplo, tem outro tamanho).
export function telefoneParecCurto(whatsapp: string): boolean {
  const digitos = whatsapp.replace(/\D/g, '').replace(/^0+/, '');
  return digitos.length > 0 && digitos.length < 10;
}

export function emailSinteticoParceiro(telefoneNormalizado: string): string {
  return `parceiro.${telefoneNormalizado}@login.vezpabar.app`;
}

// Rodada 36 — extraído de /api/aprovar-local pra ser compartilhado com
// /api/aprovar-evento (mesmo padrão de senha inicial pros dois fluxos de
// login automático por WhatsApp).
//
// Rodada 51 — pedido direto da Andrea: em vez de uma senha aleatória de
// 8 caracteres (difícil de comunicar de cabeça na hora da venda), a
// senha inicial passa a ser derivada do próprio WhatsApp cadastrado —
// fácil de falar/digitar. O parceiro pode (e deve) trocar por qualquer
// outra depois em "Minha Página" (dashboard/perfil, já existe desde a
// Rodada 22) — isso não muda, continua só opcional, não obrigatório.
//
// Não dá pra usar só "os 4 últimos dígitos" sozinhos: o Supabase Auth
// exige senha com pelo menos 6 caracteres por padrão (configuração do
// próprio projeto no painel, não deste código) — 4 dígitos isolados
// seriam rejeitados na hora de criar a conta. Por isso prefixamos com
// "dica" (do nome do app), ficando com 8 caracteres no total, mas ainda
// fácil de falar: "dica" + os 4 últimos números do WhatsApp da pessoa.
//
// Importante (segurança, vale saber): por ser previsível pra quem já
// sabe o WhatsApp da pessoa (dado que às vezes já é público), essa senha
// é provisória por natureza — serve pra dar acesso rápido na aprovação/
// venda, não pra ser a senha definitiva. Por isso continua valendo a
// pena reforçar pro parceiro trocar em "Minha Página" no primeiro login.
// 08/12/2026 — SEGURANÇA: a senha provisória deixou de ser "dica" + 4 últimos números do WhatsApp
// (quem soubesse o WhatsApp da casa, que muitas vezes é público, entrava antes do dono).
// Agora é "dica" + 6 caracteres sorteados, sem letras/números que se confundem (0/o, 1/l/i).
// 16/12/2026 — decisão da Andrea: mais fácil de digitar, "dicas" + 4 números (ex.: dicas4827). Os 4 números são
// SORTEADOS, não os do telefone (o telefone é o login e costuma ser público). Vale só até o primeiro acesso,
// quando o app obriga a criar outra.
export function gerarSenhaInicial(): string {
  const n = new Uint32Array(1);
  globalThis.crypto.getRandomValues(n);
  return `dicas${String(n[0] % 10000).padStart(4, '0')}`;
}

// O Supabase recusa senhas que já vazaram na internet, e algumas "dicas + 4 números" podem estar nessa lista:
// nesse caso sorteia outra e tenta de novo.
export async function comSenhaInicial<R extends { error: { message: string; code?: string } | null }>(
  gravar: (senha: string) => Promise<R>
): Promise<R & { senha: string }> {
  for (let i = 1; ; i++) {
    const senha = gerarSenhaInicial();
    const r = await gravar(senha);
    if (r.error?.code !== 'weak_password' || i >= 10) return { ...r, senha };
  }
}
