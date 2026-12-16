-- Migração 191 — Fontes de ingresso (Shotgun e Sympla) além do Instagram. 14/12/2026.
-- Rode sozinha, uma vez. Seguro rodar de novo. Não mexe em dados.
--
-- * fontes_ingresso: a chave de API que a casa/produtora cola no app (Shotgun: ID do organizador + chave; Sympla: token).
--   Só o servidor lê (RLS ligada, sem política): a chave nunca volta para o app.
-- * Os eventos lidos entram na MESMA fila do Instagram (ig_posts_fila), com post_id "shotgun:<id>" ou "sympla:<id>".
-- * Funções para o app: ver o status (sem a chave) e desconectar.

create table if not exists public.fontes_ingresso (
  local_id uuid not null references public.locais(id) on delete cascade,
  plataforma text not null check (plataforma in ('shotgun', 'sympla')),
  organizador_id text,
  chave text not null,
  conectado_em timestamptz not null default now(),
  sincronizado_em timestamptz,
  sincronizado_erro text,
  primary key (local_id, plataforma)
);
alter table public.fontes_ingresso enable row level security;  -- só o servidor (service_role)

create or replace function public.fontes_ingresso_status(p_local uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when public.pode_instagram_da_casa(p_local) then
    coalesce((select jsonb_agg(jsonb_build_object('plataforma', plataforma, 'organizador_id', organizador_id,
                                                  'conectado_em', conectado_em, 'sincronizado_em', sincronizado_em,
                                                  'erro', sincronizado_erro))
                from public.fontes_ingresso where local_id = p_local), '[]'::jsonb)
  end;
$$;
revoke execute on function public.fontes_ingresso_status(uuid) from public, anon;
grant execute on function public.fontes_ingresso_status(uuid) to authenticated;

create or replace function public.fontes_ingresso_remover(p_local uuid, p_plataforma text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.pode_instagram_da_casa(p_local) then raise exception 'Sem acesso.' using errcode = '42501'; end if;
  delete from public.fontes_ingresso where local_id = p_local and plataforma = p_plataforma;
  delete from public.ig_posts_fila where local_id = p_local and post_id like p_plataforma || ':%' and status = 'novo';
end; $$;
revoke execute on function public.fontes_ingresso_remover(uuid, text) from public, anon;
grant execute on function public.fontes_ingresso_remover(uuid, text) to authenticated;
