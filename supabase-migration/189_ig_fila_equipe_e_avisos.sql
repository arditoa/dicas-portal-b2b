-- Migração 189 — Instagram das casas: equipe Dicas sobe pela casa + aviso no app + sincronização diária (12/12/2026).
-- Rode DEPOIS da 188. Rode sozinha, uma vez. Seguro rodar de novo.
--
-- * ig_posts_fila.casa_viu_em: quando a casa viu o aviso "A equipe Dicas subiu…" no Início do app.
-- * ig_contas.sincronizado_em / sincronizado_erro: última leitura dos posts (pelo app ou pelo cron diário da Vercel).
-- * ig_avisos_da_equipe(local): o que a equipe subiu e a casa ainda não viu (para o cartão do Início).
-- * ig_avisos_da_equipe_vistos(local): a casa tocou em "Entendi".

alter table public.ig_posts_fila add column if not exists casa_viu_em timestamptz;
alter table public.ig_contas add column if not exists sincronizado_em timestamptz;
alter table public.ig_contas add column if not exists sincronizado_erro text;

create index if not exists ig_posts_fila_equipe_idx on public.ig_posts_fila (local_id) where por = 'equipe' and casa_viu_em is null;

create or replace function public.ig_avisos_da_equipe(p_local uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when public.pode_instagram_da_casa(p_local) then
    coalesce((select jsonb_agg(jsonb_build_object('post_id', post_id, 'titulo', titulo, 'destino', destino, 'data', data_evento,
                                                  'imagem', imagem, 'ref_id', ref_id, 'quando', atualizado_em) order by atualizado_em desc)
                from public.ig_posts_fila
               where local_id = p_local and status = 'subido' and por = 'equipe' and casa_viu_em is null), '[]'::jsonb)
  end;
$$;
revoke execute on function public.ig_avisos_da_equipe(uuid) from public, anon;
grant execute on function public.ig_avisos_da_equipe(uuid) to authenticated;

create or replace function public.ig_avisos_da_equipe_vistos(p_local uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.pode_instagram_da_casa(p_local) then raise exception 'Sem acesso.' using errcode = '42501'; end if;
  update public.ig_posts_fila set casa_viu_em = now()
   where local_id = p_local and status = 'subido' and por = 'equipe' and casa_viu_em is null;
end; $$;
revoke execute on function public.ig_avisos_da_equipe_vistos(uuid) from public, anon;
grant execute on function public.ig_avisos_da_equipe_vistos(uuid) to authenticated;
