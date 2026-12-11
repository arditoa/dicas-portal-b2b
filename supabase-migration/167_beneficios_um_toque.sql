-- 167 — "Benefícios em 1 toque" (tela /beneficios e Conta › Meus dados compartilhados, 01/12/2026).
-- Seguro rodar mais de uma vez. Rode depois da 100 (aniversario_para_casas) e da 117 (push_preferencias.marcas).
--
-- 1) Consentimento NOVO, próprio e desligado por padrão: recomendações personalizadas ("Dicas do seu jeito").
-- 2) Registro de cada aceite ou recusa (LGPD art. 8º §2º: quem coleta prova o consentimento): data/hora, o que foi
--    ligado/desligado, a versão do texto que a pessoa leu e de onde veio (tela de benefícios ou interruptor da Conta).
--    Só a própria pessoa lê o seu registro; ninguém altera nem apaga (some junto com a conta).
-- Orientação sexual e identidade de gênero NÃO passam por aqui: seguem com os consentimentos próprios (114 e 115).

alter table public.profiles add column if not exists recomendacoes_personalizadas boolean not null default false;
comment on column public.profiles.recomendacoes_personalizadas is
  'Consentimento para usar gostos e histórico no app para sugerir festas e lugares ("Dicas do seu jeito"). Padrão: não.';

create table if not exists public.consentimentos_registro (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('beneficios_um_toque', 'marcas', 'cupons', 'aniversario_casas', 'recomendacoes')),
  valor boolean not null,
  versao_texto text not null,
  origem text not null check (origem in ('beneficios', 'conta')),
  criado_em timestamptz not null default now()
);
create index if not exists idx_consentimentos_registro_user on public.consentimentos_registro (user_id, criado_em desc);
alter table public.consentimentos_registro enable row level security;

drop policy if exists "consentimentos_registro_insert_own" on public.consentimentos_registro;
create policy "consentimentos_registro_insert_own" on public.consentimentos_registro
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "consentimentos_registro_select_own" on public.consentimentos_registro;
create policy "consentimentos_registro_select_own" on public.consentimentos_registro
  for select to authenticated using (user_id = auth.uid());
-- sem policy de update/delete: o registro não muda depois de gravado.

-- Conferência: a coluna nova e a tabela (vazia no começo).
select column_name, column_default from information_schema.columns
 where table_schema = 'public' and table_name = 'profiles' and column_name = 'recomendacoes_personalizadas';
select count(*) as registros from public.consentimentos_registro;
