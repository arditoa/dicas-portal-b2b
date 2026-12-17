#!/bin/bash
# 17/12/2026 — Mapa com aviso grande de localização desligada + festa compartilhada com o flyer no WhatsApp.
# Ordem: confere → git → site e portal (Vercel) → app. Não tem SQL. Se algo falhar, para antes de atualizar o app.
# Uso: bash ~/Projetos/meu-app-isolado/publicar-mapa-e-flyer-1712.sh
cd "$(dirname "$0")" || exit 1
SITE=https://www.dicaslgbt.com.br
PORTAL=https://dicas-portal-b2b-dun.vercel.app

echo "=== 1/4 Conferindo o código ==="
ERROS=$(npx tsc --noEmit -p tsconfig.checagem.json 2>&1 | grep -E "^src/.*error TS" | grep -vE "^src/lib/(auth|requireAuth)\.ts")
if [ -n "$ERROS" ]; then echo "$ERROS"; echo "Erro no app. Nada foi enviado. Me mande o print."; exit 1; fi
(cd portal-b2b-lgbt && npx tsc --noEmit -p .) || { echo "Erro no portal. Nada foi enviado. Me mande o print."; exit 1; }
echo "Código ok."
read -p "Já conferiu o mapa no Expo Go? Publicar agora? (s/n) " r
[ "$r" = "s" ] || { echo "Nada foi enviado."; exit 0; }

echo "=== 2/4 Guardando e enviando o site e o portal ==="
git add src landing-dicaslgbt/next.config.ts portal-b2b-lgbt/next.config.ts "portal-b2b-lgbt/src/app/e/[id]/page.tsx" \
  portal-b2b-lgbt/src/components/ingressos/PaginaFesta.tsx publicar-mapa-e-flyer-1712.sh || { echo "Não consegui guardar. Nada foi enviado."; exit 1; }
if git diff --cached --quiet; then echo "Nada novo para guardar."; else
  git commit -q -m "Mapa: aviso claro de localização desligada e abre na cidade certa; festa compartilhada com flyer no WhatsApp" \
    || { echo "Não consegui guardar. Nada foi enviado."; exit 1; }
fi
git push origin HEAD:main || { echo "O GitHub recusou o envio. O app NÃO foi atualizado. Me mande o print."; exit 1; }

echo "=== 3/4 Esperando o site e o portal entrarem no ar (até 8 minutos) ==="
ZERO=00000000-0000-0000-0000-000000000000
NO_SITE=""; NO_PORTAL=""
for i in $(seq 1 48); do
  curl -s -m 10 -o /dev/null -w "%{redirect_url}" "$SITE/e/$ZERO" | grep -q "/e/$ZERO" && NO_SITE=1
  # Antes da publicação, o redutor de imagem responde "not allowed" para o nosso armazenamento.
  R=$(curl -s -m 10 -w " http:%{http_code}" "$PORTAL/_next/image?url=https%3A%2F%2Ffyisfucgzpdwupjterlh.supabase.co%2Fstorage%2Fv1%2Fobject%2Fpublic%2Ffotos-eventos%2Fnao-existe.jpg&w=1080&q=75")
  if [ -n "$R" ] && ! echo "$R" | grep -qE "not allowed|http:000"; then NO_PORTAL=1; fi
  [ -n "$NO_SITE" ] && [ -n "$NO_PORTAL" ] && break
  sleep 10
done
[ -n "$NO_SITE" ] || { echo "O site (dicaslgbt.com.br) ainda não publicou. O app NÃO foi atualizado. Confira na Vercel e rode de novo."; exit 1; }
[ -n "$NO_PORTAL" ] || { echo "O portal ainda não publicou. O app NÃO foi atualizado. Confira na Vercel e rode de novo."; exit 1; }
echo "Site e portal no ar."

echo "=== 4/4 Enviando o app (iPhone e Android) ==="
bash ./atualizar-app.sh "Mapa avisa quando a localização está desligada; festa compartilhada com flyer" || { echo "O app não foi enviado. Me mande o print."; exit 1; }
echo "Feche e abra o app duas vezes. Depois compartilhe uma festa com você mesma no WhatsApp para ver o flyer."
