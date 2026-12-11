-- 165 — Visitas de quem pediu Lista VIP (aba Aprovações redesenhada, 01/12/2026). Rode depois da 145.
-- Seguro rodar mais de uma vez. Só leitura: não muda nenhuma tabela.
--
-- A aba Aprovações mostra, em cada pedido esperando, "Primeira vez" ou "N visitas" NESTA casa.
-- visitas_na_casa (145) continua fechada para o app; esta função devolve SÓ o número, por pedido,
-- e só para quem pode responder a Lista VIP ou trabalhar na porta deste local.
-- Não devolve nome, contato nem nada do perfil. Pedidos de outros locais são ignorados.

create or replace function public.visitas_dos_pedidos_vip(p_local uuid, p_pedidos uuid[])
returns table (pedido_id uuid, visitas integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.pode_no_local(p_local, 'lista_vip') or public.pode_no_local(p_local, 'porta')) then
    raise exception 'Sem permissão para ver a Lista VIP deste local.';
  end if;
  if coalesce(array_length(p_pedidos, 1), 0) > 300 then
    raise exception 'Pedidos demais de uma vez.';
  end if;
  return query
  select s.id, public.visitas_na_casa(p_local, s.user_id, '-infinity'::timestamptz)
    from public.listas_vip_solicitacoes s
    join public.listas_vip lv on lv.id = s.lista_vip_id
    join public.eventos e on e.id = lv.evento_id
   where s.id = any (p_pedidos)
     and e.local_id = p_local;
end;
$$;

revoke all on function public.visitas_dos_pedidos_vip(uuid, uuid[]) from public, anon;
grant execute on function public.visitas_dos_pedidos_vip(uuid, uuid[]) to authenticated;

-- Conferência: deve aparecer 1 linha com a função.
select proname, prosecdef as security_definer from pg_proc where proname = 'visitas_dos_pedidos_vip';
