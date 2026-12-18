-- 197 · Vídeo de apresentação da casa (18/12/2026). Pode rodar mais de uma vez.
-- Bucket público "videos-locais": "<local_id>/video-<data>.mp4", até 50 MB, só vídeo (mp4, mov, webm).
-- Quem sobe: o dono da casa ou admin (mesma regra das fotos da página em fotos-locais).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos-locais', 'videos-locais', true, 52428800, array['video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists videos_locais_select_publico on storage.objects;
create policy videos_locais_select_publico on storage.objects for select using (bucket_id = 'videos-locais');

drop policy if exists videos_locais_insert_dono on storage.objects;
create policy videos_locais_insert_dono on storage.objects for insert with check (
  bucket_id = 'videos-locais' and exists (
    select 1 from public.locais l where l.id::text = (storage.foldername(name))[1] and (l.owner_id = auth.uid() or public.is_admin())));

drop policy if exists videos_locais_update_dono on storage.objects;
create policy videos_locais_update_dono on storage.objects for update using (
  bucket_id = 'videos-locais' and exists (
    select 1 from public.locais l where l.id::text = (storage.foldername(name))[1] and (l.owner_id = auth.uid() or public.is_admin())));

drop policy if exists videos_locais_delete_dono on storage.objects;
create policy videos_locais_delete_dono on storage.objects for delete using (
  bucket_id = 'videos-locais' and exists (
    select 1 from public.locais l where l.id::text = (storage.foldername(name))[1] and (l.owner_id = auth.uid() or public.is_admin())));
