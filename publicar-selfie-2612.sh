#!/bin/bash
# 26/12/2026 — Quem está aqui agora: corrige o "Tirar selfie". Só app, sem SQL.
# Uso: bash ~/Projetos/meu-app-isolado/publicar-selfie-2612.sh
cd "$(dirname "$0")" || exit 1
ERROS=$(npx tsc --noEmit -p tsconfig.checagem.json 2>&1 | grep -E "^src/.*error TS" | grep -vE "^src/lib/(auth|requireAuth)\.ts")
if [ -n "$ERROS" ]; then echo "$ERROS"; echo "Erro no app. Nada foi enviado. Me mande o print."; exit 1; fi
git add "src/app/quem-esta-aqui/[local].tsx" publicar-selfie-2612.sh && git commit -q -m "Quem está aqui: selfie pelo mesmo caminho do app parceiro" && echo "Guardado."
bash ./atualizar-app.sh "Quem está aqui: tirar selfie" || { echo "O app não foi enviado. Me mande o print."; exit 1; }
echo "Feche e abra o app duas vezes e tente a selfie de novo."
