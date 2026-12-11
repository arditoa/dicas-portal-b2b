-- 12/12/2026 — Fundo da Home por cidade: foto bonita da cidade atrás do topo da Home (saudação + cidade).
-- A equipe cadastra uma foto por cidade (link público: Supabase Storage ou outro). Cidade sem linha = só o degradê roxo de sempre.
-- cidade_chave = nome da cidade em minúsculas e sem acento (ex.: 'sao paulo', 'rio de janeiro', 'palmas').
create table if not exists public.cidade_fundos (
  cidade_chave text primary key,
  nome text not null,
  foto_url text not null,
  credito text,
  ativo boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.cidade_fundos enable row level security;
drop policy if exists "cidade_fundos leitura" on public.cidade_fundos;
create policy "cidade_fundos leitura" on public.cidade_fundos for select using (ativo);
drop policy if exists "cidade_fundos admin" on public.cidade_fundos;
create policy "cidade_fundos admin" on public.cidade_fundos for all using (public.is_admin()) with check (public.is_admin());

-- Exemplo (troque pelo link da foto que você escolheu e tenha a licença de uso):
-- insert into public.cidade_fundos (cidade_chave, nome, foto_url, credito) values
--   ('sao paulo', 'São Paulo', 'https://SEU-LINK/sao-paulo.jpg', 'Foto: autor / fonte')
-- on conflict (cidade_chave) do update set foto_url = excluded.foto_url, credito = excluded.credito, ativo = true, updated_at = now();
