-- 192 · Avisos (push) por cidade (14/12/2026).
-- Cada aparelho guarda a CIDADE que o app está mostrando (a escolhida à mão ou a da localização), nunca a posição.
-- A equipe escolhe a cidade no Portal ADM › Avisos; sem cidade, vai para todos como antes.
alter table public.push_dispositivos add column if not exists cidade text, add column if not exists cidade_em timestamptz;

create or replace function public.chave_cidade(p text) returns text
language sql immutable set search_path = public as $$
  select nullif(lower(translate(trim(coalesce(p, '')),
    'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ',
    'aaaaaeeeeiiiiooooouuuucaaaaaeeeeiiiiooooouuuuc')), '');
$$;

-- App: o aparelho avisa em que cidade está o app (só o dono do token).
create or replace function public.push_definir_cidade(p_token text, p_cidade text) returns void
language sql security definer set search_path = public as $$
  update public.push_dispositivos
     set cidade = nullif(trim(left(coalesce(p_cidade, ''), 80)), ''), cidade_em = now()
   where token = p_token and user_id = auth.uid()
     and coalesce(chave_cidade(cidade), '') is distinct from coalesce(chave_cidade(p_cidade), '');
$$;
revoke all on function public.push_definir_cidade(text, text) from public, anon;
grant execute on function public.push_definir_cidade(text, text) to authenticated;

-- Lista de quem recebe, agora com cidade opcional (a Edge Function "enviar-push" chama com o service role).
drop function if exists public.push_tokens_para(text, uuid);
create or replace function public.push_tokens_para(p_tipo text, p_local uuid default null, p_cidade text default null)
returns table(token text) language sql stable security definer set search_path = public as $$
  select distinct d.token
    from public.push_dispositivos d
    join public.push_preferencias p on p.user_id = d.user_id
   where d.ativo
     and ((p_tipo = 'festas' and p.festas) or (p_tipo = 'cupons' and p.cupons) or (p_tipo = 'lembretes' and p.lembretes)
          or (p_tipo = 'novidades' and p.novidades) or (p_tipo = 'marcas' and coalesce(p.marcas, false)))
     and (p_local is null or public.esteve_na_casa(d.user_id, p_local))
     and (chave_cidade(p_cidade) is null or chave_cidade(d.cidade) = chave_cidade(p_cidade));
$$;
revoke all on function public.push_tokens_para(text, uuid, text) from public, anon, authenticated;
grant execute on function public.push_tokens_para(text, uuid, text) to service_role;

-- Portal: quantos aparelhos por cidade aceitaram cada tipo (só equipe).
create or replace function public.push_cidades(p_tipo text)
returns table(cidade text, aparelhos int) language sql stable security definer set search_path = public as $$
  select coalesce(min(d.cidade), 'Sem cidade') as cidade, count(distinct d.token)::int
    from public.push_dispositivos d
    join public.push_preferencias p on p.user_id = d.user_id
   where public.is_admin() and d.ativo
     and ((p_tipo = 'festas' and p.festas) or (p_tipo = 'cupons' and p.cupons) or (p_tipo = 'lembretes' and p.lembretes)
          or (p_tipo = 'novidades' and p.novidades) or (p_tipo = 'marcas' and coalesce(p.marcas, false)))
   group by chave_cidade(d.cidade)
   order by 2 desc;
$$;
revoke all on function public.push_cidades(text) from public, anon;
grant execute on function public.push_cidades(text) to authenticated;

alter table public.push_envios add column if not exists cidade text;
