-- 166 — Número do Membro Fundador (página da casa redesenhada, 01/12/2026).
-- Seguro rodar mais de uma vez. Só cria a coluna: NÃO preenche número nenhum.
--
-- A página da casa mostra o selo "Fundador Nº 01" quando a casa tem número; sem número, mostra "Membro Fundador".
-- Quem decide a ordem é a equipe Dicas (ordem de entrada no programa). Preencha à mão, um por casa, por exemplo:
--   update public.locais set fundador_numero = 1 where id = '<id da casa>';
-- O número é único: duas casas não podem ter o mesmo.

alter table public.locais add column if not exists fundador_numero smallint;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'locais_fundador_numero_unico') then
    alter table public.locais add constraint locais_fundador_numero_unico unique (fundador_numero);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'locais_fundador_numero_positivo') then
    alter table public.locais add constraint locais_fundador_numero_positivo check (fundador_numero is null or fundador_numero > 0);
  end if;
end $$;

-- Só a equipe Dicas (admin) muda o número. A casa edita a própria linha em locais (página, fotos…):
-- para quem não é admin, o número fica como estava (no cadastro novo, vazio). Sem aviso de erro, como a 060/107.
create or replace function public.protege_fundador_numero()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- auth.uid() vazio = editor SQL / servidor (equipe Dicas): pode preencher.
  if auth.uid() is not null and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.fundador_numero := null;
    else
      new.fundador_numero := old.fundador_numero;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_protege_fundador_numero on public.locais;
create trigger trg_protege_fundador_numero
  before insert or update on public.locais
  for each row execute function public.protege_fundador_numero();

comment on column public.locais.fundador_numero is
  'Nº do Membro Fundador (1, 2, 3…), mostrado no selo da página da casa. Preenchido pela equipe Dicas. null = sem número.';

-- Conferência: casas fundadoras e o número de cada uma (vazio = ainda sem número).
select id, nome, fundador_numero from public.locais where plano_comercial = 'fundador' order by fundador_numero nulls last, nome;
