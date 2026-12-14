#!/bin/bash
# 14/12/2026 — Portal ADM: botão "Nova festa" (colar link da Sympla/Shotgun/site ou preencher à mão) + Aprovações limpas.
# Uso: bash ~/Projetos/meu-app-isolado/deploy-nova-festa-1412.sh
cd "$(dirname "$0")" || exit 1
echo "=== 1/3 Conferindo o portal ==="
(cd portal-b2b-lgbt && npx tsc --noEmit -p .) || { echo "Erro de tipos no portal. Nada foi enviado."; exit 1; }
echo "=== 2/3 Guardando ==="
git add portal-b2b-lgbt/src/app/admin/page.tsx portal-b2b-lgbt/src/components/NovaFestaAdm.tsx \
  portal-b2b-lgbt/src/lib/lerLinkFesta.ts portal-b2b-lgbt/src/app/api/admin/nova-festa/route.ts deploy-nova-festa-1412.sh
git commit -q -m "Portal ADM: Nova festa por link (Sympla, Shotgun, site) ou à mão, com aviso de duplicada e onde aparece" && echo "Guardado."
echo "=== 3/3 Enviando para a Vercel (main) ==="
git push origin HEAD:main && echo "Enviado. A Vercel publica em 1 a 3 minutos." || echo "O GitHub recusou o envio. Me mande o print."
