-- 199 — "Quem está aqui agora": mensagem nova na tela e no celular · 26/12/2026
-- 1) Lido/não lido por conversa (marcar_conversa_lida, minhas_novidades).
-- 2) Aviso no celular (push) quando chega a 1ª mensagem não lida e quando duas pessoas se conectam.
--    O texto nunca mostra o conteúdo nem quem mandou (tela bloqueada): só "Nova mensagem · <casa>".
-- Seguro rodar mais de uma vez. Depende da 198.

-- Vibe nova "Viemos em casal" (26/12, pedido da Andrea)
alter table public.visivel_sessoes drop constraint if exists visivel_sessoes_vibe_check;
alter table public.visivel_sessoes add constraint visivel_sessoes_vibe_check
  check (vibe in ('dancar','curtindo','conhecer','solteira_aberta','com_amigas','casal'));

alter table public.conexoes add column if not exists lida_a timestamptz;
alter table public.conexoes add column if not exists lida_b timestamptz;

create or replace function public.marcar_conversa_lida(p_conexao uuid) returns void
language sql security definer set search_path = public as $$
  update conexoes set lida_a = case when user_a = auth.uid() then now() else lida_a end,
                      lida_b = case when user_b = auth.uid() then now() else lida_b end
   where id = p_conexao and auth.uid() in (user_a, user_b);
$$;

-- Conversas ativas com mensagem que eu ainda não li (só o id da conversa e quantas).
create or replace function public.minhas_novidades()
returns table (conexao_id uuid, novas int)
language sql stable security definer set search_path = public as $$
  select c.id, count(m.id)::int
    from conexoes c join conexao_mensagens m on m.conexao_id = c.id and m.autor <> auth.uid()
   where auth.uid() in (c.user_a, c.user_b) and public._conexao_ok(c) and not public._bloqueado_entre(c.user_a, c.user_b)
     and m.criada_em > coalesce(case when c.user_a = auth.uid() then c.lida_a else c.lida_b end, '-infinity'::timestamptz)
   group by c.id;
$$;

-- Aviso no celular (só se a função de push existir; nunca derruba o envio)
create or replace function public._aviso_quem_esta_aqui(p_user uuid, p_titulo text, p_corpo text, p_rota text) returns void
language plpgsql security definer set search_path = public as $$
declare t text[];
begin
  t := public.tokens_do_usuario(p_user);
  if t is not null and array_length(t, 1) > 0 then
    perform public.enviar_push_expo(t, p_titulo, p_corpo, p_rota, 'quem_esta_aqui');
  end if;
exception when others then null;
end $$;

create or replace function public.enviar_mensagem(p_conexao uuid, p_texto text) returns void
language plpgsql security definer set search_path = public as $$
declare c conexoes; t text := left(trim(coalesce(p_texto, '')), 500); outro uuid; lida timestamptz; ja_avisado boolean;
begin
  select * into c from conexoes where id = p_conexao;
  if c.id is null or auth.uid() not in (c.user_a, c.user_b) then raise exception 'Conversa não encontrada.' using errcode = 'P0002'; end if;
  if not _conexao_ok(c) then raise exception 'Esta conversa já terminou.' using errcode = 'P0001'; end if;
  if _bloqueado_entre(c.user_a, c.user_b) then raise exception 'Indisponível.' using errcode = 'P0001'; end if;
  if t = '' then return; end if;
  outro := case when c.user_a = auth.uid() then c.user_b else c.user_a end;
  lida := case when c.user_a = auth.uid() then c.lida_b else c.lida_a end;
  -- avisa só a 1ª mensagem que a outra pessoa ainda não leu (não manda um aviso por mensagem)
  ja_avisado := exists (select 1 from conexao_mensagens where conexao_id = p_conexao and autor = auth.uid()
                          and criada_em > coalesce(lida, '-infinity'::timestamptz));
  insert into conexao_mensagens(conexao_id, autor, texto) values (p_conexao, auth.uid(), t);
  if not ja_avisado then
    perform _aviso_quem_esta_aqui(outro, 'Nova mensagem 💬', 'Você tem uma mensagem · ' || coalesce((select nome from locais where id = c.local_id), 'Dicas LGBT+'),
                                  '/quem-esta-aqui/conversa/' || p_conexao);
  end if;
end $$;

create or replace function public.acenar(p_para uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me visivel_sessoes; alvo visivel_sessoes; v_cx uuid; v_casa text;
begin
  me := _sessao_ativa(auth.uid());
  if me.id is null then raise exception 'Ligue o modo visível.' using errcode = 'P0001'; end if;
  select * into alvo from visivel_sessoes where id = p_para and encerrada_em is null and expira_em > now();
  if alvo.id is null or alvo.local_id <> me.local_id then raise exception 'Essa pessoa não está mais aqui.' using errcode = 'P0001'; end if;
  if _bloqueado_entre(me.user_id, alvo.user_id) then raise exception 'Indisponível.' using errcode = 'P0001'; end if;
  if not exists (select 1 from acenos where de_sessao = me.id and para_sessao = alvo.id)
     and (select count(*) from acenos where de_sessao = me.id) >= 10 then
    raise exception 'Você já acenou 10 vezes hoje. Amanhã tem mais.' using errcode = 'P0001';
  end if;
  insert into acenos(de_sessao, para_sessao) values (me.id, alvo.id) on conflict do nothing;
  if exists (select 1 from acenos where de_sessao = alvo.id and para_sessao = me.id) then
    select id into v_cx from conexoes where (sessao_a = alvo.id and sessao_b = me.id) or (sessao_a = me.id and sessao_b = alvo.id);
    if v_cx is null then
      insert into conexoes(sessao_a, sessao_b, user_a, user_b, local_id)
      values (alvo.id, me.id, alvo.user_id, me.user_id, me.local_id) returning id into v_cx;
      -- quem acenou primeiro fica sabendo pelo celular (quem acenou agora já vê a tela de conexão)
      select nome into v_casa from locais where id = me.local_id;
      perform _aviso_quem_esta_aqui(alvo.user_id, 'Alguém acenou de volta 👋', 'Abra o app · ' || coalesce(v_casa, 'Dicas LGBT+'), '/quem-esta-aqui/conversa/' || v_cx);
    end if;
    return jsonb_build_object('status', 'conexao', 'conexao_id', v_cx);
  end if;
  return jsonb_build_object('status', 'acenado');
end $$;

revoke all on function public._aviso_quem_esta_aqui(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.marcar_conversa_lida(uuid), public.minhas_novidades() from public, anon;
grant execute on function public.marcar_conversa_lida(uuid), public.minhas_novidades() to authenticated;
notify pgrst, 'reload schema';
