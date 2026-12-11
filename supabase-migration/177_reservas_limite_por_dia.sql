-- 177 — Reservas: limite de reservas por dia em cada área (o bar escolhe) e vagas restantes para o app.
-- 05/12/2026. Rodar no Supabase › SQL Editor ANTES de publicar o app (eas update).
-- Não apaga nada: só cria uma coluna, uma função nova e acrescenta uma checagem em pedir_reserva.

-- 1) Quantas reservas cada área aceita por dia (vazio = sem limite).
alter table public.reserva_areas add column if not exists max_reservas_dia integer
  check (max_reservas_dia is null or max_reservas_dia > 0);

-- 2) Vagas que ainda restam numa área num dia (null = sem limite). Conta pedidos aguardando e confirmados.
create or replace function public.vagas_reserva_area(p_area uuid, p_data date)
returns integer
language sql
stable
security definer
set search_path to 'public'
as $$
  select case when a.max_reservas_dia is null then null
              else greatest(0, a.max_reservas_dia - (
                select count(*) from public.reservas r
                 where r.area_id = a.id and r.data = p_data and r.status in ('aguardando', 'confirmada'))::int)
         end
    from public.reserva_areas a
   where a.id = p_area;
$$;
grant execute on function public.vagas_reserva_area(uuid, date) to anon, authenticated;

-- 3) pedir_reserva: mesma função de antes + recusa quando a área já lotou no dia.
create or replace function public.pedir_reserva(p_area uuid, p_data date, p_horario time without time zone, p_pessoas integer, p_ocasiao text default null::text, p_observacao text default null::text)
 returns uuid
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  a public.reserva_areas;
  c public.reserva_config;
  v_nome text;
  v_tel text;
  v_quando timestamp;
  v_agora timestamp := now() at time zone 'America/Sao_Paulo';
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta para reservar.'; end if;
  select * into a from public.reserva_areas where id = p_area and ativo;
  if a.id is null then raise exception 'Esta área não está aceitando reservas.'; end if;
  select * into c from public.reserva_config where local_id = a.local_id;
  if c.local_id is null or c.modo <> 'app' then raise exception 'Esta casa não recebe reservas pelo app.'; end if;
  if not public.local_tem_plano_pago(a.local_id) then raise exception 'Esta casa não está recebendo reservas agora.'; end if;

  if not (extract(dow from p_data)::smallint = any(c.dias_semana)) then raise exception 'A casa não recebe reservas neste dia da semana.'; end if;
  if p_data > (v_agora::date + c.dias_a_frente) then raise exception 'Dá para reservar com até % dias de antecedência.', c.dias_a_frente; end if;
  if p_horario < a.hora_inicio or p_horario > a.hora_limite then
    raise exception 'Nesta área, a reserva é das % às %.', to_char(a.hora_inicio, 'HH24:MI'), to_char(a.hora_limite, 'HH24:MI');
  end if;
  v_quando := p_data + p_horario;
  if v_quando < v_agora + make_interval(hours => c.antecedencia_horas) then
    raise exception 'Reserve com pelo menos % hora(s) de antecedência.', c.antecedencia_horas;
  end if;
  if p_pessoas < a.min_pessoas or p_pessoas > least(coalesce(a.max_pessoas, c.max_pessoas), c.max_pessoas) then
    raise exception 'Nesta área, de % a % pessoas.', a.min_pessoas, least(coalesce(a.max_pessoas, c.max_pessoas), c.max_pessoas);
  end if;
  -- 177: limite de reservas por dia na área
  if a.max_reservas_dia is not null and (
       select count(*) from public.reservas r
        where r.area_id = a.id and r.data = p_data and r.status in ('aguardando', 'confirmada')) >= a.max_reservas_dia then
    raise exception 'As reservas desta área para este dia acabaram. Escolha outro dia ou outra área.';
  end if;
  if exists (select 1 from public.reservas r where r.user_id = auth.uid() and r.local_id = a.local_id and r.data = p_data
             and r.status in ('aguardando', 'confirmada')) then
    raise exception 'Você já tem uma reserva nesta casa para este dia.';
  end if;

  select coalesce(nullif(p.full_name, ''), nullif(p.social_name, ''), 'Cliente'), p.phone into v_nome, v_tel
    from public.profiles p where p.id = auth.uid();

  insert into public.reservas (local_id, area_id, area_nome, user_id, nome, telefone, data, horario, pessoas, ocasiao, observacao)
  values (a.local_id, a.id, a.nome, auth.uid(), coalesce(v_nome, 'Cliente'), v_tel, p_data, p_horario, p_pessoas,
          nullif(p_ocasiao, ''), nullif(trim(coalesce(p_observacao, '')), ''))
  returning id into v_id;
  return v_id;
end;
$function$;
