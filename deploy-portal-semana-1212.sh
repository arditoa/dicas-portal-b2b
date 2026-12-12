#!/bin/bash
# Sobe SO o portal: leitura da "agenda da semana" do Instagram + titulo limpo. A Vercel publica sozinha depois do push.
# Uso (Terminal do Mac):  bash ~/Projetos/meu-app-isolado/deploy-portal-semana-1212.sh
cd "$(dirname "$0")" || exit 1
echo "=== 1/3 Conferindo o portal (TypeScript) ==="
if ! (cd portal-b2b-lgbt && npx tsc --noEmit); then echo "Erro de codigo. Nada foi enviado."; exit 1; fi
echo "OK: sem erros."
echo ""
echo "=== 2/3 Enviando ==="
git add portal-b2b-lgbt/src/lib/instagram.ts portal-b2b-lgbt/src/lib/igSemana.ts portal-b2b-lgbt/src/lib/igFila.ts portal-b2b-lgbt/src/app/api/ig
if git diff --cached --quiet; then echo "Nada mudou."; exit 0; fi
git commit -q -m "Portal: agenda da semana do Instagram (le a semana, titulo limpo)"
git push origin HEAD:main || { echo "Nao consegui enviar. Rode 'git pull --rebase origin main' e tente de novo."; exit 1; }
echo ""
echo "=== 3/3 Pronto ==="
echo "A Vercel publica em ~1 minuto."
