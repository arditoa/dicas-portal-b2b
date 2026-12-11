-- 172 — 02/12/2026 (Andrea): todo cadastro digitado em CAIXA ALTA aparece sempre em formato de título
-- (nome/bairro/cidade/contato dos locais e título das festas e eventos).
-- Vale para qualquer porta de entrada (site, Modo parceiro, app, /admin, SQL), porque roda no banco.
-- Regra: só mexe quando o texto NÃO tem nenhuma letra minúscula. Quem escreve "DJ Pri" ou "iFood" fica como escreveu.
-- Também tira do nome o número de CNPJ/MEI do começo e o tipo de empresa do fim (LTDA, ME, EPP, EIRELI, S/A).
-- O texto original em maiúsculas vai para razao_social quando ela está vazia (no cadastro novo).
-- Acento não dá para adivinhar (LABORATORIO vira Laboratorio): esse ajuste continua manual.
-- Seguro rodar mais de uma vez.
begin;

create or replace function public.texto_sem_caixa_alta(p text, p_eh_nome boolean default true)
returns text language plpgsql immutable as $$
declare
  s text := btrim(regexp_replace(coalesce(p, ''), '\s+', ' ', 'g'));
  palavras text[];
  w text; wu text; out text := ''; i int := 0;
  minusculas text[] := array['de','da','do','das','dos','e','em','na','no','nas','nos','a','o','as','os','para','com','por'];
  siglas text[] := array['LGBT','LGBT+','LGBTQIA+','LGBTQIAPN+','DJ','MC','SP','RJ','BH','DF','ONG','TV','FM','SPA','B&B','II','III','IV','VIP','EUA','USA'];
begin
  if s = '' then return nullif(btrim(coalesce(p, '')), ''); end if;
  if s ~ '[a-zà-ÿ]' then return s; end if;          -- já tem minúscula: respeita
  if p_eh_nome then
    s := regexp_replace(s, '^\d{2}\.?\d{3}\.?\d{3}(/\d{4}-?\d{2})?\s+', '');           -- "31.635.075 FULANO"
    for i in 1..3 loop
      s := regexp_replace(s, '[\s,.\-]+(LTDA\.?|LIMITADA|ME|EPP|EIRELI|MEI|S/?A\.?|S\.A\.?)$', '', 'i');
    end loop;
    s := btrim(s, ' -.,');
  end if;
  palavras := string_to_array(s, ' ');
  i := 0;
  foreach w in array palavras loop
    i := i + 1;
    wu := upper(w);
    if wu = any(siglas) then
      out := out || ' ' || wu;
    elsif i > 1 and lower(w) = any(minusculas) then
      out := out || ' ' || lower(w);
    else
      -- primeira letra maiúscula, resto minúsculo; também depois de hífen ("SÃO-JOÃO" → "São-João")
      out := out || ' ' || (
        select string_agg(upper(left(parte, 1)) || lower(substr(parte, 2)), '-' order by n)
          from unnest(string_to_array(w, '-')) with ordinality t(parte, n)
      );
    end if;
  end loop;
  return nullif(btrim(out), '');
end $$;

create or replace function public.locais_sem_caixa_alta()
returns trigger language plpgsql as $$
begin
  if new.nome is not null and new.nome !~ '[a-zà-ÿ]' then
    if tg_op = 'INSERT' and new.razao_social is null then
      new.razao_social := btrim(new.nome);
    end if;
    new.nome := coalesce(public.texto_sem_caixa_alta(new.nome, true), new.nome);
  end if;
  if new.bairro is not null and new.bairro !~ '[a-zà-ÿ]' then new.bairro := public.texto_sem_caixa_alta(new.bairro, false); end if;
  if new.bairro_exibicao is not null and new.bairro_exibicao !~ '[a-zà-ÿ]' then new.bairro_exibicao := public.texto_sem_caixa_alta(new.bairro_exibicao, false); end if;
  -- 03/12/2026: cidade vazia ('') ficava null e quebrava o NOT NULL da coluna; só mexe quando tem letra
  if new.cidade is not null and new.cidade ~ '[A-ZÀ-Ý]' and new.cidade !~ '[a-zà-ÿ]' then
    -- cidades comuns sem acento no CNPJ/CEP ("SAO PAULO") voltam com acento
    new.cidade := coalesce((select c from (values ('SAO PAULO','São Paulo'),('BRASILIA','Brasília'),('GOIANIA','Goiânia'),('BELEM','Belém'),
      ('FLORIANOPOLIS','Florianópolis'),('VITORIA','Vitória'),('MACEIO','Maceió'),('SAO LUIS','São Luís'),('JOAO PESSOA','João Pessoa'),
      ('CUIABA','Cuiabá'),('SAO JOSE DOS CAMPOS','São José dos Campos'),('SAO BERNARDO DO CAMPO','São Bernardo do Campo'),
      ('SANTO ANDRE','Santo André'),('RIBEIRAO PRETO','Ribeirão Preto'),('PIRENOPOLIS','Pirenópolis'),('NITEROI','Niterói'),
      ('SAO CAETANO DO SUL','São Caetano do Sul'),('JUNDIAI','Jundiaí'),('UBERLANDIA','Uberlândia'),('MARINGA','Maringá'),
      ('LONDRINA','Londrina'),('PALMAS','Palmas'),('ALTO PARAISO DE GOIAS','Alto Paraíso de Goiás')) m(k, c)
      where m.k = upper(btrim(new.cidade))), public.texto_sem_caixa_alta(new.cidade, false), new.cidade);
  end if;
  if new.contato_nome is not null and new.contato_nome !~ '[a-zà-ÿ]' then new.contato_nome := public.texto_sem_caixa_alta(new.contato_nome, false); end if;
  return new;
end $$;

drop trigger if exists trg_locais_sem_caixa_alta on public.locais;
create trigger trg_locais_sem_caixa_alta before insert or update of nome, bairro, bairro_exibicao, cidade, contato_nome on public.locais
  for each row execute function public.locais_sem_caixa_alta();

-- Festas e eventos: o título segue a mesma regra (só quando vem TODO em maiúsculas; não mexe em LTDA etc.).
create or replace function public.eventos_sem_caixa_alta()
returns trigger language plpgsql as $$
begin
  if new.titulo is not null and new.titulo !~ '[a-zà-ÿ]' then
    new.titulo := coalesce(public.texto_sem_caixa_alta(new.titulo, false), new.titulo);
  end if;
  return new;
end $$;
drop trigger if exists trg_eventos_sem_caixa_alta on public.eventos;
create trigger trg_eventos_sem_caixa_alta before insert or update of titulo on public.eventos
  for each row execute function public.eventos_sem_caixa_alta();
update public.eventos set titulo = titulo where titulo !~ '[a-zà-ÿ]';

-- Arruma de uma vez os que já estão no banco em CAIXA ALTA (o gatilho faz o trabalho).
update public.locais
   set razao_social = coalesce(razao_social, btrim(nome)),
       nome = nome, bairro = bairro, bairro_exibicao = bairro_exibicao, cidade = cidade, contato_nome = contato_nome
 where nome !~ '[a-zà-ÿ]' or bairro !~ '[a-zà-ÿ]' or bairro_exibicao !~ '[a-zà-ÿ]' or cidade !~ '[a-zà-ÿ]' or contato_nome !~ '[a-zà-ÿ]';

commit;

-- Conferência: deve voltar 0 linhas
select id, nome, cidade from public.locais where nome !~ '[a-zà-ÿ]'
union all select id, titulo, null from public.eventos where titulo !~ '[a-zà-ÿ]';
