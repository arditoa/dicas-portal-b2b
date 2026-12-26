-- 198 — "Quem está aqui agora" (fase 2a) · 26/12/2026
-- Tudo DESLIGADO por padrão: só funciona numa casa com locais.quem_esta_aqui_ativo = true
-- ou para contas da equipe (profiles.role = 'admin'), que testam em qualquer casa.
-- Regras: 18+, presença confirmada na casa (GPS a até 300 m, ou check-in confirmado nas últimas 12 h),
-- aceite do texto, some sozinho às 6h. Nenhuma função devolve user_id, nome, e-mail ou idade de outra pessoa:
-- os outros só veem o id opaco da sessão. Fotos num balde PRIVADO com nome aleatório (sem o id da pessoa).
-- Seguro rodar mais de uma vez.

-- 0) Liga/desliga por casa: só a equipe muda ---------------------------------------------------------------
alter table public.locais add column if not exists quem_esta_aqui_ativo boolean not null default false;

create or replace function public._conta_equipe() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.proteger_quem_esta_aqui_ativo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.quem_esta_aqui_ativo is distinct from old.quem_esta_aqui_ativo
     and auth.uid() is not null and not public._conta_equipe() then
    new.quem_esta_aqui_ativo := old.quem_esta_aqui_ativo;
  end if;
  return new;
end $$;
drop trigger if exists proteger_quem_esta_aqui_ativo on public.locais;
create trigger proteger_quem_esta_aqui_ativo before update on public.locais
  for each row execute function public.proteger_quem_esta_aqui_ativo();

-- 1) Tabelas -------------------------------------------------------------------------------------------------
create table if not exists public.visivel_consentimentos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  versao_texto text not null,
  aceito_em timestamptz not null default now()
);
alter table public.visivel_consentimentos enable row level security;
drop policy if exists vc_dono on public.visivel_consentimentos;
create policy vc_dono on public.visivel_consentimentos for select using (user_id = auth.uid());

create table if not exists public.visivel_sessoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  local_id uuid not null references public.locais(id) on delete cascade,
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
drop policy if exists vs_dono on public.visivel_sessoes;
create policy vs_dono on public.visivel_sessoes for select using (user_id = auth.uid());

create table if not exists public.pessoas_bloqueios (
  quem uuid not null references auth.users(id) on delete cascade,
  bloqueado uuid not null references auth.users(id) on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (quem, bloqueado)
);
alter table public.pessoas_bloqueios enable row level security;   -- sem policies: só pelas funções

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
drop policy if exists pd_equipe on public.pessoas_denuncias;
create policy pd_equipe on public.pessoas_denuncias for select using (public._conta_equipe());
drop policy if exists pd_equipe_muda on public.pessoas_denuncias;
create policy pd_equipe_muda on public.pessoas_denuncias for update using (public._conta_equipe()) with check (public._conta_equipe());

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
  encerrada_em timestamptz null,
  unique (sessao_a, sessao_b)
);
alter table public.conexoes enable row level security;   -- sem policies: só pelas funções (não vaza user_id)

create table if not exists public.conexao_mensagens (
  id uuid primary key default gen_random_uuid(),
  conexao_id uuid not null references public.conexoes(id) on delete cascade,
  autor uuid not null references auth.users(id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 500),
  criada_em timestamptz not null default now()
);
create index if not exists conexao_mensagens_conexao on public.conexao_mensagens(conexao_id, criada_em);
alter table public.conexao_mensagens enable row level security;   -- sem policies: só pelas funções

-- 2) Auxiliares ----------------------------------------------------------------------------------------------
create or replace function public._bloqueado_entre(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from pessoas_bloqueios where (quem = a and bloqueado = b) or (quem = b and bloqueado = a));
$$;

create or replace function public._recurso_liberado(p_local uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select quem_esta_aqui_ativo from locais where id = p_local), false) or public._conta_equipe();
$$;

create or replace function public._sessao_ativa(p_user uuid) returns public.visivel_sessoes
language sql stable security definer set search_path = public as $$
  select * from visivel_sessoes where user_id = p_user and encerrada_em is null and expira_em > now() limit 1;
$$;

create or replace function public._conexao_ok(c public.conexoes) returns boolean
language sql stable as $$
  select c.encerrada_em is null and (c.expira_em > now() or (c.salva_a and c.salva_b));
$$;

-- 3) Situação para o app (cartão do perfil) -------------------------------------------------------------------
create or replace function public.quem_esta_aqui_status(p_local uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me visivel_sessoes; n int;
begin
  if not _recurso_liberado(p_local) then return jsonb_build_object('liberado', false); end if;
  me := _sessao_ativa(auth.uid());
  select count(*)::int into n from visivel_sessoes where local_id = p_local and encerrada_em is null and expira_em > now();
  return jsonb_build_object(
    'liberado', true,
    'equipe', public._conta_equipe() and not coalesce((select quem_esta_aqui_ativo from locais where id = p_local), false),
    -- quem não está visível aqui só vê o número a partir de 5 (não revela pouca gente)
    'visiveis', case when me.local_id = p_local or n >= 5 then n else 0 end,
    'minha_sessao', case when me.local_id = p_local then me.id end,
    'visivel_em_outra', me.id is not null and me.local_id <> p_local
  );
end $$;

-- 4) Ligar / desligar ----------------------------------------------------------------------------------------
create or replace function public.ligar_modo_visivel(
  p_local uuid, p_lat double precision, p_lng double precision,
  p_foto_modo text, p_foto_path text, p_vibe text, p_grupo smallint, p_versao_texto text
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_exp timestamptz; v_nasc date; l locais; v_presente boolean := false;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.' using errcode = '42501'; end if;
  if not _recurso_liberado(p_local) then raise exception 'Ainda não está liberado nesta casa.' using errcode = 'P0001'; end if;

  select birth_date into v_nasc from profiles where id = auth.uid();
  if v_nasc is null then raise exception 'Coloque sua data de nascimento no perfil para usar.' using errcode = 'P0001'; end if;
  if v_nasc > (current_date - interval '18 years')::date then raise exception 'Disponível só para maiores de 18 anos.' using errcode = 'P0001'; end if;

  select * into l from locais where id = p_local;
  if l.id is null then raise exception 'Casa não encontrada.' using errcode = 'P0002'; end if;
  if p_lat is not null and p_lng is not null and l.lat is not null and l.lng is not null
     and public.distancia_m(p_lat, p_lng, l.lat, l.lng) <= 300 then
    v_presente := true;
  end if;
  if not v_presente then
    v_presente := exists (select 1 from checkins where user_id = auth.uid() and local_id = p_local
                            and cancelado_em is null and validado_em is not null and validado_em > now() - interval '12 hours');
  end if;
  if not v_presente then raise exception 'Você precisa estar na casa: ligue a localização ou faça o check-in.' using errcode = 'P0001'; end if;

  if p_foto_modo not in ('foto','so_conexao','avatar') then raise exception 'Escolha como aparecer.' using errcode = '22023'; end if;
  if p_foto_modo <> 'avatar' then
    if p_foto_path is null or not exists (select 1 from storage.objects o where o.bucket_id = 'fotos-visivel' and o.name = p_foto_path and o.owner_id = auth.uid()::text) then
      raise exception 'Escolha uma foto.' using errcode = '22023';
    end if;
  end if;

  -- some às 6h (horário de Brasília)
  if (now() at time zone 'America/Sao_Paulo')::time < time '06:00' then
    v_exp := (date_trunc('day', now() at time zone 'America/Sao_Paulo') + interval '6 hours') at time zone 'America/Sao_Paulo';
  else
    v_exp := (date_trunc('day', now() at time zone 'America/Sao_Paulo') + interval '30 hours') at time zone 'America/Sao_Paulo';
  end if;

  insert into visivel_consentimentos(user_id, versao_texto) values (auth.uid(), coalesce(p_versao_texto, 'v1-2026-12'));
  update visivel_sessoes set encerrada_em = now() where user_id = auth.uid() and encerrada_em is null;
  insert into visivel_sessoes(user_id, local_id, foto_modo, foto_path, vibe, grupo, expira_em)
  values (auth.uid(), p_local, p_foto_modo, case when p_foto_modo = 'avatar' then null else p_foto_path end, p_vibe, greatest(1, least(6, coalesce(p_grupo, 1))), v_exp)
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.sumir_agora() returns void
language sql security definer set search_path = public as $$
  update visivel_sessoes set encerrada_em = now() where user_id = auth.uid() and encerrada_em is null;
$$;

-- 5) Lista (só para quem está visível na mesma casa) -----------------------------------------------------------
create or replace function public.listar_visiveis(p_local uuid)
returns table (sessao_id uuid, foto_path text, vibe text, grupo smallint, chegou_em timestamptz,
               eu_acenei boolean, conexao_id uuid)
language plpgsql stable security definer set search_path = public as $$
declare me visivel_sessoes;
begin
  me := _sessao_ativa(auth.uid());
  if me.id is null or me.local_id <> p_local then raise exception 'Ligue o modo visível nesta casa.' using errcode = 'P0001'; end if;
  return query
  select s.id,
         case when s.foto_modo = 'foto' or (s.foto_modo = 'so_conexao' and cx.id is not null) then s.foto_path end,
         s.vibe, s.grupo, s.criada_em,
         exists (select 1 from acenos a where a.de_sessao = me.id and a.para_sessao = s.id),
         cx.id
    from visivel_sessoes s
    left join conexoes cx on cx.encerrada_em is null
         and ((cx.sessao_a = me.id and cx.sessao_b = s.id) or (cx.sessao_b = me.id and cx.sessao_a = s.id))
   where s.local_id = p_local and s.encerrada_em is null and s.expira_em > now()
     and s.id <> me.id
     and not _bloqueado_entre(me.user_id, s.user_id)
   order by s.criada_em desc;
end $$;

-- 6) Acenar (máx. 10 por noite); recíproco vira conexão ------------------------------------------------------
create or replace function public.acenar(p_para uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me visivel_sessoes; alvo visivel_sessoes; v_cx uuid;
begin
  me := _sessao_ativa(auth.uid());
  if me.id is null then raise exception 'Ligue o modo visível.' using errcode = 'P0001'; end if;
  select * into alvo from visivel_sessoes where id = p_para and encerrada_em is null and expira_em > now();
  if alvo.id is null or alvo.local_id <> me.local_id then raise exception 'Essa pessoa não está mais aqui.' using errcode = 'P0001'; end if;
  if _bloqueado_entre(me.user_id, alvo.user_id) then raise exception 'Indisponível.' using errcode = 'P0001'; end if;
  if not exists (select 1 from acenos where de_sessao = me.id and para_sessao = alvo.id)
     and (select count(*) from acenos where de_sessao = me.id) >= 10 then
    raise exception 'Você já acenou 10 vezes hoje. Amanhã tem mais.' using errcode = 'P0001';
  end if;
  insert into acenos(de_sessao, para_sessao) values (me.id, alvo.id) on conflict do nothing;
  if exists (select 1 from acenos where de_sessao = alvo.id and para_sessao = me.id) then
    select id into v_cx from conexoes where (sessao_a = alvo.id and sessao_b = me.id) or (sessao_a = me.id and sessao_b = alvo.id);
    if v_cx is null then
      insert into conexoes(sessao_a, sessao_b, user_a, user_b, local_id)
      values (alvo.id, me.id, alvo.user_id, me.user_id, me.local_id) returning id into v_cx;
    end if;
    return jsonb_build_object('status', 'conexao', 'conexao_id', v_cx);
  end if;
  return jsonb_build_object('status', 'acenado');
end $$;

-- 7) Conversas ----------------------------------------------------------------------------------------------
create or replace function public.minha_conexao(p_conexao uuid)
returns table (conexao_id uuid, casa text, foto_outro text, ativa boolean, expira_em timestamptz, eu_salvei boolean, salva boolean)
language sql stable security definer set search_path = public as $$
  select c.id, l.nome,
         (select case when s.foto_modo in ('foto','so_conexao') then s.foto_path end from visivel_sessoes s
           where s.id = case when c.user_a = auth.uid() then c.sessao_b else c.sessao_a end),
         _conexao_ok(c) and not _bloqueado_entre(c.user_a, c.user_b), c.expira_em,
         case when c.user_a = auth.uid() then c.salva_a else c.salva_b end,
         c.salva_a and c.salva_b
    from conexoes c join locais l on l.id = c.local_id
   where c.id = p_conexao and auth.uid() in (c.user_a, c.user_b);
$$;

create or replace function public.listar_mensagens(p_conexao uuid)
returns table (id uuid, minha boolean, texto text, criada_em timestamptz)
language sql stable security definer set search_path = public as $$
  select m.id, m.autor = auth.uid(), m.texto, m.criada_em
    from conexao_mensagens m join conexoes c on c.id = m.conexao_id
   where m.conexao_id = p_conexao and auth.uid() in (c.user_a, c.user_b)
   order by m.criada_em;
$$;

create or replace function public.enviar_mensagem(p_conexao uuid, p_texto text) returns void
language plpgsql security definer set search_path = public as $$
declare c conexoes; t text := left(trim(coalesce(p_texto, '')), 500);
begin
  select * into c from conexoes where id = p_conexao;
  if c.id is null or auth.uid() not in (c.user_a, c.user_b) then raise exception 'Conversa não encontrada.' using errcode = 'P0002'; end if;
  if not _conexao_ok(c) then raise exception 'Esta conversa já terminou.' using errcode = 'P0001'; end if;
  if _bloqueado_entre(c.user_a, c.user_b) then raise exception 'Indisponível.' using errcode = 'P0001'; end if;
  if t = '' then return; end if;
  insert into conexao_mensagens(conexao_id, autor, texto) values (p_conexao, auth.uid(), t);
end $$;

create or replace function public.salvar_conexao(p_conexao uuid) returns void
language sql security definer set search_path = public as $$
  update conexoes set salva_a = salva_a or (user_a = auth.uid()), salva_b = salva_b or (user_b = auth.uid())
   where id = p_conexao and auth.uid() in (user_a, user_b);
$$;

-- 8) Bloquear e denunciar (pelo id opaco da sessão ou da conversa) --------------------------------------------
create or replace function public._alvo_de(p_sessao uuid, p_conexao uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select user_id from visivel_sessoes where id = p_sessao),
    (select case when user_a = auth.uid() then user_b when user_b = auth.uid() then user_a end from conexoes where id = p_conexao));
$$;

create or replace function public.bloquear_pessoa(p_sessao uuid default null, p_conexao uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare alvo uuid := _alvo_de(p_sessao, p_conexao);
begin
  if auth.uid() is null or alvo is null or alvo = auth.uid() then return; end if;
  insert into pessoas_bloqueios(quem, bloqueado) values (auth.uid(), alvo) on conflict do nothing;
  update conexoes set encerrada_em = now()
   where encerrada_em is null and ((user_a = auth.uid() and user_b = alvo) or (user_b = auth.uid() and user_a = alvo));
end $$;

create or replace function public.denunciar_pessoa(p_motivo text, p_detalhe text, p_sessao uuid default null, p_conexao uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare alvo uuid := _alvo_de(p_sessao, p_conexao); v_local uuid;
begin
  if auth.uid() is null or alvo is null or alvo = auth.uid() then return; end if;
  v_local := coalesce((select local_id from visivel_sessoes where id = p_sessao), (select local_id from conexoes where id = p_conexao));
  insert into pessoas_denuncias(denunciante, denunciado, local_id, motivo, detalhe)
  values (auth.uid(), alvo, v_local, p_motivo, nullif(left(trim(coalesce(p_detalhe, '')), 500), ''));
  perform bloquear_pessoa(p_sessao, p_conexao);   -- denunciar já bloqueia
end $$;

-- Desbloquear: a pessoa vê só quantos bloqueou e pode limpar a lista (sem foto, sem nome).
create or replace function public.meus_bloqueios() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from pessoas_bloqueios where quem = auth.uid();
$$;
create or replace function public.desbloquear_todos() returns void
language sql security definer set search_path = public as $$
  delete from pessoas_bloqueios where quem = auth.uid();
$$;

-- 9) Foto privada (balde fotos-visivel, nome aleatório) -------------------------------------------------------
insert into storage.buckets (id, name, public) values ('fotos-visivel', 'fotos-visivel', false) on conflict (id) do update set public = false;

create or replace function public.pode_ver_foto_visivel(p_nome text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from visivel_sessoes s
     where s.foto_path = p_nome and s.encerrada_em is null and s.expira_em > now()
       and (s.user_id = auth.uid() or (
         exists (select 1 from visivel_sessoes me where me.user_id = auth.uid() and me.encerrada_em is null
                   and me.expira_em > now() and me.local_id = s.local_id)
         and not _bloqueado_entre(s.user_id, auth.uid())
         and (s.foto_modo = 'foto' or exists (select 1 from conexoes c where c.encerrada_em is null
               and ((c.user_a = s.user_id and c.user_b = auth.uid()) or (c.user_b = s.user_id and c.user_a = auth.uid())))))))
  or exists (  -- foto de quem está numa conversa ativa comigo
    select 1 from visivel_sessoes s join conexoes c on c.encerrada_em is null and s.id in (c.sessao_a, c.sessao_b)
     where s.foto_path = p_nome and auth.uid() in (c.user_a, c.user_b) and s.user_id <> auth.uid()
       and (c.expira_em > now() or (c.salva_a and c.salva_b)) and not _bloqueado_entre(c.user_a, c.user_b));
$$;

drop policy if exists fotos_visivel_ler on storage.objects;
create policy fotos_visivel_ler on storage.objects for select
  using (bucket_id = 'fotos-visivel' and (owner_id = auth.uid()::text or public.pode_ver_foto_visivel(name)));
drop policy if exists fotos_visivel_subir on storage.objects;
create policy fotos_visivel_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos-visivel');
drop policy if exists fotos_visivel_apagar on storage.objects;
create policy fotos_visivel_apagar on storage.objects for delete
  using (bucket_id = 'fotos-visivel' and owner_id = auth.uid()::text);

-- 10) Limpeza a cada 15 min (se o pg_cron estiver ligado) ----------------------------------------------------
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'quem-esta-aqui-limpeza';
    perform cron.schedule('quem-esta-aqui-limpeza', '*/15 * * * *', $c$
      update public.visivel_sessoes set encerrada_em = now() where encerrada_em is null and expira_em <= now();
      delete from public.conexao_mensagens m using public.conexoes c
       where m.conexao_id = c.id and c.expira_em < now() and not (c.salva_a and c.salva_b);
      update public.conexoes set encerrada_em = now()
       where encerrada_em is null and expira_em < now() and not (salva_a and salva_b);
      delete from public.acenos where criado_em < now() - interval '2 days';
    $c$);
  end if;
end $$;

-- 11) Permissões ---------------------------------------------------------------------------------------------
revoke all on function public._conta_equipe(), public._bloqueado_entre(uuid, uuid), public._recurso_liberado(uuid),
  public._sessao_ativa(uuid), public._alvo_de(uuid, uuid) from public, anon, authenticated;
revoke all on function public.ligar_modo_visivel(uuid, double precision, double precision, text, text, text, smallint, text),
  public.sumir_agora(), public.listar_visiveis(uuid), public.acenar(uuid), public.minha_conexao(uuid),
  public.listar_mensagens(uuid), public.enviar_mensagem(uuid, text), public.salvar_conexao(uuid),
  public.bloquear_pessoa(uuid, uuid), public.denunciar_pessoa(text, text, uuid, uuid),
  public.meus_bloqueios(), public.desbloquear_todos(), public.quem_esta_aqui_status(uuid) from public, anon;
grant execute on function public.ligar_modo_visivel(uuid, double precision, double precision, text, text, text, smallint, text),
  public.sumir_agora(), public.listar_visiveis(uuid), public.acenar(uuid), public.minha_conexao(uuid),
  public.listar_mensagens(uuid), public.enviar_mensagem(uuid, text), public.salvar_conexao(uuid),
  public.bloquear_pessoa(uuid, uuid), public.denunciar_pessoa(text, text, uuid, uuid),
  public.meus_bloqueios(), public.desbloquear_todos(), public.quem_esta_aqui_status(uuid) to authenticated;
grant execute on function public.pode_ver_foto_visivel(text) to authenticated;

notify pgrst, 'reload schema';

-- Conferência: deve voltar 13 funções e o balde privado.
select (select count(*) from pg_proc where proname in ('quem_esta_aqui_status','ligar_modo_visivel','sumir_agora','listar_visiveis','acenar',
          'minha_conexao','listar_mensagens','enviar_mensagem','salvar_conexao','bloquear_pessoa','denunciar_pessoa','meus_bloqueios','desbloquear_todos')) as funcoes,
       (select public from storage.buckets where id = 'fotos-visivel') as balde_publico;
