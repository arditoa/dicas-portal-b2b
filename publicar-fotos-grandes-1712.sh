#!/bin/bash
# 17/12/2026 — Modo parceiro: fotos grandes do Instagram/Shotgun/Sympla, carrossel completo com o dia de cada flyer e grade rápida.
# + "Reservar" em cada dia da página da casa (se a casa recebe reservas) e Home: todos os bares com flyer em "Hoje" no lançamento.
# Ordem: confere → git → portal (Vercel) → app. Não tem SQL.
# Uso: bash ~/Projetos/meu-app-isolado/publicar-fotos-grandes-1712.sh
cd "$(dirname "$0")" || exit 1
set -f # nomes com [ ] e ( ) não viram curinga
P=portal-b2b-lgbt/src
C=src/components/parceiro
ARQ="$P/lib/igFila.ts $P/app/api/ig/posts/route.ts src/lib/parceiro/instagram.ts $C/FlyerGrande.tsx $C/EscolherDoInstagram.tsx $C/CartaoPostsInstagram.tsx $C/CartaoFestasDosIngressos.tsx $C/FolhaSemanaInstagram.tsx src/lib/parceiro/fontesIngresso.ts src/components/publico/FileiraCartazes.tsx src/components/OQueRolaAqui.tsx src/app/reserva/[id].tsx src/app/(tabs)/index.tsx src/app/(tabs)/events.tsx publicar-fotos-grandes-1712.sh"

echo "=== 1/3 Conferindo o código ==="
ERROS=$(npx tsc --noEmit -p tsconfig.checagem.json 2>&1 | grep -E "^src/.*error TS" | grep -vE "^src/lib/(auth|requireAuth)\.ts")
if [ -n "$ERROS" ]; then echo "$ERROS"; echo "Erro no app. Nada foi enviado. Me mande o print."; exit 1; fi
(cd portal-b2b-lgbt && npx tsc --noEmit -p .) || { echo "Erro no portal. Nada foi enviado. Me mande o print."; exit 1; }
echo "Código ok."

echo "=== 2/3 Guardando e enviando o portal (só os arquivos desta mudança) ==="
git add $ARQ || { echo "Não consegui guardar. Nada foi enviado."; exit 1; }
if git diff --cached --quiet -- $ARQ; then echo "Nada novo para guardar."; else
  git commit -q -m "Modo parceiro: fotos grandes, carrossel completo e grade rápida; Reservar por dia; Home com todos os bares de hoje" -- $ARQ \
    || { echo "Não consegui guardar. Nada foi enviado."; exit 1; }
fi
git push origin HEAD:main || { echo "O GitHub recusou o envio. O app NÃO foi atualizado. Me mande o print."; exit 1; }
echo "Portal enviado. A Vercel publica em 1 a 3 minutos."

echo "=== 3/3 Enviando o app (iPhone e Android) ==="
read -p "A Vercel já mostra o portal como Ready? Atualizar o app agora? (s/n) " r
[ "$r" = "s" ] || { echo "O app não foi atualizado. Rode de novo quando quiser."; exit 0; }
bash ./atualizar-app.sh "Fotos grandes no Modo parceiro, Reservar por dia e Home com todos os bares de hoje" || { echo "O app não foi enviado. Me mande o print."; exit 1; }
echo "Feche e abra o app duas vezes."
