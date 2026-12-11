-- 164b — Depois do evento: desliga a casa de demonstração do usuário de teste.
-- (Não apaga nada: a casa fica sem dono e arquivada como "rejeitado".)
-- Depois, apague o usuário em Authentication › Users, se quiser.
begin;
set local session_replication_role = replica;
update public.locais set owner_id = null, status = 'rejeitado', plano_comercial = 'freemium' where nome = 'Bar Demo Dicas';
update public.local_badges set ativo = false where local_id in (select id from public.locais where nome = 'Bar Demo Dicas');
commit;
