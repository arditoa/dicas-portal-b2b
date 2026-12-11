-- 173 — 02/12/2026 (Andrea): cardápio também em FOTOS (ex.: frente "Bebidas" e verso "Comidas"),
-- subidas da galeria e recortadas no app. Aparecem na tela "Cardápio" da casa, uma embaixo da outra, com zoom.
-- Aditiva; seguro rodar mais de uma vez.
alter table public.locais add column if not exists cardapio_fotos text[];
