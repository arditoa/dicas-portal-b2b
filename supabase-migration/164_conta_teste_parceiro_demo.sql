-- 164 — Conta de teste para demonstrações (evento 26/11).
-- Cria TUDO de uma vez:
--   1) o usuário teste.parceiro@dicaslgbt.com.br com a senha que você escrever abaixo;
--   2) a casa "Bar Demo Dicas" no plano Fundador (ativo, com o selo de Membro Fundador), ligada a esse usuário.
--
-- COMO USAR:
--   Troque SUA_SENHA_AQUI (linha marcada com <<<) pela senha que você quer (mínimo 8 caracteres),
--   mantendo as aspas simples. Depois rode tudo no SQL Editor do Supabase.
--   Pode rodar de novo sem problema: se o usuário já existir, só a senha é atualizada.
--
-- A casa fica "pendente": NÃO aparece para o público no app, mas abre inteira no Modo parceiro.
-- Depois do evento: rode 164b_remover_conta_teste_parceiro.sql.
-- Depois de rodar, apague a senha deste arquivo (ou troque de volta para SUA_SENHA_AQUI).

do $$
declare
  v_email text := 'teste.parceiro@dicaslgbt.com.br';
  v_senha text := 'SUA_SENHA_AQUI';   -- <<< escreva a senha aqui
  v_id uuid;
begin
  if v_senha = 'SUA_SENHA_AQUI' or length(v_senha) < 8 then
    raise exception 'Troque SUA_SENHA_AQUI por uma senha com pelo menos 8 caracteres.';
  end if;

  select id into v_id from auth.users where lower(email) = v_email;

  if v_id is null then
    v_id := gen_random_uuid();
    insert into auth.users
      (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
       raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
       confirmation_token, email_change, email_change_token_new, recovery_token)
    values
      ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
       extensions.crypt(v_senha, extensions.gen_salt('bf')), now(),
       '{"provider":"email","providers":["email"]}'::jsonb,
       '{"full_name":"Teste Parceiro","birth_date":"1990-01-01"}'::jsonb, now(), now(),
       '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_id, v_id::text,
            jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
            'email', now(), now(), now());
  else
    update auth.users
       set encrypted_password = extensions.crypt(v_senha, extensions.gen_salt('bf')),
           email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now()
     where id = v_id;
  end if;

  -- garante o perfil (normalmente o gatilho do cadastro já cria)
  insert into public.profiles (id, full_name, birth_date) values (v_id, 'Teste Parceiro', '1990-01-01')
  on conflict (id) do nothing;
end $$;

begin;
-- Pula os gatilhos de proteção só nestas inserções (eles trocariam o dono e o plano).
set local session_replication_role = replica;

insert into public.locais
  (nome, categoria, subcategoria, descricao, bairro, cidade, status,
   plano_comercial, plano_comercial_status, owner_id, publico_tags)
select 'Bar Demo Dicas', 'lugares', 'Botecos & Bares Tradicionais',
       'Casa de demonstração do Dicas LGBT+. Use à vontade para conhecer o Modo parceiro.',
       'República', 'São Paulo', 'pendente',
       'fundador', 'ativo', u.id, array['todos']::publico_tag[]
  from auth.users u
 where lower(u.email) = 'teste.parceiro@dicaslgbt.com.br'
   and not exists (select 1 from public.locais where nome = 'Bar Demo Dicas');

-- Se a casa já existia (rodou antes), garante dono e plano Fundador.
update public.locais l
   set owner_id = u.id, plano_comercial = 'fundador', plano_comercial_status = 'ativo'
  from auth.users u
 where l.nome = 'Bar Demo Dicas' and lower(u.email) = 'teste.parceiro@dicaslgbt.com.br';

-- Selo de Membro Fundador (o gatilho automático não roda com os gatilhos pausados acima).
insert into public.local_badges (local_id, rotulo, ativo)
select l.id, 'Membro Fundador', true from public.locais l
 where l.nome = 'Bar Demo Dicas'
   and not exists (select 1 from public.local_badges b where b.local_id = l.id and b.rotulo = 'Membro Fundador');

commit;

-- Conferir: deve aparecer 1 linha com o e-mail de teste e plano fundador.
select l.nome, l.status, l.plano_comercial, l.plano_comercial_status, u.email
  from public.locais l join auth.users u on u.id = l.owner_id
 where l.nome = 'Bar Demo Dicas';
