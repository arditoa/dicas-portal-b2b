#!/bin/bash
# 14/12/2026 — Portal ADM: Aprovações só com o que é aprovação de verdade.
# "Contatos do site" e "Acessos ao portal" viraram itens próprios no menu (grupo Parceiros).
# Uso: bash ~/Projetos/meu-app-isolado/deploy-portal-aprovacoes-1412.sh
cd "$(dirname "$0")" || exit 1
echo "=== 1/3 Conferindo o portal ==="
(cd portal-b2b-lgbt && npx tsc --noEmit -p .) || { echo "Erro de tipos no portal. Nada foi enviado."; exit 1; }
echo "=== 2/3 Guardando ==="
git add portal-b2b-lgbt/src/app/admin/page.tsx deploy-portal-aprovacoes-1412.sh
git commit -q -m "Portal ADM: Aprovações sem contatos nem acessos; Contatos do site e Acessos ao portal no menu" && echo "Guardado."
echo "=== 3/3 Enviando para a Vercel (main) ==="
git push origin HEAD:main && echo "Enviado. A Vercel publica em 1 a 3 minutos." || echo "O GitHub recusou o envio. Me mande o print."
