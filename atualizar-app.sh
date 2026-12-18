#!/bin/bash
# Atualização rápida do app publicado, iPhone e Android de uma vez (sem passar pela Apple nem pelo Google): telas, textos, UX e correções.
# NÃO serve para mudança nativa (biblioteca nova, permissão, ícone, SDK) — essa precisa de versão nova na loja.
# Uso: bash ~/Projetos/meu-app-isolado/atualizar-app.sh "o que mudou"
cd "$(dirname "$0")" || exit 1
MSG="${1:-Ajustes do app}"
echo "=== Enviando atualização: $MSG ==="
EXPO_PUBLIC_SUPABASE_URL=https://fyisfucgzpdwupjterlh.supabase.co \
EXPO_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_qSAiGoo7ZEGZ0IboqClunQ_NyJ8OnbY \
npx eas-cli@latest update --channel production --platform all --message "$MSG" \
  && echo "Pronto! Quem tem o app recebe ao abrir: aparece 'Atualizando o app…' e já abre na versão nova (internet lenta: na abertura seguinte)."
