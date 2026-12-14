-- 193 · Avisos (push) por gosto de festa (14/12/2026).
-- Usa só os GOSTOS que a pessoa marcou (público e som que curte, em perfil_privado.gostos), e só de quem ligou
-- "Dicas do seu jeito" (profiles.recomendacoes_personalizadas). Nunca usa orientação sexual nem identidade de gênero.
drop function if exists public.push_tokens_para(text, uuid, text);
create or replace function public.push_tokens_para(p_tipo text, p_local uuid default null, p_cidade text default null, p_gostos text[] default null)
returns table(token text) language sql stable security definer set search_path = public as $$
  select distinct d.token
    from public.push_dispositivos d
    join public.push_preferencias p on p.user_id = d.user_id
   where d.ativo
     and ((p_tipo = 'festas' and p.festas) or (p_tipo = 'cupons' and p.cupons) or (p_tipo = 'lembretes' and p.lembretes)
          or (p_tipo = 'novidades' and p.novidades) or (p_tipo = 'marcas' and coalesce(p.marcas, false)))
     and (p_local is null or public.esteve_na_casa(d.user_id, p_local))
     and (chave_cidade(p_cidade) is null or chave_cidade(d.cidade) = chave_cidade(p_cidade))
     and (coalesce(array_length(p_gostos, 1), 0) = 0 or exists (
           select 1 from public.perfil_privado pp join public.profiles pr on pr.id = pp.user_id
            where pp.user_id = d.user_id and coalesce(pr.recomendacoes_personalizadas, false)
              and (coalesce(pp.gostos->'publico', '[]'::jsonb) ?| p_gostos or coalesce(pp.gostos->'musica', '[]'::jsonb) ?| p_gostos
                   or coalesce(pp.gostos->'experiencia', '[]'::jsonb) ?| p_gostos)));
$$;
revoke all on function public.push_tokens_para(text, uuid, text, text[]) from public, anon, authenticated;
grant execute on function public.push_tokens_para(text, uuid, text, text[]) to service_role;

-- Portal: quantos aparelhos por gosto (para o tipo e a cidade escolhidos). Só equipe; só números.
create or replace function public.push_gostos(p_tipo text, p_cidade text default null)
returns table(grupo text, gosto text, aparelhos int) language sql stable security definer set search_path = public as $$
  with alvo as (
    select distinct d.token, d.user_id
      from public.push_dispositivos d
      join public.push_preferencias p on p.user_id = d.user_id
     where public.is_admin() and d.ativo
       and ((p_tipo = 'festas' and p.festas) or (p_tipo = 'cupons' and p.cupons) or (p_tipo = 'lembretes' and p.lembretes)
            or (p_tipo = 'novidades' and p.novidades) or (p_tipo = 'marcas' and coalesce(p.marcas, false)))
       and (chave_cidade(p_cidade) is null or chave_cidade(d.cidade) = chave_cidade(p_cidade))
  )
  select g.grupo, g.valor, count(distinct a.token)::int
    from alvo a
    join public.perfil_privado pp on pp.user_id = a.user_id
    join public.profiles pr on pr.id = a.user_id and coalesce(pr.recomendacoes_personalizadas, false)
    cross join lateral (
      select 'publico' as grupo, jsonb_array_elements_text(coalesce(pp.gostos->'publico', '[]'::jsonb)) as valor
      union all select 'musica', jsonb_array_elements_text(coalesce(pp.gostos->'musica', '[]'::jsonb))
    ) g
   group by 1, 2
   order by 1, 3 desc;
$$;
revoke all on function public.push_gostos(text, text) from public, anon;
grant execute on function public.push_gostos(text, text) to authenticated;

alter table public.push_envios add column if not exists gostos text[];
