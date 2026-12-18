-- 196 · Perfil do local no novo formato (18/12/2026). Pode rodar mais de uma vez.
-- 1) Posts fixos: as fotos e o vídeo da casa moram em locais.galeria_fotos (lista de links) e locais.video_url
--    (não existe tabela de fotos). Então o "fixado" fica numa lista ordenada em locais.fixados:
--    fixados[1] = 1º fixo, fixados[2] = 2º. Cada item é um link que já está na galeria ou é o video_url.
--    Mesma RLS do dono (quem já pode editar a casa). Limite por plano conferido no banco:
--    Gratuito 0 · Intermediário 1 · Premium e Fundador 2 (plano só conta com status 'ativo'). Admin passa.
-- 2) numeros_do_local: os 3 números do cabeçalho (check-ins, salvaram, produtos). Só contagens, nunca nomes.
-- 3) interesse_recursos: "Me avise quando chegar" do cartão Quem está aqui agora (EM BREVE).

-- 1) Posts fixos --------------------------------------------------------------------------------------------
alter table public.locais add column if not exists fixados text[] not null default '{}'::text[];
comment on column public.locais.fixados is
  'Posts fixos no topo do perfil (ordem = posição). Links da galeria_fotos ou o video_url. Limite por plano: 0/1/2.';

create or replace function public.limite_fixados(p_plano text, p_status text) returns int
language sql immutable as $$
  select case
    when coalesce(p_status, '') <> 'ativo' then 0
    when p_plano in ('premium', 'fundador') then 2
    when p_plano = 'intermediario' then 1
    else 0 end;
$$;

create or replace function public.conferir_fixados() returns trigger
language plpgsql as $$
declare v_lim int;
begin
  new.fixados := coalesce(new.fixados, '{}'::text[]);
  if cardinality(new.fixados) = 0 then return new; end if;
  -- só itens que existem na página (galeria ou vídeo), sem repetir, mantendo a ordem
  new.fixados := array(
    select x.f from (
      select t.f, min(t.i) as i from unnest(new.fixados) with ordinality as t(f, i)
       where t.f = any(coalesce(new.galeria_fotos, '{}'::text[])) or t.f = new.video_url
       group by t.f) x
     order by x.i);
  if cardinality(new.fixados) = 0 then return new; end if;
  if public.is_admin() then
    if cardinality(new.fixados) > 2 then new.fixados := new.fixados[1:2]; end if;
    return new;
  end if;
  v_lim := public.limite_fixados(new.plano_comercial::text, new.plano_comercial_status::text);
  -- Mudou o plano, a galeria ou o vídeo (ou foi o servidor/rotina de vencimento): só apara, nunca trava.
  if auth.uid() is null or (tg_op = 'UPDATE' and new.fixados is not distinct from old.fixados) then
    if cardinality(new.fixados) > v_lim then
      new.fixados := case when v_lim = 0 then '{}'::text[] else new.fixados[1:v_lim] end;
    end if;
    return new;
  end if;
  if cardinality(new.fixados) > v_lim then
    if v_lim = 0 then
      raise exception 'Seu plano não fixa posts. Para fixar, conheça o Intermediário ou o Premium.';
    elsif v_lim = 1 then
      raise exception 'Seu plano fixa 1 post. Para fixar 2, conheça o Premium.';
    else
      raise exception 'Dá para fixar até 2 posts.';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_conferir_fixados on public.locais;
create trigger trg_conferir_fixados
  before insert or update of fixados, galeria_fotos, video_url, plano_comercial, plano_comercial_status on public.locais
  for each row execute function public.conferir_fixados();

-- 2) Números do cabeçalho ------------------------------------------------------------------------------------
-- check-ins (válidos, nunca cancelados), pessoas que salvaram e produtos ativos do catálogo. Só a soma.
create or replace function public.numeros_do_local(p_local uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'checkins', (select count(*) from checkins c where c.local_id = p_local and c.cancelado_em is null),
    'salvaram', (select count(*) from favoritos_locais f where f.local_id = p_local),
    'produtos', (select count(*) from produtos_catalogo p where p.local_id = p_local and p.ativo and p.secao is null)
  )
  where exists (select 1 from locais l where l.id = p_local and l.status = 'aprovado');
$$;
revoke all on function public.numeros_do_local(uuid) from public;
grant execute on function public.numeros_do_local(uuid) to anon, authenticated;

-- 3) Interesse em recursos que ainda vão chegar ---------------------------------------------------------------
create table if not exists public.interesse_recursos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  local_id uuid not null references public.locais(id) on delete cascade,
  recurso text not null check (recurso in ('quem_esta_aqui')),
  criado_em timestamptz not null default now(),
  unique (user_id, local_id, recurso)
);
alter table public.interesse_recursos enable row level security;

drop policy if exists interesse_insere_o_seu on public.interesse_recursos;
create policy interesse_insere_o_seu on public.interesse_recursos
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists interesse_le_o_seu on public.interesse_recursos;
create policy interesse_le_o_seu on public.interesse_recursos
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
revoke all on public.interesse_recursos from anon;
grant select, insert on public.interesse_recursos to authenticated;
