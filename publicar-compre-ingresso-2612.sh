#!/bin/bash
# 26/12/2026 — "Compre seu ingresso": tela no app + fileira na Home + site dicaslgbt.com.br/compreseuingresso.
# Antes: rodar supabase-migration/200_compre_seu_ingresso.sql no Supabase (sem ele, a lista só fica vazia, nada quebra).
# Ordem: encaixa → confere → git → espera o site → app. Se algo falhar, para antes de atualizar o app.
# Uso: cd ~/Projetos/meu-app-isolado && bash publicar-compre-ingresso-2612.sh
cd "$(dirname "$0")" || exit 1
SITE=https://www.dicaslgbt.com.br

echo "=== 1/5 Encaixando Home, Meus ingressos, links do site e fotos no cartão do Match ==="
python3 scripts/aplicar_compre_ingresso.py && python3 scripts/aplicar_fotos_no_cartao_match.py || { echo "Não consegui encaixar. Nada foi enviado. Me mande o print."; exit 1; }

echo "=== 2/5 Conferindo o código ==="
ERROS=$(npx tsc --noEmit -p tsconfig.checagem.json 2>&1 | grep -E "^src/.*error TS" | grep -vE "^src/lib/(auth|requireAuth)\.ts")
if [ -n "$ERROS" ]; then echo "$ERROS"; echo "Erro no app. Nada foi enviado. Me mande o print."; exit 1; fi
echo "Código ok."
read -p "Publicar agora? (s/n) " r
[ "$r" = "s" ] || { echo "Nada foi enviado."; exit 0; }

echo "=== 3/5 Guardando e enviando ==="
git add src/lib/compreIngresso.ts src/app/compre-seu-ingresso.tsx src/components/publico/FileiraIngressos.tsx \
  "src/app/(tabs)/index.tsx" src/app/ingressos.tsx landing-dicaslgbt/src/app/compreseuingresso/page.tsx \
  landing-dicaslgbt/next.config.* supabase-migration/200_compre_seu_ingresso.sql scripts/aplicar_compre_ingresso.py \
  src/components/perfil/CartaoQuemEstaAqui.tsx src/components/perfil/FeedDoLocal.tsx scripts/aplicar_fotos_no_cartao_match.py \
  publicar-compre-ingresso-2612.sh || { echo "Não consegui guardar. Nada foi enviado."; exit 1; }
if git diff --cached --quiet; then echo "Nada novo para guardar."; else
  git commit -q -m "Compre seu ingresso (app e dicaslgbt.com.br/compreseuingresso); Match LGBT com fotos no cartão da casa" \
    || { echo "Não consegui guardar. Nada foi enviado."; exit 1; }
fi
git push origin HEAD:main || { echo "O GitHub recusou o envio. O app NÃO foi atualizado. Me mande o print."; exit 1; }

echo "=== 4/5 Esperando o site entrar no ar (até 8 minutos) ==="
NO_AR=""
for i in $(seq 1 48); do
  [ "$(curl -s -m 10 -o /dev/null -w "%{http_code}" "$SITE/compreseuingresso")" = "200" ] && { NO_AR=1; break; }
  sleep 10
done
[ -n "$NO_AR" ] || { echo "O site ainda não publicou. O app NÃO foi atualizado. Confira na Vercel e rode de novo."; exit 1; }
echo "Site no ar: $SITE/compreseuingresso"

echo "=== 5/5 Enviando o app (iPhone e Android) ==="
bash ./atualizar-app.sh "Compre seu ingresso e fotos do Match no cartão da casa" || { echo "O app não foi enviado. Me mande o print."; exit 1; }
echo "Pronto. Feche e abra o app duas vezes. A fileira e a lista aparecem quando a primeira festa abrir a venda."
