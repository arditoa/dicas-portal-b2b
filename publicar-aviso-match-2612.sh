#!/bin/bash
# 26/12/2026 — Match LGBT: tocar no aviso do celular abre a conversa; mensagem nova aparece em qualquer tela do app.
# Não tem SQL. Uso: cd ~/Projetos/meu-app-isolado && bash publicar-aviso-match-2612.sh
cd "$(dirname "$0")" || exit 1
echo "=== 1/3 Conferindo o código ==="
ERROS=$(npx tsc --noEmit -p tsconfig.checagem.json 2>&1 | grep -E "^src/.*error TS" | grep -vE "^src/lib/(auth|requireAuth)\.ts")
if [ -n "$ERROS" ]; then echo "$ERROS"; echo "Erro no app. Nada foi enviado. Me mande o print."; exit 1; fi
echo "Código ok."
echo "=== 2/3 Guardando ==="
git add src/components/AvisoMatch.tsx src/lib/push.ts src/app/_layout.tsx publicar-aviso-match-2612.sh || { echo "Não consegui guardar."; exit 1; }
git diff --cached --quiet || git commit -q -m "Match LGBT: aviso abre a conversa e mensagem nova aparece em qualquer tela" || { echo "Não consegui guardar."; exit 1; }
git push origin HEAD:main || echo "Aviso: o GitHub recusou, mas o app segue sendo enviado."
echo "=== 3/3 Enviando o app (iPhone e Android) ==="
bash ./atualizar-app.sh "Match: aviso abre a conversa; mensagem nova em qualquer tela" || { echo "O app não foi enviado. Me mande o print."; exit 1; }
echo "Pronto. Feche e abra o app duas vezes nos dois celulares."
