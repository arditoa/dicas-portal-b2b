-- 170 — Medição do apoio de marca no "Cheguei bem" (tela Segurança, 01/12/2026). Seguro rodar mais de uma vez.
-- banners_app.telas já aceita qualquer texto (094): um banner de patrocínio com a tela 'seguranca' aparece
-- como "com apoio de <marca>" no cartão do Cheguei bem. A medição (banners_eventos.tela) só aceitava
-- 'home', 'trip' e 'cat:%': sem esta migração o apoio aparece normalmente, só não fica contado.
-- Medição anônima: só banner, tipo (exibição/clique) e tela — nunca quem viu.
-- Também libera 'home_c3' e 'home_c4' (3º e 4º carrosséis da Home): o app já grava essas telas
-- (useAnunciosApp('home_c3'/'home_c4')), mas a regra da 094 não aceitava e a contagem deles se perdia sem aviso.
alter table public.banners_eventos drop constraint if exists banners_eventos_tela_check;
alter table public.banners_eventos add constraint banners_eventos_tela_check
  check (tela in ('home', 'home_c3', 'home_c4', 'trip', 'seguranca') or tela like 'cat:%');

-- Conferência
select pg_get_constraintdef(oid) from pg_constraint where conname = 'banners_eventos_tela_check';
