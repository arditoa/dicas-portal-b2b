-- 12/12/2026 — Categoria "Espiritualidade" (igrejas e comunidades de fé inclusivas, terreiros, centros espíritas, budismo e meditação,
-- yoga, astrologia e tarô, terapias holísticas, retiros). Mesmo padrão da 053/070/089: ADD VALUE IF NOT EXISTS, seguro repetir.
-- IMPORTANTE: rode este arquivo SOZINHO no SQL Editor (um valor novo de enum não pode ser usado na mesma transação em que foi criado).
-- No app ela nasce "Em breve" na Home. Para abrir: Modo equipe › Vitrine › Espiritualidade › Aparece (depois de cadastrar os primeiros locais).
alter type public.categoria_tipo add value if not exists 'espiritualidade';
