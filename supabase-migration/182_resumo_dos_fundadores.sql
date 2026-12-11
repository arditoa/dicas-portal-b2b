-- 182 · Resumo do dia dos fundadores do Dicas (dez/2026). Rodar DEPOIS da 181, inteira, no SQL Editor.
-- Todo dia às 8h30 (Brasília) uma notificação vai para os celulares dos fundadores, pelo telefone cadastrado na conta do app.
-- Tocar abre a tela "Resumo do dia" com o quadro completo: receita, crescimento, movimento, entrega justa, vagas e pendências.
-- Às segundas, o resumo é da semana anterior, comparada com a de antes.
-- Só números somados e nome de casa quando é para agir. Nunca nome de cliente, orientação, quem fez check-in nem telefone.
-- Quem recebe: tabela resumo_destinatarios (trocar ou desligar um número lá, ou pelo Modo equipe › Resumo do dia).

-- 1) Quem recebe -------------------------------------------------------------------------------------------
create table if not exists public.resumo_destinatarios (
  telefone text primary key check (telefone ~ '^[0-9]{10,11}$'),   -- DDD + número, só dígitos
  nome text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
alter table public.resumo_destinatarios enable row level security;
drop policy if exists resumo_destinatarios_admin on public.resumo_destinatarios;
create policy resumo_destinatarios_admin on public.resumo_destinatarios for all using (public.is_admin()) with check (public.is_admin());
insert into public.resumo_destinatarios (telefone) values ('11988883223'), ('11976644694'), ('11978810010'), ('11976002048')
on conflict (telefone) do nothing;

-- Telefone da conta (só dígitos, últimos 11) ---------------------------------------------------------------
create or replace function public._tel11(p text) returns text language sql immutable as $$
  select nullif(right(regexp_replace(coalesce(p, ''), '\D', '', 'g'), 11), '');
$$;

create or replace function public._eh_fundador_do_resumo(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles p join resumo_destinatarios r on r.ativo
     and (r.telefone = public._tel11(p.telefone) or r.telefone = public._tel11(p.phone))
    where p.id = p_user);
$$;
revoke all on function public._eh_fundador_do_resumo(uuid) from public, anon, authenticated;

-- 2) Os dados (interno) ------------------------------------------------------------------------------------
create or replace function public._dados_resumo_fundadores()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_segunda boolean := extract(isodow from (now() at time zone 'America/Sao_Paulo')) = 1;
  -- Período: ontem (ou a semana passada, às segundas) e o período anterior do mesmo tamanho, para comparar.
  v_ini date := case when v_segunda then v_hoje - 7 else v_hoje - 1 end;
  v_fim date := v_hoje;
  v_ini_ant date := case when v_segunda then v_hoje - 14 else v_hoje - 2 end;
  v_t_ini timestamptz; v_t_fim timestamptz; v_t_ant timestamptz;
  r jsonb;
begin
  v_t_ini := v_ini::timestamp at time zone 'America/Sao_Paulo';
  v_t_fim := v_fim::timestamp at time zone 'America/Sao_Paulo';
  v_t_ant := v_ini_ant::timestamp at time zone 'America/Sao_Paulo';
  with pagas as (
    select l.* from locais l
    where l.status = 'aprovado' and l.plano_comercial in ('fundador', 'premium', 'intermediario') and coalesce(l.plano_comercial_status::text, 'ativo') = 'ativo'
  ),
  entrega as (
    select e.local_id, e.secao, e.exibicoes, e.justo from public._entrega_vitrine(30, null) e
    where e.local_id in (select id from pagas) and e.secao not like 'patrocinio:%' and e.justo >= 15
  ),
  abaixo as (
    select l.nome, min(round(100 * e.exibicoes / nullif(e.justo, 0))) pct
    from entrega e join locais l on l.id = e.local_id
    where e.exibicoes < 0.8 * e.justo
      and not exists (select 1 from vitrine_compensacao c where c.local_id = e.local_id and c.ate > now())
    group by l.nome
  ),
  cidades_pagas as (
    select initcap(trim(cidade)) cidade,
      count(*) filter (where plano_comercial = 'fundador') fundador,
      count(*) filter (where plano_comercial = 'premium') premium,
      count(*) filter (where plano_comercial = 'intermediario') intermediario
    from pagas group by 1
  )
  select jsonb_build_object(
    'data', v_hoje, 'semanal', v_segunda,
    'periodo', case when v_segunda then 'semana passada' else 'ontem' end,
    'receita', jsonb_build_object(
      'pagas', (select count(*) from pagas),
      'fundador', (select count(*) from pagas where plano_comercial = 'fundador'),
      'premium', (select count(*) from pagas where plano_comercial = 'premium'),
      'intermediario', (select count(*) from pagas where plano_comercial = 'intermediario'),
      -- Estimada pelo preço de tabela dos planos (Fundador 349,90 · Premium 499 · Intermediário 359). Os Patrocínios Master
      -- no ar vêm contados à parte (podem ser cortesia ou parceria), sem entrar na receita.
      'mensal_estimada', (select coalesce(sum(case plano_comercial when 'fundador' then 349.90 when 'premium' then 499 when 'intermediario' then 359 end), 0) from pagas),
      'masters_no_ar', (select count(*) from categoria_patrocinio cp where coalesce(cp.ativo, true)
                         and (cp.inicio is null or cp.inicio <= now()) and (cp.fim is null or cp.fim >= now())),
      'vencidas', (select count(*) from pagas where plano_vence_em < now()),
      'vencem_7d', (select count(*) from pagas where plano_vence_em between now() and now() + interval '7 days'),
      'sem_vencimento', (select count(*) from pagas where plano_vence_em is null),
      'esperando_pagamento', (select count(*) from locais where plano_comercial_status = 'aguardando_pagamento'),
      'querem_plano', (select count(*) from locais where plano_comercial_status = 'interesse'),
      'taxa_ingressos_centavos', (select coalesce(sum(taxa_centavos), 0) from ingresso_pedidos where status = 'pago' and pago_em >= v_t_ini and pago_em < v_t_fim),
      'taxa_ingressos_mes_centavos', (select coalesce(sum(taxa_centavos), 0) from ingresso_pedidos where status = 'pago'
                                       and pago_em >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')),
    'crescimento', jsonb_build_object(
      'contas', (select count(*) from profiles where created_at >= v_t_ini and created_at < v_t_fim),
      'contas_antes', (select count(*) from profiles where created_at >= v_t_ant and created_at < v_t_ini),
      'contas_7d', (select count(*) from profiles where created_at > now() - interval '7 days'),
      'contas_total', (select count(*) from profiles),
      'casas_novas', (select count(*) from locais where created_at >= v_t_ini and created_at < v_t_fim),
      'casas_no_ar', (select count(*) from locais where status = 'aprovado'),
      'cidades', (select count(distinct lower(trim(cidade))) from locais where status = 'aprovado' and coalesce(trim(cidade), '') <> '')),
    'movimento', jsonb_build_object(
      'checkins', (select count(*) from checkins where created_at >= v_t_ini and created_at < v_t_fim and cancelado_em is null),
      'checkins_antes', (select count(*) from checkins where created_at >= v_t_ant and created_at < v_t_ini and cancelado_em is null),
      'eu_vou', (select count(*) from presencas where data >= v_ini and data < v_fim),
      'ingressos', (select count(*) from ingressos where status in ('valido', 'usado') and not cortesia and created_at >= v_t_ini and created_at < v_t_fim),
      'festas_7d', (select count(*) from eventos where status = 'aprovado' and data_inicio between now() and now() + interval '7 days'),
      'mais_movimentada', (select l.nome from checkins c join locais l on l.id = c.local_id
                            where c.created_at >= v_t_ini and c.created_at < v_t_fim and c.cancelado_em is null
                            group by l.nome order by count(*) desc limit 1)),
    'entrega', jsonb_build_object(
      'abaixo', (select count(*) from abaixo),
      'casas', (select coalesce(jsonb_agg(jsonb_build_object('nome', a.nome, 'pct', a.pct) order by a.pct), '[]'::jsonb) from (select * from abaixo order by pct limit 3) a)),
    'vagas', (select coalesce(jsonb_agg(jsonb_build_object('cidade', c.cidade, 'fundador', c.fundador, 'premium', c.premium, 'intermediario', c.intermediario)
                                        order by c.fundador + c.premium + c.intermediario desc), '[]'::jsonb) from cidades_pagas c),
    'pendencias', jsonb_build_object(
      'casas', (select count(*) from locais where status = 'pendente'),
      'festas', (select count(*) from eventos where status = 'pendente'),
      'acoes_marca', (select count(*) from acoes_marca where ativa and not mostrar_no_app and acoes_marca.fim >= v_hoje),
      'denuncias', (select count(*) from denuncias where status = 'aberta') + (select count(*) from ocorrencias where status = 'recebida'),
      'reservas_vencendo', (select count(*) from vaga_reserva where status = 'reservada' and expira_em < now() + interval '24 hours'))
  ) into r;
  return r;
end;
$$;
revoke all on function public._dados_resumo_fundadores() from public, anon, authenticated;

-- Para a tela "Resumo do dia": só a equipe ou quem está na lista de fundadores.
create or replace function public.resumo_fundadores_hoje()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.is_admin() or public._eh_fundador_do_resumo(auth.uid())) then
    raise exception 'Só para os fundadores do Dicas.' using errcode = '42501';
  end if;
  return public._dados_resumo_fundadores();
end;
$$;
revoke all on function public.resumo_fundadores_hoje() from public, anon;
grant execute on function public.resumo_fundadores_hoje() to authenticated;

-- 3) A notificação (título até 60, texto até 170 caracteres) ------------------------------------------------
create or replace function public.texto_push_fundadores()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare d jsonb := public._dados_resumo_fundadores(); pend int; partes text[] := '{}';
begin
  pend := (d->'pendencias'->>'casas')::int + (d->'pendencias'->>'festas')::int + (d->'pendencias'->>'denuncias')::int;
  partes := partes || ((d->'receita'->>'pagas') || ' pagando');
  partes := partes || ('+' || (d->'crescimento'->>'contas') || ' contas');
  partes := partes || ((d->'movimento'->>'checkins') || ' check-ins');
  if (d->'entrega'->>'abaixo')::int > 0 then partes := partes || ((d->'entrega'->>'abaixo') || ' abaixo do combinado'); end if;
  if pend > 0 then partes := partes || (pend || ' pendência' || case when pend > 1 then 's' else '' end); end if;
  return jsonb_build_object(
    'titulo', case when (d->>'semanal')::boolean then '☀️ Dicas · resumo da semana' else '☀️ Dicas · resumo do dia' end,
    'corpo', initcap(d->>'periodo') || ': ' || array_to_string(partes, ' · ') || '. Toque para ver tudo.');
end;
$$;
revoke all on function public.texto_push_fundadores() from public, anon, authenticated;

create or replace function public.enviar_resumo_fundadores()
returns integer language plpgsql security definer set search_path = public as $$
declare t jsonb := public.texto_push_fundadores(); tokens text[];
begin
  select array_agg(distinct d.token) into tokens
    from push_dispositivos d join profiles p on p.id = d.user_id
    join resumo_destinatarios r on r.ativo and (r.telefone = public._tel11(p.telefone) or r.telefone = public._tel11(p.phone))
   where d.ativo;
  if tokens is null then return 0; end if;
  return public.enviar_push_expo(tokens, t->>'titulo', t->>'corpo', '/resumo-do-dia', 'lembretes');
end;
$$;
revoke all on function public.enviar_resumo_fundadores() from public, anon, authenticated;

-- Botão "Mandar agora" na tela (equipe ou fundador da lista).
create or replace function public.mandar_resumo_fundadores_agora()
returns integer language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_admin() or public._eh_fundador_do_resumo(auth.uid())) then
    raise exception 'Só para os fundadores do Dicas.' using errcode = '42501';
  end if;
  return public.enviar_resumo_fundadores();
end;
$$;
revoke all on function public.mandar_resumo_fundadores_agora() from public, anon;
grant execute on function public.mandar_resumo_fundadores_agora() to authenticated;

-- Quem da lista já tem conta com o telefone e celular com notificação ligada (para a tela mostrar quem falta).
create or replace function public.resumo_destinatarios_status()
returns table(telefone text, nome text, ativo boolean, tem_conta boolean, aparelhos int)
language sql stable security definer set search_path = public as $$
  select r.telefone, r.nome, r.ativo,
    exists (select 1 from profiles p where r.telefone in (public._tel11(p.telefone), public._tel11(p.phone))),
    (select count(*)::int from push_dispositivos d join profiles p on p.id = d.user_id
      where d.ativo and r.telefone in (public._tel11(p.telefone), public._tel11(p.phone)))
  from resumo_destinatarios r
  where public.is_admin() or public._eh_fundador_do_resumo(auth.uid())
  order by r.criado_em;
$$;
revoke all on function public.resumo_destinatarios_status() from public, anon;
grant execute on function public.resumo_destinatarios_status() to authenticated;

-- 4) Agendar às 8h30 de Brasília (11h30 UTC) ---------------------------------------------------------------
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'resumo-fundadores-8h30';
    perform cron.schedule('resumo-fundadores-8h30', '30 11 * * *', 'select public.enviar_resumo_fundadores()');
    raise notice 'Agendado: resumo dos fundadores todo dia às 8h30.';
  else
    raise notice 'pg_cron desligado: ligue em Database › Extensions e rode esta migração de novo para agendar.';
  end if;
end $$;

-- Conferência: deve mostrar o resumo de hoje e a lista dos 4 telefones.
select public._dados_resumo_fundadores() as resumo_de_hoje;
select telefone, ativo from public.resumo_destinatarios;
