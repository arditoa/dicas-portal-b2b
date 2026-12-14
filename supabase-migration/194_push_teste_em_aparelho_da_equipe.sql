-- 194 · Avisos: "Testar em" qualquer aparelho da equipe (14/12/2026).
-- Lista os aparelhos com avisos ligados de quem é da equipe Dicas (admin) ou dono de casa parceira,
-- para o teste chegar no celular certo (ex.: o da Andrea logado como Vezpa). Nunca devolve o token.
create or replace function public.push_aparelhos_teste()
returns table(id uuid, rotulo text) language sql stable security definer set search_path = public as $$
  select d.id,
         coalesce(nullif(trim(pr.social_name), ''), nullif(trim(pr.full_name), ''), 'Sem nome')
           || coalesce(' · ' || (select string_agg(l.nome, ', ') from public.locais l where l.owner_id = d.user_id), case when pr.role = 'admin' then ' · equipe Dicas' else '' end)
           || ' · ' || coalesce(case d.plataforma when 'ios' then 'iPhone' when 'android' then 'Android' end, 'celular')
           || ' (' || to_char(d.atualizado_em at time zone 'America/Sao_Paulo', 'DD/MM') || ')'
    from public.push_dispositivos d
    join public.profiles pr on pr.id = d.user_id
   where public.is_admin() and d.ativo
     and (pr.role = 'admin' or exists (select 1 from public.locais l where l.owner_id = d.user_id))
   order by d.atualizado_em desc;
$$;
revoke all on function public.push_aparelhos_teste() from public, anon;
grant execute on function public.push_aparelhos_teste() to authenticated;

-- Usada pela função enviar-push (service role): só devolve tokens de aparelhos permitidos para teste.
create or replace function public.push_tokens_teste(p_ids uuid[])
returns table(token text) language sql stable security definer set search_path = public as $$
  select d.token
    from public.push_dispositivos d
    join public.profiles pr on pr.id = d.user_id
   where d.id = any(p_ids) and d.ativo
     and (pr.role = 'admin' or exists (select 1 from public.locais l where l.owner_id = d.user_id));
$$;
revoke all on function public.push_tokens_teste(uuid[]) from public, anon, authenticated;
grant execute on function public.push_tokens_teste(uuid[]) to service_role;
