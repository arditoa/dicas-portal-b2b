#!/bin/bash
# 17/12/2026 — Fechamento do dia (depois de publicar-fotos-grandes-1712.sh). Só o app: não mexe no portal e não tem SQL.
#  • Eventos: festas de Hoje/Amanhã em flyer grande, como os bares.
#  • Página da casa: Reservar e Ingresso em botão redondo na linha do "Eu vou"; festa + dia da agenda iguais viram um flyer só.
#  • Reserva: título "Sua reserva" e "Avisar a casa no WhatsApp".
#  • Cupons: foto da casa, bairro e distância, "Vale agora" primeiro, "Ver no mapa" (abre o Mapa com "Com cupom").
# Uso: bash ~/Projetos/meu-app-isolado/publicar-fechamento-1712.sh
cd "$(dirname "$0")" || exit 1
set -f
ARQ="src/app/(tabs)/events.tsx src/app/(tabs)/explore.tsx src/app/coupons.tsx src/app/reserva/[id].tsx src/components/OQueRolaAqui.tsx publicar-fechamento-1712.sh"

echo "=== 1/3 Conferindo o código ==="
ERROS=$(npx tsc --noEmit -p tsconfig.checagem.json 2>&1 | grep -E "^src/.*error TS" | grep -vE "^src/lib/(auth|requireAuth)\.ts")
if [ -n "$ERROS" ]; then echo "$ERROS"; echo "Erro no app. Nada foi enviado. Me mande o print."; exit 1; fi
echo "Código ok."

echo "=== 2/3 Guardando no GitHub ==="
git add $ARQ || { echo "Não consegui guardar. Nada foi enviado."; exit 1; }
if git diff --cached --quiet -- $ARQ; then echo "Nada novo para guardar."; else
  git commit -q -m "Fechamento 17/12: festas grandes em Eventos, Reservar/Ingresso na página da casa, aviso no WhatsApp da reserva, cupons com distância e mapa" -- $ARQ \
    || { echo "Não consegui guardar. Nada foi enviado."; exit 1; }
fi
git push origin HEAD:main || { echo "O GitHub recusou o envio. O app NÃO foi atualizado. Me mande o print."; exit 1; }

echo "=== 3/3 Enviando o app (iPhone e Android) ==="
bash ./atualizar-app.sh "Festas grandes, Reservar e Ingresso, cupons com distância e mapa" || { echo "O app não foi enviado. Me mande o print."; exit 1; }
echo "Pronto. Feche e abra o app duas vezes."
