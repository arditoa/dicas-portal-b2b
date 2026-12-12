-- Migração 187 — Instagram da casa: o status passa a devolver até quando a conexão vale (expira_em).
-- Roda sozinha. Não mexe em dados; só troca a função de leitura.
create or replace function public.ig_status_da_casa(p_local uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when public.pode_instagram_da_casa(p_local) then
    coalesce((select jsonb_build_object('conectado', true, 'username', username, 'desde', conectado_em,
                                        'expira_em', expira_em,
                                        'vencido', expira_em is not null and expira_em < now())
                from public.ig_contas where local_id = p_local), jsonb_build_object('conectado', false))
  end;
$$;
revoke execute on function public.ig_status_da_casa(uuid) from public, anon;
grant execute on function public.ig_status_da_casa(uuid) to authenticated;
