-- 11/12/2026 — Faixas de benefícios da Home ("Ganhe mais saindo com o Dicas"), ligadas no Modo equipe (Vitrine > Home).
-- Regra: até 5 faixas ativas ao mesmo tempo (o app mostra no máximo 5, mesmo que haja mais ligadas).
-- A faixa 'conta' é especial: o app troca o texto sozinho (Entrar / Ativar benefícios) e esconde quando a pessoa já ligou os 4.
create table if not exists public.home_faixas_beneficios (
  chave text primary key,
  titulo text not null,
  botao text not null,
  icone text not null default 'gift',
  cor text not null default '#E1306C',
  rota text not null,
  ordem int not null default 0,
  ativo boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.home_faixas_beneficios enable row level security;
drop policy if exists "home_faixas_beneficios leitura" on public.home_faixas_beneficios;
create policy "home_faixas_beneficios leitura" on public.home_faixas_beneficios for select using (true);
drop policy if exists "home_faixas_beneficios admin" on public.home_faixas_beneficios;
create policy "home_faixas_beneficios admin" on public.home_faixas_beneficios for all using (public.is_admin()) with check (public.is_admin());

insert into public.home_faixas_beneficios (chave, titulo, botao, icone, cor, rota, ordem, ativo) values
  ('conta',       'Ative seus benefícios: brindes, cupons e mimo de aniversário', 'Ativar',       'gift',       '#E1306C', '/beneficios',      1, true),
  ('cupons',      'Cupons e Lista VIP que valem hoje',                            'Ver cupons',   'tag',        '#F97316', '/coupons',         2, true),
  ('festas',      'Festas da cidade com Lista VIP e ingresso no app',             'Ver festas',   'zap',        '#8B2CF5', '/(tabs)/events',   3, true),
  ('ingressos',   'Ingresso no app: QR na porta, sem fila',                       'Ver ingressos','smartphone', '#2563EB', '/ingressos',       4, true),
  ('trip',        'Viaje com segurança: roteiros e hospedagens LGBT+',            'Explorar',     'compass',    '#10B981', '/(tabs)/tourism',  5, true),
  ('termometro',  'Onde está bombando agora? Veja o Termômetro da noite',         'Ver agora',    'thermometer','#F5C451', '/termometro',      6, false),
  ('roteiros',    'Roteiros prontos para a sua próxima viagem',                   'Ver roteiros', 'map',        '#0E9F6E', '/roteiros',        7, false),
  ('servicos',    'Serviços LGBT+ de confiança perto de você',                    'Ver serviços', 'briefcase',  '#0F9F90', '/servicos',        8, false)
on conflict (chave) do nothing;
