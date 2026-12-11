-- 176 — Denúncia nova avisa a equipe Dicas na hora: push para todos os aparelhos de quem é admin
-- (profiles.role = 'admin'), abrindo Modo equipe › Denúncias. Assim ninguém precisa ficar conferindo a tela.
-- O aviso não diz quem denunciou nem o texto da denúncia (só o tipo e o motivo).
-- Rode sozinho no SQL Editor.

create or replace function public.avisar_equipe_denuncia()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  tokens text[];
  v_tipo text := case new.alvo_tipo when 'local' then 'um local' when 'evento' then 'uma festa' when 'avaliacao' then 'uma avaliação' else 'um conteúdo' end;
begin
  select array_agg(distinct d.token) into tokens
    from public.push_dispositivos d
    join public.profiles p on p.id = d.user_id
   where d.ativo and p.role = 'admin';
  if tokens is not null then
    perform public.enviar_push_expo(tokens, '🚩 Nova denúncia', 'Denunciaram ' || v_tipo || coalesce(' · ' || new.motivo, '') || '. Toque para analisar.', '/adm/denuncias', 'seguranca');
  end if;
  return new;
exception when others then
  return new; -- o aviso nunca impede a denúncia de ser gravada
end; $$;

drop trigger if exists trg_avisar_equipe_denuncia on public.denuncias;
create trigger trg_avisar_equipe_denuncia after insert on public.denuncias
for each row execute function public.avisar_equipe_denuncia();

-- Conferência: quantos aparelhos de admin vão receber
select count(distinct d.token) as aparelhos_admin
  from public.push_dispositivos d join public.profiles p on p.id = d.user_id
 where d.ativo and p.role = 'admin';
