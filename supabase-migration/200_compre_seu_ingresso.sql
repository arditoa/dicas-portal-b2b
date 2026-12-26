-- 200 — "Compre seu ingresso" (26/12/2026): vitrine das festas com venda aberta pelo Dicas.
-- Usada no app (Home e tela Compre seu ingresso) e no site dicaslgbt.com.br/compreseuingresso.
-- Entra a festa aprovada, que ainda não terminou, com venda ligada e casa com Mercado Pago conectado.
-- Festa com título começando por "TESTE" não aparece (abre só pelo link /e/<id>).
-- Pode rodar de novo sem problema.

create or replace function public.festas_com_ingresso()
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $$
  select coalesce(jsonb_agg(f order by (f->>'data_inicio')::timestamptz), '[]'::jsonb)
  from (
    select jsonb_build_object(
      'id', e.id,
      'titulo', e.titulo,
      'data_inicio', e.data_inicio,
      'foto_capa_url', e.foto_capa_url,
      'onde', coalesce(e.onde_nome, l.nome),
      'bairro', coalesce(e.onde_bairro, l.bairro_exibicao, l.bairro),
      'cidade', l.cidade,
      -- lote mais barato que dá para comprar agora (null = nenhum à venda neste momento)
      'a_partir_centavos', (select min(x.preco_centavos) from public.ingresso_lotes x where x.evento_id = e.id and public.lote_a_venda(x)),
      -- próximo lote que ainda vai abrir (para mostrar "Vendas abrem dia ...")
      'abre_em', (select min(x.inicio_venda) from public.ingresso_lotes x
                  where x.evento_id = e.id and x.ativo and not x.cortesia and x.inicio_venda > now())
    ) f
    from public.eventos e
    left join public.locais l on l.id = e.local_id
    where e.status = 'aprovado'
      and e.ingressos_ativos
      and coalesce(e.data_fim, e.data_inicio + interval '6 hours') > now()
      and exists (select 1 from public.mp_contas m where m.local_id = e.local_id)
      and e.titulo !~* '^\s*teste'
    order by e.data_inicio
    limit 100
  ) s;
$$;

revoke all on function public.festas_com_ingresso() from public;
grant execute on function public.festas_com_ingresso() to anon, authenticated;

-- Conferência: deve mostrar 1 e a lista (vazia até a primeira festa abrir a venda).
select count(*) as funcao_200 from pg_proc where proname = 'festas_com_ingresso';
select public.festas_com_ingresso() as vitrine;
