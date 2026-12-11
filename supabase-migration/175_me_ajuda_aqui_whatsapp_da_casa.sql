-- 175 — "Me ajuda aqui": além do push no app parceiro (migração 136), a casa escolhe um WhatsApp da
-- segurança/gerência. Quem pede ajuda vê o botão "Mandar no WhatsApp da casa" com a mensagem pronta.
-- O número fica numa tabela própria (só o dono e a equipe da porta veem); o público só recebe o número
-- depois de pedir ajuda, estando na casa (check-in de hoje).
-- Rode sozinho no SQL Editor.

create table if not exists public.ajuda_config (
  local_id uuid primary key references public.locais(id) on delete cascade,
  whatsapp text,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid
);
alter table public.ajuda_config enable row level security;
-- Sem políticas: leitura e escrita só pelas funções abaixo.

create or replace function public.ajuda_whatsapp_da_casa(p_local uuid)
returns text language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.e_dono_do_local(p_local) or public.pode_no_local(p_local, 'porta')) then
    raise exception 'Sem acesso.' using errcode = '42501';
  end if;
  return (select whatsapp from public.ajuda_config where local_id = p_local);
end; $$;
grant execute on function public.ajuda_whatsapp_da_casa(uuid) to authenticated;

create or replace function public.salvar_ajuda_whatsapp(p_local uuid, p_numero text)
returns text language plpgsql security definer set search_path = public as $$
declare v text := regexp_replace(coalesce(p_numero, ''), '\D', '', 'g');
begin
  if not public.e_dono_do_local(p_local) then raise exception 'Só o dono da casa muda o WhatsApp da segurança.' using errcode = '42501'; end if;
  if v = '' then
    delete from public.ajuda_config where local_id = p_local;
    return null;
  end if;
  if length(v) in (10, 11) then v := '55' || v; end if;
  if length(v) < 12 or length(v) > 13 then raise exception 'Celular inválido. Use DDD + número.' using errcode = '22023'; end if;
  insert into public.ajuda_config (local_id, whatsapp, atualizado_em, atualizado_por) values (p_local, v, now(), auth.uid())
  on conflict (local_id) do update set whatsapp = excluded.whatsapp, atualizado_em = now(), atualizado_por = auth.uid();
  return v;
end; $$;
grant execute on function public.salvar_ajuda_whatsapp(uuid, text) to authenticated;

-- Mesma função da 136, agora devolvendo também o WhatsApp da casa (quando configurado).
create or replace function public.pedir_ajuda_na_casa(p_local uuid, p_mensagem text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a public.alertas_ajuda; tokens text[]; v_nome text; v_whats text;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.' using errcode = '42501'; end if;
  if not public.esteve_na_casa_hoje(auth.uid(), p_local) then
    raise exception 'Faça "Estou aqui agora" na casa primeiro, para a equipe saber onde você está.' using errcode = '42501';
  end if;
  select whatsapp into v_whats from public.ajuda_config where local_id = p_local;
  select * into a from public.alertas_ajuda where user_id = auth.uid() and local_id = p_local and status <> 'resolvido' and criado_em > now() - interval '10 minutes';
  if a.id is not null then return jsonb_build_object('id', a.id, 'repetido', true, 'whatsapp', v_whats); end if;
  insert into public.alertas_ajuda (user_id, local_id, mensagem) values (auth.uid(), p_local, nullif(trim(p_mensagem), '')) returning * into a;
  tokens := public.tokens_da_casa(p_local);
  v_nome := public.primeiro_nome(auth.uid());
  if tokens is not null then
    perform public.enviar_push_expo(tokens, '🚨 Pedido de ajuda na casa', v_nome || ' pediu ajuda' || coalesce(': "' || a.mensagem || '"', '. Vá até a pessoa e veja o que precisa.'), '/parceiro', 'seguranca');
  end if;
  return jsonb_build_object('id', a.id, 'repetido', false, 'avisados', coalesce(array_length(tokens, 1), 0), 'whatsapp', v_whats);
end; $$;

-- Conferência
select to_regclass('public.ajuda_config') as tabela,
       (select count(*) from pg_proc where proname in ('ajuda_whatsapp_da_casa', 'salvar_ajuda_whatsapp', 'pedir_ajuda_na_casa')) as funcoes;
