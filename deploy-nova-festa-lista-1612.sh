#!/bin/bash
# 16/12/2026 — Portal ADM › "Nova festa": lê a página da casa no Shotgun (lista para marcar), separa as noites de um evento
# de vários dias e lê a legenda que a casa mandou. Só portal: não mexe no banco nem no app.
# Uso: bash ~/Projetos/meu-app-isolado/deploy-nova-festa-lista-1612.sh
cd "$(dirname "$0")" || exit 1
ARQ="portal-b2b-lgbt/src/lib/lerLegenda.ts portal-b2b-lgbt/src/lib/lerLinkFesta.ts portal-b2b-lgbt/src/app/api/admin/nova-festa/route.ts portal-b2b-lgbt/src/components/NovaFestaAdm.tsx deploy-nova-festa-lista-1612.sh"
echo "=== 1/3 Conferindo o portal ==="
(cd portal-b2b-lgbt && npx tsc --noEmit -p .) || { echo "Erro de tipos no portal. Nada foi enviado."; exit 1; }
echo "=== 2/3 Guardando (só os arquivos desta mudança) ==="
git add $ARQ || exit 1
if git diff --cached --quiet -- $ARQ; then echo "Nada novo para guardar."
else git commit -q -m "Portal ADM: Nova festa lê a página da casa no Shotgun, separa noites e lê legenda colada" -- $ARQ && echo "Guardado." || { echo "Não deu para guardar. Nada foi enviado."; exit 1; }
fi
echo "=== 3/3 Enviando o portal para a Vercel (main) ==="
git push origin HEAD:main && echo "Enviado. A Vercel publica em 1 a 3 minutos." || { echo "O GitHub recusou o envio. Me mande esta mensagem."; exit 1; }
