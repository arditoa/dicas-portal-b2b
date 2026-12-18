# Pedido 18/12/2026 — Perfil do local (novo formato) + "Quem está aqui agora"

Faça na ordem: PARTE 1 inteira, depois PARTE 2. Ao terminar cada parte, rode `npx tsc --noEmit`, liste os arquivos mexidos e as migrações geradas, e espere a Andrea testar antes de seguir.

## PREMISSAS (valem para tudo)
- Use só bibliotecas que já estão instaladas no projeto. Se precisar de alguma nova (nativa), PARE e avise antes.
- Não mude o número da versão no app.json. Tudo sobe pela atualização pelo ar (`atualizar-app.sh`), para Apple e Google ao mesmo tempo.
- Migrações: gere em arquivo na pasta de migrações, com o próximo número (a última é 195). NÃO rode: a Andrea roda no Supabase.
- Mantenha o Reservar exatamente como está no último commit (texto e WhatsApp por dia) e tudo que foi feito em 17/12.
- Base visual única: mesma tipografia e espaçamentos do app; botões principais no modelo do BotaoPrincipal ("Fazer check-in").
- Nada de "Stories", "Destaques" ou "Reels" nos textos do app.

---

# PARTE 1 — Perfil do local no novo formato

Reorganize a página da casa (`src/app/business/[id].tsx`) no novo formato "perfil do local", mantendo TODAS as funções atuais (check-in com a regra de distância, cupons, fidelidade, enquete, reserva, cardápio em fotos, Eu vou/Lista VIP, denunciar, salvar, regras de plano, etiqueta Patrocinado oculta). Cores: fundo #0F0B1A, cartões #1C1730, rosa #F0498F, roxo #8B5CF6. Coloque tudo atrás de uma constante `PERFIL_NOVO = true`, mantendo a página antiga no código para voltar rápido se precisar.

## 1. Barra do topo
Voltar · nome curto da casa · compartilhar · bandeira (denunciar).

## 2. Cabeçalho
- Logo redondo de 88 px (logo da casa; sem logo, capa recortada; sem nada, iniciais) com anel em degradê rosa→roxo. Sem foto de capa grande.
- Ao lado, 3 números em grade, conforme a categoria: o 1º é check-ins (bares, festas, turismo), produtos (lojas) ou avaliações (serviços, saúde, artistas); depois nota (rating_media com 1 casa decimal, só se rating_total >= 5; senão "Novo") · salvaram. Use queries que já existem; se alguma contagem não existir, crie uma função leve somada, sem expor nomes.
- Nome (título) e etiquetas: categoria/subcategoria · público (toque explica, como hoje) · "Aberto agora · até X" verde ou "Fechado · abre <dia> às X" vermelho. Loja só online (sem horário): "Loja online".
- "Ao vivo" no status: se hoje tem horário de "ao vivo" nos horários da casa → "Aberto agora · até 23h · ao vivo às 19h" (notinha rosa, igual à lista de Horários). Depois que começou: "ao vivo agora". Fechado com ao vivo hoje: "Fechado · abre às 17h · ao vivo às 19h". Sem ao vivo: nada a mais. Se ficar longo, o "ao vivo" vira uma segunda etiqueta rosa ao lado.
- Bio: descrição em até 3 linhas, "mais" expande.
- Linha do benefício (só se houver): o cupom que vale agora OU o primeiro benefício ativo (ex.: "1 drink grátis na 1ª visita · 17h às 20h"). Toque abre a bolinha Benefícios.
- Botões em linha (NÃO repetir Rota e WhatsApp, que ficam no rodapé): principal no modelo do BotaoPrincipal, versão compacta de uma linha, + Salvar (ícone).
  - Bar/gastronomia/turismo com reserva: Reservar · Salvar (Reservar = o fluxo atual).
  - Festa com ingresso ou Lista VIP: Comprar ingresso (ou Entrar na Lista) · Salvar.
  - Lojas e Moda & Acessórios com site no cadastro: Comprar no site · Salvar. Sem campo de site: use o link que existir (Instagram) e avise no resumo.
  - Serviços e Saúde: Agendar (WhatsApp com "Oi! Vi vocês no Dicas LGBT+ e quero agendar") · Salvar.
  - Artistas: Contratar (WhatsApp com mensagem pronta) · Salvar.
  - Sem nenhum desses: só Salvar, discreto ao lado do nome.

## 3. Bolinhas de informação (formato dos destaques salvos do Instagram)
Círculos de 64 px lado a lado, rolagem lateral, rótulo curto embaixo. Dentro de cada círculo, o ícone colorido que a página já usa hoje (cupom amarelo, fidelidade roxo com "N/M", enquete verde, cardápio laranja, endereço azul, Instagram rosa, horários roxo…), com o círculo preenchido na cor do ícone. SÓ informações especiais: nunca fotos nem vídeos (esses vão para o feed, item 5). Só aparece a que tem conteúdo e que o plano/categoria permite (use `recursosDaLocal` / a tabela por categoria):
- Bares e gastronomia: Benefícios, Fidelidade, Enquete, Cardápio, Horários, Endereço, Instagram, Sobre.
- Festas: Ingressos/Lista VIP, Line-up, Regras (idade, dress code), Endereço, Instagram, Sobre.
- Lojas e Moda: Cupom, Coleções, Entrega e trocas, Formas de pagamento, Horários/Showroom, Endereço, Instagram, Sobre.
- Serviços: Serviços e preços, Onde atende (no local, a domicílio, online), Cupom, Horários, Endereço, Instagram, Sobre.
- Saúde e bem-estar: Especialidades, Convênios, Atende online, Registro profissional (CRP/CRM…), Horários, Endereço, Sobre. SEM cupom e sem "antes e depois".
- Turismo: Pacotes, Quartos, Políticas, Endereço, Instagram, Sobre.
- Artistas e drags: Shows, Contratar, Rider, Instagram, Sobre.

Se o campo de alguma bolinha ainda não existir no banco/portal, NÃO crie agora: liste no resumo o que falta.
- Novidade: anel rosa de 2 px em volta do círculo (conteúdo atualizado depois da última vez que a pessoa abriu essa bolinha; guarde "visto em" por casa+bolinha no AsyncStorage). Já vista: sem anel.
- Ordem: com novidade primeiro; depois a ordem da lista da categoria.
- Instagram abre direto o Instagram. As demais abrem a folha do item 4.

## 4. Bolinha aberta (novo componente `FolhaAtalho`)
Folha que sobe de baixo (até ~85% da tela), com alça, título com o mesmo ícone colorido e X. DENTRO, o conteúdo é EXATAMENTE o que a página mostra hoje, reaproveitando os componentes atuais (visual aprovado pela Andrea):
- Horários: a lista da semana atual (Fechado em cinza, HOJE na faixa roxa, "ao vivo HH:MM" com a notinha rosa).
- Benefícios: o GrupoLista atual de "Seus benefícios aqui" (cupom, prove grátis, Lista VIP) + "Faça o check-in ao chegar e mostre a tela para a equipe."
- Fidelidade, Enquete: as linhas/telas atuais.
- Cardápio: o cardápio em fotos atual.
- Endereço: endereço + mini mapa + Como chegar.
- Sobre: selo Lugar LGBT+, descrição completa e "O que dizem", como hoje.
Arrastar para os lados passa para a bolinha vizinha; para baixo fecha. Acessível (botões reais com rótulo; respeite Reduzir movimento).

## 5. Feed com abas (sticky ao rolar)
- Abas: Bar = Agenda · Fotos e vídeos; Festa = Festas · Fotos e vídeos; Loja com catálogo = Produtos · Fotos e vídeos; Turismo = Roteiros · Fotos e vídeos; Artista = Shows · Fotos e vídeos; Serviços e Saúde = só Fotos e vídeos (sem abas).
- POSTS FIXOS: no topo da 1ª aba, até 2 posts fixos com ícone de alfinete. Normalmente o 1º é o vídeo de apresentação da casa (vertical, até 60 s) e o 2º o que a casa escolher. Fixo de festa sai sozinho depois da data. No bar, depois dos fixos vem a festa de HOJE, depois o resto.
  - Limite por plano: Gratuito 0 · Intermediário 1 · Premium e Fundador 2.
  - Banco: na tabela de fotos/vídeos da casa (descubra o nome), coluna `fixado_ordem` (1 ou 2; nula = não fixado), com a mesma RLS do dono. Migração em arquivo.
  - Portal do parceiro (`portal-b2b-lgbt`), tela de fotos: botão "Fixar no topo" em cada foto/vídeo, respeitando o limite do plano, com mensagem clara ("Seu plano fixa 1 post. Para fixar 2, conheça o Premium").
- Agenda: grade 3 colunas, flyers 4:5, com os dados de "Esta semana aqui" (festas + agenda do bar). Hoje primeiro com "HOJE · <hora>"; as outras "<DIA> DD/MM". Toque: festa abre `/evento/[id]`; item da agenda do bar abre uma folha com flyer grande, dia/hora e Eu vou · Reservar · Compartilhar. Sem itens: "Nenhuma data esta semana".
- Produtos: grade 2 colunas do catálogo atual (foto, nome, preço, preço antigo riscado); toque abre o link do produto (ou o site).
- Fotos e vídeos: grade 3 colunas (vídeo com play), toque abre em tela cheia no player que o app já usa.

## 6. Rodapé: NÃO MEXER
Continua exatamente como hoje: BotaoFixoRodape "Fazer check-in" + Rota + WhatsApp, com as regras atuais.

## 7. "Quem está aqui agora" — cartão EM BREVE
Só em casas com check-in (bares, festas com casa…). Cartão logo abaixo das bolinhas: ícone de pessoas, "Quem está aqui agora", etiqueta amarela "EM BREVE", texto "Veja quem também está no rolê, só se você quiser aparecer." e botão "Me avise quando chegar".
- O botão FUNCIONA: grava o interesse numa tabela nova `interesse_recursos` (user_id, local_id, recurso = 'quem_esta_aqui', criado_em; único por user+local+recurso), RLS: cada um insere e lê só o seu; admin lê tudo. Depois do toque: "Combinado! Vamos te avisar".
- Modo equipe › Números: "Querem o Quem está aqui: N" (total e por casa).

## 8. Não mexer
Medição de banners, regras de plano, rodízio, consentimentos, tela da festa.

## Teste da Parte 1 (Andrea, Expo Go)
1. Vezpa: números; "Aberto agora · até 23h · ao vivo às 19h"; linha do drink; Reservar + Salvar; bolinhas com anel rosa nas novidades; abrir Horários = lista igual à de hoje; arrastar para o lado; reabrir a página e ver o anel sumir.
2. Aba Agenda: festa de hoje primeiro; toque abre a festa/folha com Eu vou e Reservar.
3. Rodapé igual ao de hoje; topo sem Rota/WhatsApp.
4. LFmen: Comprar no site; aba Produtos.
5. Serviço/saúde: Agendar abre o WhatsApp com a mensagem; saúde sem cupom.
6. Casa do plano gratuito: só as bolinhas permitidas, nenhum fixo.
7. Portal: fixar 1 vídeo e 1 foto no Vezpa → alfinete no topo; tentar um 3º → mensagem do limite.
8. Cartão EM BREVE no Vezpa; "Me avise" muda o botão; número sobe no Modo equipe.

---

# PARTE 2 — "Quem está aqui agora", fase 2a (sobe DESLIGADO)

Tudo atrás de: recurso liberado na casa (`locais.quem_esta_aqui_ativo`) OU usuário admin. Para o público continua o cartão EM BREVE da Parte 1. Só a equipe Dicas (admins) vê funcionando, para testar. A Andrea liga casa a casa depois da revisão jurídica (dado sensível, LGPD).

## A) Banco
1. Pegue o rascunho de SQL abaixo, confira cada ponto marcado AJUSTE contra o schema real (profiles: coluna de nascimento; checkins: colunas; eventos: fim da festa; função de admin; gatilho `protect_admin_fields_locais`), corrija e salve como a próxima migração numerada. Não rode.
2. Inclua `locais.quem_esta_aqui_ativo` no gatilho de proteção (só admin muda).
3. Garanta que NENHUMA função devolve user_id, nome, e-mail ou idade de outra pessoa. Só o id opaco da sessão.

## B) App
1. Cartão do perfil: recurso NÃO liberado → continua EM BREVE. Liberado → "Quem está aqui agora · N visíveis" (`contar_visiveis`; 0 = "Está chegando gente…") e botão "Ver quem está aqui". Sem check-in confirmado: "Faça o check-in para ver".
2. Tela `/quem-esta-aqui/ligar`: aceite 18+ (versão 'v1-2026-12') explicando o que é mostrado, quem vê, quando some, bloquear/denunciar. Foto (Foto · Só depois da conexão · Avatar), vibe (Quero dançar · Só curtindo · Conhecer gente · Solteira e aberta · Com as amigas), "Estamos em N" (1 a 6). Foto: selfie ou galeria, no bucket privado `fotos-visivel/<user_id>/`. Botão principal "Ligar Modo visível" → `ligar_modo_visivel`.
3. Tela `/quem-esta-aqui/[local]`: faixa verde "Você está visível no <casa> · Sumir agora"; contador; grade 2 colunas (foto por URL assinada, ou avatar degradê; vibe com emoji; "em N"; "chegou agora" nos últimos 15 min). Botão "👋 Acenar" → `acenar`; depois "Você acenou"; com conexão: "Conversar". ⋯: Bloquear · Denunciar. Atualiza a cada 30 s e ao voltar à tela.
4. Conexão: quando `acenar()` devolver 'conexao', tela curta "Vocês se conectaram! 👋" com as duas fotos/avatares e "Conversar"; respeite Reduzir movimento.
5. Chat `/quem-esta-aqui/conversa/[id]`: tempo real (Supabase Realtime em `conexao_mensagens`), `enviar_mensagem`, aviso fixo "Esta conversa some em 24 h · Salvar contato" (`salvar_conexao`; as duas salvaram → "Contato salvo"). ⋯: Bloquear · Denunciar. Linha verde: "Vai encontrar alguém? Ative o Cheguei bem" → /seguranca.
6. Conta › Privacidade: "Quem está aqui": Sumir agora; pessoas que eu bloqueei (desbloquear).
7. Push "Vocês se conectaram no <casa>" (sem nome) pela função enviar-push existente.

## C) Modo equipe e portal
1. Na casa (Modo equipe): chave "Quem está aqui agora" (liga `quem_esta_aqui_ativo`), só admin.
2. Fila "Denúncias de pessoas": motivo, casa, data, status; Em análise / Resolvida. Nunca mostrar o chat.
3. Números: visíveis por noite, acenos, conexões, denúncias, por casa.

## Rascunho da migração (conferir os AJUSTE)
```sql
-- NNN_quem_esta_aqui.sql  (fase 2a — tudo desligado por padrão)

alter table public.locais add column if not exists quem_esta_aqui_ativo boolean not null default false;
-- AJUSTE: incluir 'quem_esta_aqui_ativo' na lista travada do gatilho protect_admin_fields_locais.

create table if not exists public.visivel_consentimentos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  versao_texto text not null,
  aceito_em timestamptz not null default now()
);
alter table public.visivel_consentimentos enable row level security;
create policy vc_dono on public.visivel_consentimentos for select using (user_id = auth.uid());

create table if not exists public.visivel_sessoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  local_id uuid not null references public.locais(id) on delete cascade,
  evento_id uuid null,                                       -- AJUSTE: references public.eventos(id)
  foto_modo text not null check (foto_modo in ('foto','so_conexao','avatar')),
  foto_path text null,
  vibe text not null check (vibe in ('dancar','curtindo','conhecer','solteira_aberta','com_amigas')),
  grupo smallint not null default 1 check (grupo between 1 and 6),
  criada_em timestamptz not null default now(),
  expira_em timestamptz not null,
  encerrada_em timestamptz null
);
create unique index if not exists visivel_uma_ativa on public.visivel_sessoes(user_id) where encerrada_em is null;
create index if not exists visivel_local_ativa on public.visivel_sessoes(local_id) where encerrada_em is null;
alter table public.visivel_sessoes enable row level security;
create policy vs_dono on public.visivel_sessoes for select using (user_id = auth.uid());

create table if not exists public.pessoas_bloqueios (
  quem uuid not null references auth.users(id) on delete cascade,
  bloqueado uuid not null references auth.users(id) on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (quem, bloqueado)
);
alter table public.pessoas_bloqueios enable row level security;
create policy pb_dono on public.pessoas_bloqueios for select using (quem = auth.uid());

create table if not exists public.pessoas_denuncias (
  id uuid primary key default gen_random_uuid(),
  denunciante uuid not null references auth.users(id) on delete cascade,
  denunciado uuid not null references auth.users(id) on delete cascade,
  local_id uuid null references public.locais(id) on delete set null,
  motivo text not null check (motivo in ('assedio','foto_falsa','menor_de_idade','ofensa','spam','outro')),
  detalhe text null check (char_length(detalhe) <= 500),
  status text not null default 'nova' check (status in ('nova','em_analise','resolvida')),
  criada_em timestamptz not null default now()
);
alter table public.pessoas_denuncias enable row level security;
create policy pd_dono on public.pessoas_denuncias for select using (denunciante = auth.uid());
-- AJUSTE: policy de select/update para admin com a função de admin que já existe.

create table if not exists public.acenos (
  id uuid primary key default gen_random_uuid(),
  de_sessao uuid not null references public.visivel_sessoes(id) on delete cascade,
  para_sessao uuid not null references public.visivel_sessoes(id) on delete cascade,
  criado_em timestamptz not null default now(),
  unique (de_sessao, para_sessao)
);
alter table public.acenos enable row level security;

create table if not exists public.conexoes (
  id uuid primary key default gen_random_uuid(),
  sessao_a uuid not null references public.visivel_sessoes(id) on delete cascade,
  sessao_b uuid not null references public.visivel_sessoes(id) on delete cascade,
  user_a uuid not null references auth.users(id) on delete cascade,
  user_b uuid not null references auth.users(id) on delete cascade,
  local_id uuid not null references public.locais(id) on delete cascade,
  criada_em timestamptz not null default now(),
  expira_em timestamptz not null default now() + interval '24 hours',
  salva_a boolean not null default false,
  salva_b boolean not null default false,
  encerrada_em timestamptz null
);
alter table public.conexoes enable row level security;
create policy cx_membros on public.conexoes for select using (auth.uid() in (user_a, user_b));

create table if not exists public.conexao_mensagens (
  id uuid primary key default gen_random_uuid(),
  conexao_id uuid not null references public.conexoes(id) on delete cascade,
  autor uuid not null references auth.users(id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 500),
  criada_em timestamptz not null default now()
);
alter table public.conexao_mensagens enable row level security;
create policy cm_membros on public.conexao_mensagens for select using (
  exists (select 1 from public.conexoes c where c.id = conexao_id and auth.uid() in (c.user_a, c.user_b))
);

create or replace function public._bloqueado_entre(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from pessoas_bloqueios where (quem=a and bloqueado=b) or (quem=b and bloqueado=a));
$$;

create or replace function public._recurso_liberado(p_local uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select quem_esta_aqui_ativo from locais where id = p_local), false)
         or public.eh_admin();   -- AJUSTE: nome real da função de admin
$$;

create or replace function public._sessao_ativa(p_user uuid) returns public.visivel_sessoes
language sql stable security definer set search_path = public as $$
  select * from visivel_sessoes where user_id = p_user and encerrada_em is null and expira_em > now() limit 1;
$$;

create or replace function public.ligar_modo_visivel(
  p_local uuid, p_evento uuid, p_foto_modo text, p_foto_path text,
  p_vibe text, p_grupo smallint, p_versao_texto text
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_exp timestamptz; v_nasc date;
begin
  if auth.uid() is null then raise exception 'login necessário'; end if;
  if not _recurso_liberado(p_local) then raise exception 'recurso não liberado nesta casa'; end if;
  select data_nascimento into v_nasc from profiles where id = auth.uid();   -- AJUSTE: coluna real
  if v_nasc is null or v_nasc > (current_date - interval '18 years') then
    raise exception 'disponível só para maiores de 18 anos';
  end if;
  if not exists (select 1 from checkins                                    -- AJUSTE: colunas reais
                  where user_id = auth.uid() and local_id = p_local
                    and validado_em is not null and validado_em > now() - interval '12 hours') then
    raise exception 'faça o check-in na casa antes';
  end if;
  v_exp := (date_trunc('day', now() at time zone 'America/Sao_Paulo') + interval '30 hours') at time zone 'America/Sao_Paulo';
  if (now() at time zone 'America/Sao_Paulo')::time < time '06:00' then
    v_exp := (date_trunc('day', now() at time zone 'America/Sao_Paulo') + interval '6 hours') at time zone 'America/Sao_Paulo';
  end if;
  -- AJUSTE: se p_evento não for nulo, v_exp := least(v_exp, fim do evento)
  insert into visivel_consentimentos(user_id, versao_texto) values (auth.uid(), p_versao_texto);
  update visivel_sessoes set encerrada_em = now() where user_id = auth.uid() and encerrada_em is null;
  insert into visivel_sessoes(user_id, local_id, evento_id, foto_modo, foto_path, vibe, grupo, expira_em)
  values (auth.uid(), p_local, p_evento, p_foto_modo, p_foto_path, p_vibe, coalesce(p_grupo,1), v_exp)
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.sumir_agora() returns void
language sql security definer set search_path = public as $$
  update visivel_sessoes set encerrada_em = now() where user_id = auth.uid() and encerrada_em is null;
$$;

create or replace function public.contar_visiveis(p_local uuid) returns int
language sql stable security definer set search_path = public as $$
  select case when c < 5 then 0 else c end
    from (select count(*)::int c from visivel_sessoes
           where local_id = p_local and encerrada_em is null and expira_em > now()) s;
$$;

create or replace function public.listar_visiveis(p_local uuid)
returns table (sessao_id uuid, foto_path text, mostra_foto boolean, vibe text, grupo smallint,
               chegou_em timestamptz, eu_acenei boolean, conexao_id uuid)
language plpgsql stable security definer set search_path = public as $$
declare me visivel_sessoes;
begin
  me := _sessao_ativa(auth.uid());
  if me.id is null or me.local_id <> p_local then raise exception 'ligue o modo visível nesta casa'; end if;
  return query
  select s.id,
         case when s.foto_modo = 'foto' or cx.id is not null then s.foto_path end,
         (s.foto_modo = 'foto' or cx.id is not null),
         s.vibe, s.grupo, s.criada_em,
         exists (select 1 from acenos a where a.de_sessao = me.id and a.para_sessao = s.id),
         cx.id
    from visivel_sessoes s
    left join conexoes cx on cx.encerrada_em is null and cx.expira_em > now()
         and ((cx.sessao_a = me.id and cx.sessao_b = s.id) or (cx.sessao_b = me.id and cx.sessao_a = s.id))
   where s.local_id = p_local and s.encerrada_em is null and s.expira_em > now()
     and s.id <> me.id and not _bloqueado_entre(me.user_id, s.user_id)
   order by s.criada_em desc;
end $$;

create or replace function public.acenar(p_para uuid) returns text
language plpgsql security definer set search_path = public as $$
declare me visivel_sessoes; alvo visivel_sessoes; v_cx uuid;
begin
  me := _sessao_ativa(auth.uid());
  if me.id is null then raise exception 'ligue o modo visível'; end if;
  select * into alvo from visivel_sessoes where id = p_para and encerrada_em is null and expira_em > now();
  if alvo.id is null or alvo.local_id <> me.local_id then raise exception 'pessoa não está mais aqui'; end if;
  if _bloqueado_entre(me.user_id, alvo.user_id) then raise exception 'indisponível'; end if;
  if (select count(*) from acenos where de_sessao = me.id) >= 10 then raise exception 'limite de acenos da noite'; end if;
  insert into acenos(de_sessao, para_sessao) values (me.id, alvo.id) on conflict do nothing;
  if exists (select 1 from acenos where de_sessao = alvo.id and para_sessao = me.id) then
    insert into conexoes(sessao_a, sessao_b, user_a, user_b, local_id)
    values (alvo.id, me.id, alvo.user_id, me.user_id, me.local_id) returning id into v_cx;
    -- AJUSTE: push "Vocês se conectaram no <casa>" para as duas (enviar-push), sem nome
    return 'conexao';
  end if;
  return 'acenado';
end $$;

create or replace function public.enviar_mensagem(p_conexao uuid, p_texto text) returns void
language plpgsql security definer set search_path = public as $$
declare c conexoes;
begin
  select * into c from conexoes where id = p_conexao;
  if c.id is null or auth.uid() not in (c.user_a, c.user_b) then raise exception 'conexão inválida'; end if;
  if c.encerrada_em is not null or (c.expira_em < now() and not (c.salva_a and c.salva_b)) then
    raise exception 'conversa encerrada';
  end if;
  if _bloqueado_entre(c.user_a, c.user_b) then raise exception 'indisponível'; end if;
  insert into conexao_mensagens(conexao_id, autor, texto) values (p_conexao, auth.uid(), left(trim(p_texto), 500));
end $$;

create or replace function public.salvar_conexao(p_conexao uuid) returns void
language sql security definer set search_path = public as $$
  update conexoes set salva_a = salva_a or (user_a = auth.uid()), salva_b = salva_b or (user_b = auth.uid())
   where id = p_conexao and auth.uid() in (user_a, user_b);
$$;

create or replace function public.bloquear_sessao(p_sessao uuid) returns void
language plpgsql security definer set search_path = public as $$
declare alvo uuid;
begin
  select user_id into alvo from visivel_sessoes where id = p_sessao;
  if alvo is null or alvo = auth.uid() then return; end if;
  insert into pessoas_bloqueios(quem, bloqueado) values (auth.uid(), alvo) on conflict do nothing;
  update conexoes set encerrada_em = now()
   where encerrada_em is null and ((user_a = auth.uid() and user_b = alvo) or (user_b = auth.uid() and user_a = alvo));
end $$;

create or replace function public.denunciar_sessao(p_sessao uuid, p_motivo text, p_detalhe text) returns void
language plpgsql security definer set search_path = public as $$
declare s visivel_sessoes;
begin
  select * into s from visivel_sessoes where id = p_sessao;
  if s.id is null then return; end if;
  insert into pessoas_denuncias(denunciante, denunciado, local_id, motivo, detalhe)
  values (auth.uid(), s.user_id, s.local_id, p_motivo, p_detalhe);
  perform bloquear_sessao(p_sessao);
  -- AJUSTE: push para a equipe (como a migração 176 faz com denúncias de local)
end $$;

-- Bucket privado 'fotos-visivel' (criar no painel, Public desligado). Caminho: <user_id>/<arquivo>.
create or replace function public.pode_ver_foto_visivel(p_dono uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_dono = auth.uid() or exists (
    select 1 from visivel_sessoes s, visivel_sessoes me
     where s.user_id = p_dono and s.encerrada_em is null and s.expira_em > now()
       and me.user_id = auth.uid() and me.encerrada_em is null and me.expira_em > now()
       and me.local_id = s.local_id and not _bloqueado_entre(p_dono, auth.uid())
       and (s.foto_modo = 'foto' or exists (
             select 1 from conexoes c where c.encerrada_em is null
               and ((c.user_a = p_dono and c.user_b = auth.uid()) or (c.user_b = p_dono and c.user_a = auth.uid())))));
$$;
create policy fotos_visivel_ler on storage.objects for select
  using (bucket_id = 'fotos-visivel' and public.pode_ver_foto_visivel(((storage.foldername(name))[1])::uuid));
create policy fotos_visivel_subir on storage.objects for insert
  with check (bucket_id = 'fotos-visivel' and (storage.foldername(name))[1] = auth.uid()::text);
create policy fotos_visivel_apagar on storage.objects for delete
  using (bucket_id = 'fotos-visivel' and (storage.foldername(name))[1] = auth.uid()::text);

select cron.schedule('quem-esta-aqui-limpeza', '*/15 * * * *', $$
  update public.visivel_sessoes set encerrada_em = now() where encerrada_em is null and expira_em <= now();
  delete from public.conexao_mensagens m using public.conexoes c
   where m.conexao_id = c.id and c.expira_em < now() and not (c.salva_a and c.salva_b);
  update public.conexoes set encerrada_em = now()
   where encerrada_em is null and expira_em < now() and not (salva_a and salva_b);
  delete from public.acenos where criado_em < now() - interval '2 days';
$$);

revoke all on function public.ligar_modo_visivel, public.listar_visiveis, public.acenar,
  public.enviar_mensagem, public.salvar_conexao, public.bloquear_sessao, public.denunciar_sessao,
  public.sumir_agora from public, anon;
grant execute on function public.ligar_modo_visivel, public.listar_visiveis, public.acenar,
  public.enviar_mensagem, public.salvar_conexao, public.bloquear_sessao, public.denunciar_sessao,
  public.sumir_agora, public.contar_visiveis to authenticated;
-- Realtime: adicionar public.conexao_mensagens à publication supabase_realtime.
```

## Teste da Parte 2 (equipe, no Vezpa, com 4 a 6 contas admin)
1. Check-in no Vezpa (GPS) em cada conta.
2. Ligar o modo com fotos diferentes: Foto / Só depois da conexão / Avatar.
3. Quem não ligou o modo não vê ninguém; "Só depois da conexão" aparece sem foto até conectar.
4. A acena para B; B não recebe nada até acenar de volta; os dois veem "Vocês se conectaram" e o chat abre.
5. 11º aceno da noite é recusado.
6. C bloqueia D: um some para o outro; denúncia cai na fila da equipe.
7. "Sumir agora" tira a pessoa da lista de todos na hora.
8. Depois das 6h: ninguém visível; conversas não salvas somem em 24 h.

## Ao final de cada parte, me entregue
- `npx tsc --noEmit` sem erros.
- Lista de arquivos mexidos e migrações geradas (com os AJUSTE resolvidos).
- O que ficou faltando (campos de bolinhas que não existem, campo de site).
- Um commit por parte, com mensagem clara.
