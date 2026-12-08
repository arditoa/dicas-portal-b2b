-- 178 (08/12/2026) — Segurança/LGPD: a tabela profiles estava com a regra "Leitura pública de perfis" (true),
-- que deixava qualquer pessoa (até sem login, com a chave pública do app) ler telefone, nascimento,
-- status de relacionamento, preferências de público e o caminho da foto de conferência de TODOS os usuários.
-- O app já usa a tabela perfis_publicos (só id, nome de exibição e foto) para mostrar outras pessoas,
-- e todas as funções que leem profiles são SECURITY DEFINER. Continuam valendo:
--   "Acesso ao proprio perfil" (cada um lê/edita o seu) e profiles_select_own_or_admin (equipe lê todos).
drop policy if exists "Leitura pública de perfis" on public.profiles;
