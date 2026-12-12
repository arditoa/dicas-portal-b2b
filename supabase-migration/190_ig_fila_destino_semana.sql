-- Migração 190 — Instagram da casa: a fila passa a aceitar o destino "semana" (agenda da semana subida de um post). 12/12/2026.
-- Rode sozinha, uma vez. Seguro rodar de novo. Não mexe em dados.
alter table public.ig_posts_fila drop constraint if exists ig_posts_fila_destino_check;
alter table public.ig_posts_fila add constraint ig_posts_fila_destino_check check (destino is null or destino in ('agenda', 'festa', 'semana'));
