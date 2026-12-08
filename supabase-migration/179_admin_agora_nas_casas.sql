-- 179 · Modo equipe (dez/2026): "Agora nas casas" — quantas pessoas estão em cada casa hoje.
-- Só números por casa (check-ins de hoje, "Eu vou" de hoje, sinais do termômetro nas últimas 3h).
-- Nunca devolve quem é a pessoa: a equipe vê o movimento, não os nomes.
create or replace function public.admin_agora_nas_casas()
returns table(local_id uuid, nome text, cidade text, checkins_hoje int, vou_hoje int, sinais_3h int, lotacao_media numeric)
language sql stable security definer set search_path = public as $$
  with hoje as (select (now() at time zone 'America/Sao_Paulo')::date d),
  ck as (
    select c.local_id, count(*)::int n from checkins c, hoje
    where c.cancelado_em is null and (coalesce(c.validado_em, c.created_at) at time zone 'America/Sao_Paulo')::date = hoje.d
    group by 1),
  vou as (select p.local_id, count(*)::int n from presencas p, hoje where p.local_id is not null and p.data = hoje.d group by 1),
  ts as (
    select t.local_id, count(*)::int n, round(avg(t.lotacao)::numeric, 1) lot from termometro_sinais t
    where t.criado_em > now() - interval '3 hours' group by 1)
  select l.id, l.nome, l.cidade, coalesce(ck.n, 0), coalesce(vou.n, 0), coalesce(ts.n, 0), ts.lot
  from locais l
  left join ck on ck.local_id = l.id
  left join vou on vou.local_id = l.id
  left join ts on ts.local_id = l.id
  where public.is_admin() and (ck.n is not null or vou.n is not null or ts.n is not null)
  order by coalesce(ck.n, 0) + coalesce(vou.n, 0) + coalesce(ts.n, 0) desc
  limit 50;
$$;
revoke all on function public.admin_agora_nas_casas() from public, anon;
grant execute on function public.admin_agora_nas_casas() to authenticated;
