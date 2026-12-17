#!/bin/bash
# 17/12/2026 — Agenda da semana do Instagram: cada dia com o flyer dele (carrossel). Leva junto o "Nova festa" novo do ADM (16/12).
# Ordem: confere → git → portal (Vercel) → app. Não tem SQL.
# Uso: bash ~/Projetos/meu-app-isolado/publicar-flyer-por-dia-1712.sh
cd "$(dirname "$0")" || exit 1
P=portal-b2b-lgbt/src
ARQ="$P/lib/instagram.ts $P/lib/igFila.ts $P/app/api/ig/importar/route.ts $P/lib/lerLegenda.ts $P/lib/lerLinkFesta.ts $P/app/api/admin/nova-festa/route.ts $P/components/NovaFestaAdm.tsx src/lib/parceiro/instagram.ts src/components/parceiro/FolhaSemanaInstagram.tsx deploy-nova-festa-lista-1612.sh publicar-flyer-por-dia-1712.sh"

echo "=== 1/3 Conferindo o código ==="
ERROS=$(npx tsc --noEmit -p tsconfig.checagem.json 2>&1 | grep -E "^src/.*error TS" | grep -vE "^src/lib/(auth|requireAuth)\.ts")
if [ -n "$ERROS" ]; then echo "$ERROS"; echo "Erro no app. Nada foi enviado. Me mande o print."; exit 1; fi
(cd portal-b2b-lgbt && npx tsc --noEmit -p .) || { echo "Erro no portal. Nada foi enviado. Me mande o print."; exit 1; }
echo "Código ok."

echo "=== 2/3 Guardando e enviando o portal (só os arquivos desta mudança) ==="
git add $ARQ || { echo "Não consegui guardar. Nada foi enviado."; exit 1; }
if git diff --cached --quiet -- $ARQ; then echo "Nada novo para guardar."; else
  git commit -q -m "Agenda da semana do Instagram: flyer de cada dia; Nova festa lê a página da casa no Shotgun e legenda colada" -- $ARQ \
    || { echo "Não consegui guardar. Nada foi enviado."; exit 1; }
fi
git push origin HEAD:main || { echo "O GitHub recusou o envio. O app NÃO foi atualizado. Me mande o print."; exit 1; }
echo "Portal enviado. A Vercel publica em 1 a 3 minutos."

echo "=== 3/3 Enviando o app (iPhone e Android) ==="
read -p "A Vercel já mostra o portal como Ready? Atualizar o app agora? (s/n) " r
[ "$r" = "s" ] || { echo "O app não foi atualizado. Rode de novo quando quiser."; exit 0; }
bash ./atualizar-app.sh "Agenda da semana com o flyer de cada dia" || { echo "O app não foi enviado. Me mande o print."; exit 1; }
echo "Feche e abra o app duas vezes."
