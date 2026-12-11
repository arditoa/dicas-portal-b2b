#!/bin/bash
# 02/12/2026 — Portal: cadastro com razão social + nome fantasia, tick na Relação com a comunidade LGBT+,
# várias categorias/subcategorias (destaque só na principal) e /admin › Relatórios › Locais cadastrados.
# ANTES: migration 171 no Supabase (já rodada em 02/12).
# O app (src/) NÃO sobe por aqui: as mudanças dele vão junto no próximo build/Expo (abrir-no-expo-go.sh).
# Uso: bash ~/Projetos/meu-app-isolado/deploy-cadastro-relatorio-0212.sh
cd "$(dirname "$0")" || exit 1
echo "=== Conferindo o portal (TypeScript) ==="
(cd portal-b2b-lgbt && npx tsc --noEmit) || { echo "Erro de codigo. Nada foi enviado."; exit 1; }
git add \
  supabase-migration/171_razao_social_varias_categorias_relatorio.sql \
  portal-b2b-lgbt/src/lib/limitesCategoria.ts \
  portal-b2b-lgbt/src/lib/planilhaSimples.ts \
  portal-b2b-lgbt/src/lib/texto.ts \
  portal-b2b-lgbt/src/components/cadastro/Tick.tsx \
  portal-b2b-lgbt/src/components/cadastro/SeletorRelacaoComunidade.tsx \
  portal-b2b-lgbt/src/components/cadastro/SeletorCategorias.tsx \
  portal-b2b-lgbt/src/components/cadastro/FormularioLocal.tsx \
  portal-b2b-lgbt/src/components/cadastro/FormularioFesta.tsx \
  portal-b2b-lgbt/src/components/RelatorioLocais.tsx \
  portal-b2b-lgbt/src/components/PosicaoLocal.tsx \
  portal-b2b-lgbt/src/components/PainelCategorias.tsx \
  portal-b2b-lgbt/src/app/dashboard/perfil/page.tsx \
  portal-b2b-lgbt/src/app/admin/page.tsx
git diff --cached --shortstat
read -p "Subir agora? (s/n) " r
if [ "$r" = "s" ]; then
  git commit -m "Portal: razão social + nome fantasia, tick na relação com a comunidade, várias categorias (destaque só na principal) e relatório de locais no admin

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01XXn2UB1i61hRaSzL6akSFt" && git push && echo "Enviado! A Vercel publica em 1 a 2 minutos."
else
  git reset -q; echo "Cancelado."
fi
