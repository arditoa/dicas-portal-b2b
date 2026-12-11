-- 181 · Modo equipe (dez/2026): Mapa de vagas, Recibo de entrega e rodízio que se compensa.
-- Rodar inteira no SQL Editor do Supabase. Só cria coisas novas: não apaga nem muda nenhum dado.
--
-- 1) vaga_reserva ........... vaga segura por 48h durante a negociação + lista de espera (só a equipe vê).
-- 2) vitrine_compensacao .... "Compensar": a casa ganha um cartão extra no carrossel até a data (só a equipe edita).
-- 3) _entrega_vitrine ....... conta exibições e toques por casa e por espaço, e a PARTE JUSTA de cada uma:
--                            em cada dia, o total de exibições do espaço dividido pelas casas que já estavam nele.
--                            Casa que entrou no meio do período só é comparada a partir do dia em que entrou.
-- 4) admin_entrega_vitrine .. a lista para a equipe (Recibo de entrega).
-- 5) minha_entrega_vitrine .. o recibo da própria casa (Modo parceiro), só com permissão "resultados".
-- 6) vitrine_ordem_justa .... para o app público: a ordem de quem apareceu menos em 7 dias (sem números)
--                            e quem está em compensação. Nunca devolve contagens nem nomes.

-- 1) Reservas e lista de espera ------------------------------------------------------------------
create table if not exists public.vaga_reserva (
  id uuid primary key default gen_random_uuid(),
  cidade text not null,
  categoria text not null,            -- categoria real (lugares, eventos…) ou '__app' para o Fundador (vale para a cidade toda)
  plano text not null check (plano in ('fundador', 'premium', 'intermediario', 'master')),
  status text not null default 'reservada' check (status in ('reservada', 'espera', 'fechada', 'cancelada')),
  local_id uuid references public.locais(id) on delete set null,
  contato text,
  telefone text,
  nota text,
  expira_em timestamptz,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists vaga_reserva_busca on public.vaga_reserva (cidade, categoria, plano, status);
alter table public.vaga_reserva enable row level security;
drop policy if exists vaga_reserva_admin on public.vaga_reserva;
create policy vaga_reserva_admin on public.vaga_reserva for all using (public.is_admin()) with check (public.is_admin());

-- 2) Compensação ----------------------------------------------------------------------------------
create table if not exists public.vitrine_compensacao (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locais(id) on delete cascade,
  secao text not null default '*',    -- 'destaques:bares', 'home:destaques'… ou '*' (todos os carrosséis da casa)
  ate timestamptz not null,
  motivo text,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);
create index if not exists vitrine_compensacao_ate on public.vitrine_compensacao (ate);
alter table public.vitrine_compensacao enable row level security;
drop policy if exists vitrine_compensacao_admin on public.vitrine_compensacao;
create policy vitrine_compensacao_admin on public.vitrine_compensacao for all using (public.is_admin()) with check (public.is_admin());

-- 3) Conta base (interna) -------------------------------------------------------------------------
create or replace function public._entrega_vitrine(p_dias int, p_local uuid default null)
returns table(local_id uuid, secao text, exibicoes int, cliques int, justo numeric, dias int)
language sql stable security definer set search_path = public as $$
  with base as (
    select v.local_id, v.secao, v.tipo, (v.created_at at time zone 'America/Sao_Paulo')::date dia
    from vitrine_eventos v
    where v.local_id is not null
      and v.created_at > now() - make_interval(days => greatest(coalesce(p_dias, 30), 1))
  ),
  dia_loc as (
    select b.secao, b.dia, b.local_id, count(*) filter (where b.tipo = 'exibicao')::int n
    from base b group by 1, 2, 3
  ),
  primeiro as (
    select d.secao, d.local_id, min(d.dia) d0 from dia_loc d where d.n > 0 group by 1, 2
  ),
  dia_sec as (
    select d.secao, d.dia, sum(d.n)::numeric total,
      (select count(*) from primeiro p where p.secao = d.secao and p.d0 <= d.dia) part
    from dia_loc d group by 1, 2
  ),
  justo as (
    select p.secao, p.local_id, sum(ds.total / nullif(ds.part, 0)) justo, count(*)::int dias
    from primeiro p join dia_sec ds on ds.secao = p.secao and ds.dia >= p.d0
    group by 1, 2
  ),
  tot as (
    select b.secao, b.local_id,
      count(*) filter (where b.tipo = 'exibicao')::int ex,
      count(*) filter (where b.tipo = 'clique')::int cl
    from base b group by 1, 2
  )
  select t.local_id, t.secao, t.ex, t.cl, round(coalesce(j.justo, 0), 1), coalesce(j.dias, 0)
  from tot t left join justo j on j.secao = t.secao and j.local_id = t.local_id
  where p_local is null or t.local_id = p_local;
$$;
revoke all on function public._entrega_vitrine(int, uuid) from public, anon, authenticated;

-- 4) Recibo de entrega para a equipe --------------------------------------------------------------
create or replace function public.admin_entrega_vitrine(p_dias int default 30)
returns table(local_id uuid, nome text, cidade text, categoria text, plano text, plano_status text,
              secao text, exibicoes int, cliques int, justo numeric, dias int, compensando_ate timestamptz)
language sql stable security definer set search_path = public as $$
  select e.local_id, l.nome, l.cidade, l.categoria::text, l.plano_comercial::text, l.plano_comercial_status::text,
         e.secao, e.exibicoes, e.cliques, e.justo, e.dias,
         (select max(c.ate) from vitrine_compensacao c
           where c.local_id = e.local_id and c.ate > now() and (c.secao = '*' or c.secao = e.secao))
  from public._entrega_vitrine(p_dias, null) e
  join locais l on l.id = e.local_id
  where public.is_admin()
  order by l.nome, e.secao;
$$;
revoke all on function public.admin_entrega_vitrine(int) from public, anon;
grant execute on function public.admin_entrega_vitrine(int) to authenticated;

-- 5) Recibo da própria casa (Modo parceiro) -------------------------------------------------------
create or replace function public.minha_entrega_vitrine(p_local uuid, p_dias int default 30)
returns table(secao text, exibicoes int, cliques int, justo numeric, dias int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.pode_no_local(p_local, 'resultados') or public.is_admin()) then
    raise exception 'Sem permissão';
  end if;
  return query select e.secao, e.exibicoes, e.cliques, e.justo, e.dias from public._entrega_vitrine(p_dias, p_local) e order by e.exibicoes desc;
end;
$$;
revoke all on function public.minha_entrega_vitrine(uuid, int) from public, anon;
grant execute on function public.minha_entrega_vitrine(uuid, int) to authenticated;

-- 6) Ordem justa para o app público (sem números) -------------------------------------------------
create or replace function public.vitrine_ordem_justa(p_secao text)
returns table(local_id uuid, posicao int, compensar boolean)
language sql stable security definer set search_path = public as $$
  with n as (
    select v.local_id, count(*) ex from vitrine_eventos v
    where v.secao = p_secao and v.tipo = 'exibicao' and v.local_id is not null and v.created_at > now() - interval '7 days'
    group by 1
  ),
  comp as (
    select distinct c.local_id from vitrine_compensacao c where c.ate > now() and (c.secao = '*' or c.secao = p_secao)
  )
  select coalesce(n.local_id, comp.local_id), (row_number() over (order by coalesce(n.ex, 0), coalesce(n.local_id, comp.local_id)))::int,
         comp.local_id is not null
  from n full join comp on comp.local_id = n.local_id;
$$;
revoke all on function public.vitrine_ordem_justa(text) from public;
grant execute on function public.vitrine_ordem_justa(text) to anon, authenticated;

-- Conferência: as 3 linhas abaixo devem aparecer.
select 'vaga_reserva' ok where to_regclass('public.vaga_reserva') is not null
union all select 'vitrine_compensacao' where to_regclass('public.vitrine_compensacao') is not null
union all select 'admin_entrega_vitrine' where to_regprocedure('public.admin_entrega_vitrine(int)') is not null;
