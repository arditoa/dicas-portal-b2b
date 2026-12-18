#!/bin/bash
# 17/12/2026 (noite) — App e portal:
#   • Reservar com texto nos cartões (página da casa e Eventos › Nos bares), WhatsApp quando a casa reserva por lá,
#     "Reservado ✓"/"Aguardando" no dia certo e "Sua reserva" só no dia dela;
#   • Compartilhar o bar com o flyer de hoje (página pública /c/<id>, também por dia: ?d=AAAA-MM-DD);
#   • Atualização pelo ar já na 1ª abertura (iPhone e Android), com "Atualizando o app…".
# Ordem: confere → git → site e portal (Vercel) → app pelo ar. Não tem SQL.
# Uso: bash ~/Projetos/meu-app-isolado/publicar-reserva-e-link-do-bar-1712.sh
cd "$(dirname "$0")" || exit 1
SITE=https://www.dicaslgbt.com.br
PORTAL=https://dicas-portal-b2b-dun.vercel.app
ARQ="app.json src/lib/reservaDia.ts src/components/BotaoReservar.tsx src/components/OQueRolaAqui.tsx src/app/(tabs)/events.tsx src/app/reserva/[id].tsx src/lib/atualizacaoRapida.tsx src/app/_layout.tsx src/lib/linkFesta.ts src/lib/parceiro/agenda.ts src/app/business/[id].tsx portal-b2b-lgbt/src/app/c/[id]/page.tsx landing-dicaslgbt/next.config.ts publicar-reserva-e-link-do-bar-1712.sh publicar-lojas-1712.sh"

echo "=== 1/4 Conferindo o código ==="
ERROS=$(npx tsc --noEmit -p tsconfig.checagem.json 2>&1 | grep -E "^src/.*error TS" | grep -vE "^src/lib/(auth|requireAuth)\.ts")
if [ -n "$ERROS" ]; then echo "$ERROS"; echo "Erro no app. Nada foi enviado. Me mande o print."; exit 1; fi
(cd portal-b2b-lgbt && npx tsc --noEmit -p .) || { echo "Erro no portal. Nada foi enviado. Me mande o print."; exit 1; }
echo "Código ok."

echo "=== 2/4 Guardando e enviando o site e o portal (só os arquivos desta mudança) ==="
IFS=' ' read -r -a LISTA <<< "$ARQ"
git add -- "${LISTA[@]}" || { echo "Não consegui guardar. Nada foi enviado."; exit 1; }
if git diff --cached --quiet -- "${LISTA[@]}"; then echo "Nada novo para guardar."; else
  git commit -q -m "Reservar com texto e WhatsApp por dia; bar compartilhado com flyer (/c/<id>); atualização na 1ª abertura" -- "${LISTA[@]}" \
    || { echo "Não consegui guardar. Nada foi enviado."; exit 1; }
fi
git push origin HEAD:main || { echo "O GitHub recusou o envio. O app NÃO foi atualizado. Me mande o print."; exit 1; }

echo "=== 3/4 Esperando o site e o portal entrarem no ar (até 8 minutos) ==="
ZERO=00000000-0000-0000-0000-000000000000
OK_SITE=""; OK_PORTAL=""
for i in $(seq 1 48); do
  curl -s -m 10 -o /dev/null -w "%{redirect_url}" "$SITE/c/$ZERO" | grep -q "/c/$ZERO" && OK_SITE=1
  curl -s -m 15 "$PORTAL/c/$ZERO" | grep -q "Não achamos esta casa" && OK_PORTAL=1
  [ -n "$OK_SITE" ] && [ -n "$OK_PORTAL" ] && break
  sleep 10
done
[ -n "$OK_SITE" ] || { echo "O site (dicaslgbt.com.br) ainda não publicou. O app NÃO foi atualizado. Confira na Vercel e rode de novo."; exit 1; }
[ -n "$OK_PORTAL" ] || { echo "O portal ainda não publicou. O app NÃO foi atualizado. Confira na Vercel e rode de novo."; exit 1; }
echo "Site e portal no ar."

echo "=== 4/4 Enviando o app pelo ar (iPhone e Android) ==="
bash ./atualizar-app.sh "Reservar por dia com WhatsApp; bar compartilhado com flyer; atualização na 1ª abertura" || { echo "O app não foi enviado. Me mande o print."; exit 1; }
echo "Feche e abra o app duas vezes (esta é a última vez: daqui em diante ele atualiza na 1ª abertura)."
echo "Teste: página do Vezpa › compartilhar com você mesma no WhatsApp; e Eventos › Nos bares › Reservar."
