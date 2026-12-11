-- 174 — 03/12/2026 (Andrea): "Nome na lista" da AGENDA do bar pelo próprio app (antes ia para o WhatsApp).
-- Reaproveita o "Eu vou" (public.presencas, migração 113): pedir o nome na lista = marcar "Eu vou" + na_lista.
-- A casa vê a lista da noite no Modo parceiro › Porta e marca quem chegou. Aditiva; seguro rodar mais de uma vez.
begin;

alter table public.presencas add column if not exists na_lista boolean not null default false;
alter table public.presencas add column if not exists acompanhantes smallint not null default 0;
alter table public.presencas add column if not exists lista_check_em timestamptz;

-- Cliente: coloca o nome na lista de uma noite da agenda (só se a casa marcou "Nome na lista" nesse dia).
create or replace function public.pedir_lista_agenda(p_agenda uuid, p_data date, p_acompanhantes int default 0)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_eu uuid := auth.uid(); v_local uuid; v_lista boolean;
begin
  if v_eu is null then raise exception 'Entre na sua conta para colocar o nome na lista.'; end if;
  select local_id, coalesce(lista, false) into v_local, v_lista from public.agenda_semanal where id = p_agenda and ativo;
  if v_local is null then raise exception 'Esta programação não está mais no ar.'; end if;
  if not v_lista then raise exception 'Esta noite não tem lista.'; end if;
  if p_data < current_date then raise exception 'Esta noite já passou.'; end if;
  perform public.marcar_eu_vou(null, p_agenda, p_data, null);   -- cria/renova a presença (mesmas regras do "Eu vou")
  update public.presencas
     set na_lista = true, acompanhantes = greatest(0, least(coalesce(p_acompanhantes, 0), 5)), updated_at = now()
   where user_id = v_eu and agenda_id = p_agenda and data = p_data;
  return jsonb_build_object('ok', true);
end $$;
grant execute on function public.pedir_lista_agenda(uuid, date, int) to authenticated;

create or replace function public.sair_lista_agenda(p_agenda uuid, p_data date)
returns void language sql security definer set search_path = public as $$
  update public.presencas set na_lista = false, acompanhantes = 0, updated_at = now()
   where user_id = auth.uid() and agenda_id = p_agenda and data = p_data and lista_check_em is null;
$$;
grant execute on function public.sair_lista_agenda(uuid, date) to authenticated;

-- Casa (dono ou equipe com permissão de porta/lista): a lista da noite.
create or replace function public.lista_agenda_da_casa(p_local uuid, p_data date default current_date)
returns table (presenca_id uuid, nome text, acompanhantes smallint, chegou_em timestamptz, atracao text, criado_em timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.pode_no_local(p_local, 'porta') or public.pode_no_local(p_local, 'lista_vip')) then
    raise exception 'Sem permissão.';
  end if;
  return query
  select p.id, coalesce(nullif(trim(pr.social_name), ''), nullif(trim(pr.nome_social), ''), pr.full_name, 'Cliente'),
         p.acompanhantes, p.lista_check_em, a.titulo, p.created_at
    from public.presencas p
    join public.agenda_semanal a on a.id = p.agenda_id
    left join public.profiles pr on pr.id = p.user_id
   where a.local_id = p_local and p.data = p_data and p.na_lista
   order by 2;
end $$;
grant execute on function public.lista_agenda_da_casa(uuid, date) to authenticated;

create or replace function public.marcar_chegada_lista_agenda(p_presenca uuid, p_chegou boolean default true)
returns void language plpgsql security definer set search_path = public as $$
declare v_local uuid;
begin
  select a.local_id into v_local from public.presencas p join public.agenda_semanal a on a.id = p.agenda_id where p.id = p_presenca;
  if v_local is null or not (public.pode_no_local(v_local, 'porta') or public.pode_no_local(v_local, 'lista_vip')) then
    raise exception 'Sem permissão.';
  end if;
  update public.presencas set lista_check_em = case when p_chegou then now() else null end where id = p_presenca;
end $$;
grant execute on function public.marcar_chegada_lista_agenda(uuid, boolean) to authenticated;

commit;
