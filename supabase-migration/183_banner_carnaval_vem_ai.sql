-- 183 — Banner "Carnaval LGBT+ 2027 · vem aí" (09/12/2026)
-- Aparece na Home e na Trip. Ao tocar, registra "Quero ser avisada(o)" na campanha carnaval2027
-- (tabela avisos_interesse), para avisarmos por notificação quando os blocos entrarem no app.
-- Sai do ar sozinho depois do Pós-Carnaval (14/02/2027). Dá para editar ou desligar no Modo equipe › Banners.
-- Rodar só uma vez (não duplica: confere a chave antes).

insert into banners_app (chave, tag, titulo, cta, icone, cor, destino, telas, parceria, peso, ativo, estilo, inicio, fim, traducoes)
select
  'carnaval2027',
  'CARNAVAL 2027 · VEM AÍ',
  'Blocos LGBT+ com trajeto, metrô e aviso de saída e atraso',
  'Quero ser avisada(o)',
  'music',
  '#F59E0B',
  'aviso:carnaval2027',
  array['home','trip'],
  'proprio',
  3,
  true,
  'info',
  now(),
  '2027-02-14T23:59:59-03:00',
  jsonb_build_object(
    'en', jsonb_build_object(
      'tag', 'CARNIVAL 2027 · COMING SOON',
      'titulo', 'LGBTQ+ street parties with routes, metro tips and live start and delay alerts',
      'cta', 'Notify me'),
    'es', jsonb_build_object(
      'tag', 'CARNAVAL 2027 · YA VIENE',
      'titulo', 'Bloques LGBT+ con recorrido, metro y aviso de salida y retraso',
      'cta', 'Avísame')
  )
where not exists (select 1 from banners_app where chave = 'carnaval2027');

-- Conferir:
-- select tag, titulo, ativo, inicio, fim from banners_app where chave = 'carnaval2027';
-- Quantas pessoas pediram aviso:
-- select alvo, count(*) from avisos_interesse where alvo in ('carnaval2027','brasil2027') group by alvo;
