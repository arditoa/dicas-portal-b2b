-- 163 · 23/11/2026 — Cardápio dos bares e restaurantes.
-- 1) Link do cardápio digital e PDF do cardápio na própria casa (locais).
-- 2) Itens do cardápio com foto e preço: reaproveita produtos_catalogo, com a coluna "secao" (Drinks, Petiscos…).
-- 3) PDF sobe no mesmo balde das fotos (fotos-locais/<local>/cardapio/…), então o balde passa a aceitar PDF
--    e arquivos de até 15 MB. As regras de quem pode enviar continuam as mesmas (dono do local ou admin).

alter table public.locais add column if not exists cardapio_url text;
alter table public.locais add column if not exists cardapio_pdf_url text;

alter table public.produtos_catalogo add column if not exists secao text;

update storage.buckets
   set allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif','application/pdf'],
       file_size_limit = 15728640
 where id = 'fotos-locais';

-- Conferir
select (select count(*) from information_schema.columns where table_name = 'locais' and column_name in ('cardapio_url','cardapio_pdf_url')) as colunas_locais,
       (select count(*) from information_schema.columns where table_name = 'produtos_catalogo' and column_name = 'secao') as coluna_secao,
       (select allowed_mime_types from storage.buckets where id = 'fotos-locais') as tipos_aceitos;
