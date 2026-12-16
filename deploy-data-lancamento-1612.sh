#!/bin/bash
# 16/12/2026 — mensagens aos parceiros: lançamento ao público na segunda semana de janeiro. Só o portal; o app não muda.
# Uso: bash ~/Projetos/meu-app-isolado/deploy-data-lancamento-1612.sh
cd "$(dirname "$0")" || exit 1
echo "=== 1/3 Conferindo o portal ==="
(cd portal-b2b-lgbt && npx tsc --noEmit -p .) || { echo "Erro de tipos no portal. Nada foi enviado."; exit 1; }
echo "=== 2/3 Guardando ==="
ARQ=(portal-b2b-lgbt/src/lib/whatsappParceiros.ts portal-b2b-lgbt/src/app/admin/page.tsx portal-b2b-lgbt/src/components/PainelWhatsappParceiros.tsx deploy-data-lancamento-1612.sh)
git add "${ARQ[@]}" || { echo "Não consegui guardar. Nada foi enviado."; exit 1; }
git commit -q -m "Mensagens aos parceiros: lançamento na segunda semana de janeiro" -- "${ARQ[@]}" && echo "Guardado."
echo "=== 3/3 Enviando para a Vercel (main) ==="
git push origin HEAD:main && echo "Enviado. A Vercel publica em 1 a 3 minutos." || echo "Aviso: o GitHub recusou o envio (o portal NÃO mudou)."
