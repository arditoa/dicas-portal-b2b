-- 171 — 02/12/2026 (pedido da Andrea)
-- 1) Razão social separada do nome do app + escolha "usar nome fantasia".
-- 2) Várias categorias (1 principal + até 2 extras) e várias subcategorias (até 3 por categoria).
--    Destaque (banners/vagas pagas) só na categoria PRINCIPAL; extras entram só na lista.
-- 3) Relatório de locais para o /admin (RPC só admin).
-- Aditiva: não apaga nada. Seguro rodar mais de uma vez.
begin;

-- 1) Razão social ---------------------------------------------------------------------------
alter table public.locais add column if not exists razao_social text;
alter table public.locais add column if not exists usa_nome_fantasia boolean not null default true;

-- 2) Várias subcategorias ------------------------------------------------------------------
alter table public.locais add column if not exists subcategorias text[];
alter table public.local_categorias_extra add column if not exists subcategorias text[];

update public.locais set subcategorias = array[subcategoria]
 where subcategorias is null and subcategoria is not null and btrim(subcategoria) <> '';
update public.local_categorias_extra set subcategorias = array[subcategoria]
 where subcategorias is null and subcategoria is not null and btrim(subcategoria) <> '';

-- Mantém "subcategoria" (texto, usado por todo o código antigo) = primeira da lista, e vice-versa.
create or replace function public.sincronizar_subcategorias()
returns trigger language plpgsql as $$
begin
  if new.subcategorias is not null then
    new.subcategorias := array(
      select t.s from (
        select distinct on (lower(btrim(u.s))) btrim(u.s) as s, u.i
          from unnest(new.subcategorias) with ordinality u(s, i)
         where btrim(coalesce(u.s, '')) <> ''
         order by lower(btrim(u.s)), u.i
      ) t order by t.i);
  end if;
  if tg_op = 'INSERT' then
    if coalesce(cardinality(new.subcategorias), 0) > 0 then
      new.subcategoria := new.subcategorias[1];
    elsif new.subcategoria is not null and btrim(new.subcategoria) <> '' then
      new.subcategorias := array[new.subcategoria];
    end if;
  else
    if new.subcategorias is distinct from old.subcategorias then
      new.subcategoria := case when coalesce(cardinality(new.subcategorias), 0) > 0 then new.subcategorias[1] else null end;
    elsif new.subcategoria is distinct from old.subcategoria then
      -- código antigo trocou só o texto: vira a primeira, mantendo as demais
      if new.subcategoria is null or btrim(new.subcategoria) = '' then
        new.subcategorias := null;
      else
        new.subcategorias := array[new.subcategoria] ||
          coalesce(array(select s from unnest(old.subcategorias[2:]) s where lower(s) <> lower(new.subcategoria)), '{}');
      end if;
    end if;
  end if;
  if coalesce(cardinality(new.subcategorias), 0) = 0 then new.subcategorias := null; end if;
  return new;
end $$;

drop trigger if exists trg_sincronizar_subcategorias on public.locais;
create trigger trg_sincronizar_subcategorias before insert or update of subcategoria, subcategorias on public.locais
  for each row execute function public.sincronizar_subcategorias();
drop trigger if exists trg_sincronizar_subcategorias on public.local_categorias_extra;
create trigger trg_sincronizar_subcategorias before insert or update of subcategoria, subcategorias on public.local_categorias_extra
  for each row execute function public.sincronizar_subcategorias();

-- Limites para quem não é admin: até 3 subcategorias por categoria e até 2 categorias extras.
create or replace function public.limite_categorias_local()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() or auth.role() = 'service_role' then return new; end if;
  if coalesce(cardinality(new.subcategorias), 0) > 3 then
    raise exception 'Escolha no máximo 3 subcategorias por categoria.';
  end if;
  if tg_table_name = 'local_categorias_extra' and tg_op = 'INSERT' then
    if (select count(*) from public.local_categorias_extra x where x.local_id = new.local_id) >= 2 then
      raise exception 'Escolha no máximo 3 categorias (1 principal + 2).';
    end if;
    if exists (select 1 from public.locais l where l.id = new.local_id and l.categoria = new.categoria) then
      raise exception 'Esta já é a categoria principal do local.';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_limite_categorias on public.locais;
create trigger trg_limite_categorias before insert or update of subcategorias on public.locais
  for each row execute function public.limite_categorias_local();
drop trigger if exists trg_limite_categorias on public.local_categorias_extra;
create trigger trg_limite_categorias before insert or update on public.local_categorias_extra
  for each row execute function public.limite_categorias_local();

-- Dono do local edita as próprias categorias extras (admin já podia tudo).
drop policy if exists "local_cat_extra_dono" on public.local_categorias_extra;
create policy "local_cat_extra_dono" on public.local_categorias_extra for all to authenticated
  using (public.e_dono_do_local(local_id)) with check (public.e_dono_do_local(local_id));

-- Cadastro público (sem login): grava as categorias extras do local que acabou de ser criado.
-- Mesma janela segura das RPCs 017/076: só local pendente e sem dono.
create or replace function public.cadastro_definir_categorias_extra(p_id uuid, p_extras jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v jsonb; n int := 0;
begin
  if not exists (select 1 from public.locais where id = p_id and status = 'pendente' and owner_id is null) then
    raise exception 'Local não encontrado ou já aprovado.';
  end if;
  delete from public.local_categorias_extra where local_id = p_id;
  for v in select * from jsonb_array_elements(coalesce(p_extras, '[]'::jsonb)) loop
    n := n + 1;
    exit when n > 2;
    insert into public.local_categorias_extra (local_id, categoria, subcategorias)
    values (p_id, (v->>'categoria')::public.categoria_tipo,
            (select array_agg(x) from (select jsonb_array_elements_text(coalesce(v->'subcategorias', '[]'::jsonb)) x limit 3) t))
    on conflict (local_id, categoria) do update set subcategorias = excluded.subcategorias, atualizado_em = now();
  end loop;
end $$;
grant execute on function public.cadastro_definir_categorias_extra(uuid, jsonb) to anon, authenticated;

-- Trocar a categoria principal (dono ou admin): a principal atual vira extra e a extra escolhida vira principal.
create or replace function public.trocar_categoria_principal(p_local uuid, p_categoria public.categoria_tipo)
returns void language plpgsql security definer set search_path = public as $$
declare v_cat public.categoria_tipo; v_subs text[]; v_nova_subs text[];
begin
  if not public.e_dono_do_local(p_local) then raise exception 'Sem permissão.'; end if;
  select categoria, subcategorias into v_cat, v_subs from public.locais where id = p_local;
  if v_cat = p_categoria then return; end if;
  select subcategorias into v_nova_subs from public.local_categorias_extra where local_id = p_local and categoria = p_categoria;
  if not found then raise exception 'Essa categoria não está entre as do local.'; end if;
  delete from public.local_categorias_extra where local_id = p_local and categoria = p_categoria;
  update public.locais set categoria = p_categoria, subcategorias = v_nova_subs where id = p_local;
  insert into public.local_categorias_extra (local_id, categoria, subcategorias) values (p_local, v_cat, v_subs)
    on conflict (local_id, categoria) do update set subcategorias = excluded.subcategorias, atualizado_em = now();
end $$;
grant execute on function public.trocar_categoria_principal(uuid, public.categoria_tipo) to authenticated;

-- 3) Relatório de locais (só admin) -----------------------------------------------------------
create or replace function public.relatorio_locais_admin()
returns table (
  id uuid, nome text, razao_social text, cnpj text, categoria text, subcategorias text[],
  categorias_extra jsonb, cidade text, bairro text, classificacao_lgbt text,
  plano_comercial text, plano_comercial_status text, fundador boolean, status text,
  contato_nome text, contato_telefone text, contato_email text, instagram text,
  foto_capa_url text, endereco text, horario boolean,
  created_at timestamptz, ultimo_acesso timestamptz,
  visualizacoes_30d bigint, cliques_30d bigint
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Só admin.'; end if;
  return query
  select l.id, l.nome, l.razao_social, l.cnpj, l.categoria::text, l.subcategorias,
         coalesce((select jsonb_agg(jsonb_build_object('categoria', x.categoria, 'subcategorias', x.subcategorias))
                     from public.local_categorias_extra x where x.local_id = l.id), '[]'::jsonb),
         l.cidade, coalesce(l.bairro_exibicao, l.bairro), l.classificacao_lgbt,
         l.plano_comercial::text, l.plano_comercial_status::text,
         (l.plano_comercial::text = 'fundador' or l.fundador_numero is not null),
         l.status::text, l.contato_nome, l.contato_telefone, coalesce(l.contato_email, u.email::text), l.instagram,
         l.foto_capa_url, l.endereco, (l.horario_funcionamento is not null),
         l.created_at, u.last_sign_in_at,
         coalesce(a.vis, 0), coalesce(a.cli, 0)
    from public.locais l
    left join auth.users u on u.id = l.owner_id
    left join lateral (
      select count(*) filter (where e.tipo::text like 'visualizacao%') vis,
             count(*) filter (where e.tipo::text like 'clique%') cli
        from public.eventos_analytics e
       where e.local_id = l.id and e.created_at > now() - interval '30 days'
    ) a on true
   order by l.created_at desc;
end $$;
revoke all on function public.relatorio_locais_admin() from public, anon;
grant execute on function public.relatorio_locais_admin() to authenticated;

commit;
