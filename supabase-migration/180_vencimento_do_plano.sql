-- 180 · Vencimento do plano pago (dez/2026).
-- locais.plano_vence_em: até quando o plano pago está pago. Quando a equipe ativa um plano pago
-- (no app ou no portal), o banco põe 30 dias sozinho; a equipe ajusta na ficha (+1 mês, +3 meses, +1 ano).
-- Voltar para o Gratuito ou cancelar limpa a data. O plano NÃO cai sozinho no vencimento:
-- o Resumo avisa ("vencem em 7 dias" / "vencidos") e a equipe decide.
alter table public.locais add column if not exists plano_vence_em timestamptz;

create or replace function public.locais_plano_vencimento()
returns trigger language plpgsql set search_path = public as $$
declare
  pago boolean := new.plano_comercial::text in ('fundador', 'premium', 'intermediario');
begin
  -- Só a equipe mexe na data; a casa não consegue esticar o próprio vencimento.
  if tg_op = 'UPDATE' and not public.is_admin() and coalesce(auth.role(), '') <> 'service_role' then
    new.plano_vence_em := old.plano_vence_em;
  end if;
  if not pago or new.plano_comercial_status::text = 'cancelado' then
    new.plano_vence_em := null;
  elsif new.plano_comercial_status::text = 'ativo'
    and (tg_op = 'INSERT' or old.plano_comercial_status is distinct from new.plano_comercial_status or old.plano_comercial is distinct from new.plano_comercial)
    and (new.plano_vence_em is null or new.plano_vence_em < now()) then
    new.plano_vence_em := now() + interval '30 days';
  end if;
  return new;
end $$;

drop trigger if exists trg_locais_plano_vencimento on public.locais;
create trigger trg_locais_plano_vencimento
  before insert or update of plano_comercial, plano_comercial_status, plano_vence_em on public.locais
  for each row execute function public.locais_plano_vencimento();
