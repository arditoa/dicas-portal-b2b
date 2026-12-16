-- 195 · Portal ADM › WhatsApp dos parceiros (16/12/2026).
-- Guarda quem já recebeu a mensagem e os textos editados pela equipe. Só o servidor do portal lê e grava
-- (service role, depois de conferir que é admin): RLS ligada e sem nenhuma regra = fechado para o app e o navegador.
-- Nunca guarda senha nem o texto enviado. Pode rodar mais de uma vez.
create table if not exists public.whatsapp_parceiros_envios (
  owner_id uuid primary key references public.profiles(id) on delete cascade,
  situacao text not null default 'enviado' check (situacao in ('enviado', 'nao_quer')),
  grupo text,
  vezes integer not null default 1,
  enviado_em timestamptz,
  enviado_por uuid references public.profiles(id) on delete set null
);
create table if not exists public.whatsapp_parceiros_modelos (
  chave text primary key,
  texto text not null check (length(texto) between 1 and 3000),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references public.profiles(id) on delete set null
);
alter table public.whatsapp_parceiros_envios enable row level security;
alter table public.whatsapp_parceiros_modelos enable row level security;
revoke all on public.whatsapp_parceiros_envios from public, anon, authenticated;
revoke all on public.whatsapp_parceiros_modelos from public, anon, authenticated;
grant all on public.whatsapp_parceiros_envios to service_role;
grant all on public.whatsapp_parceiros_modelos to service_role;
