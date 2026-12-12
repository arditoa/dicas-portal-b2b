-- Migração 188 — Instagram da casa: fila de posts + autorização para a equipe Dicas subir por ela (12/12/2026).
-- Rode depois da 187 (ou sozinha: ela já inclui a validade). Rode sozinha, uma vez. Seguro rodar de novo.
--
-- * ig_posts_fila: cada post puxado do Instagram da casa, com nota de "cara de festa" e o que aconteceu com ele
--   (novo / subido / ignorado, para onde foi, e por quem: casa ou equipe). Só o servidor lê (sem acesso pela API do app).
-- * ig_contas.equipe_pode_subir: chave "Deixar o Dicas subir meus eventos se eu esquecer" (liga por padrão; a casa desliga).
-- * ig_status_da_casa agora devolve expira_em (validade) e equipe_pode_subir.

alter table public.ig_contas add column if not exists equipe_pode_subir boolean not null default true;

create table if not exists public.ig_posts_fila (
  local_id uuid not null references public.locais(id) on delete cascade,
  post_id text not null,
  link text,
  imagem text,
  legenda text,
  tipo text,
  postado_em timestamptz,
  nota int not null default 0,
  parece_festa boolean not null default false,
  titulo text,
  data_evento date,
  hora text,
  status text not null default 'novo' check (status in ('novo','subido','ignorado')),
  destino text check (destino in ('agenda','festa')),
  ref_id uuid,
  por text check (por in ('casa','equipe')),
  visto_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  primary key (local_id, post_id)
);
alter table public.ig_posts_fila enable row level security;  -- só o servidor (service_role)
create index if not exists ig_posts_fila_status_idx on public.ig_posts_fila (status, parece_festa, data_evento);

-- Casa (ou equipe) marca o que aconteceu com um post.
create or replace function public.ig_fila_marcar(p_local uuid, p_post text, p_status text, p_destino text default null, p_ref uuid default null, p_por text default 'casa')
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.pode_instagram_da_casa(p_local) then raise exception 'Sem acesso.' using errcode = '42501'; end if;
  if p_status not in ('novo','subido','ignorado') then raise exception 'Situação inválida.'; end if;
  if p_por = 'equipe' and not public.is_admin() then raise exception 'Só a equipe marca como equipe.' using errcode = '42501'; end if;
  insert into public.ig_posts_fila (local_id, post_id, status, destino, ref_id, por, atualizado_em)
  values (p_local, p_post, p_status, p_destino, p_ref, case when p_status = 'novo' then null else p_por end, now())
  on conflict (local_id, post_id) do update
    set status = excluded.status, destino = excluded.destino, ref_id = excluded.ref_id, por = excluded.por, atualizado_em = now();
end; $$;
revoke execute on function public.ig_fila_marcar(uuid, text, text, text, uuid, text) from public, anon;
grant execute on function public.ig_fila_marcar(uuid, text, text, text, uuid, text) to authenticated;

-- Chave "Deixar o Dicas subir meus eventos se eu esquecer".
create or replace function public.ig_equipe_chave(p_local uuid, p_valor boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.pode_instagram_da_casa(p_local) then raise exception 'Sem acesso.' using errcode = '42501'; end if;
  update public.ig_contas set equipe_pode_subir = p_valor where local_id = p_local;
end; $$;
revoke execute on function public.ig_equipe_chave(uuid, boolean) from public, anon;
grant execute on function public.ig_equipe_chave(uuid, boolean) to authenticated;

-- Status com validade e chave da equipe.
create or replace function public.ig_status_da_casa(p_local uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when public.pode_instagram_da_casa(p_local) then
    coalesce((select jsonb_build_object('conectado', true, 'username', username, 'desde', conectado_em,
                                        'expira_em', expira_em, 'equipe_pode_subir', equipe_pode_subir,
                                        'vencido', expira_em is not null and expira_em < now())
                from public.ig_contas where local_id = p_local), jsonb_build_object('conectado', false))
  end;
$$;
revoke execute on function public.ig_status_da_casa(uuid) from public, anon;
grant execute on function public.ig_status_da_casa(uuid) to authenticated;

-- Desconectar também limpa os posts que ainda esperavam na fila (os já subidos/ignorados ficam só como memória).
create or replace function public.ig_desconectar(p_local uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.pode_instagram_da_casa(p_local) then raise exception 'Sem acesso.' using errcode = '42501'; end if;
  delete from public.ig_contas where local_id = p_local;
  delete from public.ig_posts_fila where local_id = p_local and status = 'novo';
end; $$;
revoke execute on function public.ig_desconectar(uuid) from public, anon;
grant execute on function public.ig_desconectar(uuid) to authenticated;
