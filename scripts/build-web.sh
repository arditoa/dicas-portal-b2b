#!/bin/bash
# Gera a versão web do app e prepara a pasta ~/dicas-app-web (link do time).
#
# Por que este script existe: o `expo export` coloca as fontes dos ícones em
# assets/node_modules/..., e a Vercel IGNORA qualquer pasta "node_modules"
# no deploy. Resultado: no link, todos os ícones viravam quadradinhos.
# Aqui a pasta é renomeada para assets/vendor e o código é ajustado.
#
# Uso (no Terminal do Mac):
#   cd ~/Projetos/meu-app-isolado && bash scripts/build-web.sh
#   cd ~/dicas-app-web && npx vercel --prod
set -e
SAIDA="${TMPDIR:-/tmp}/dicas-web-build"
DESTINO="$HOME/dicas-app-web"
rm -rf "$SAIDA"
npx expo export --platform web --output-dir "$SAIDA"
mv "$SAIDA/assets/node_modules" "$SAIDA/assets/vendor"
for f in "$SAIDA"/_expo/static/js/web/*.js; do
  sed -i.bak 's#/assets/node_modules/#/assets/vendor/#g' "$f" && rm -f "$f.bak"
done
rm -rf "$DESTINO/_expo" "$DESTINO/assets"
cp -R "$SAIDA/_expo" "$SAIDA/assets" "$DESTINO/"
cp "$SAIDA/index.html" "$SAIDA/favicon.ico" "$SAIDA/metadata.json" "$DESTINO/"
# iPhone (Safari): a barra do navegador cobria os nomes das abas embaixo.
# 100dvh = so a area visivel da tela, entao o menu de baixo nunca fica cortado.
if ! grep -q "altura-visivel" "$DESTINO/index.html"; then
  sed -i.bak 's|</head>|<style id="altura-visivel">html,body{height:100%;height:100dvh;background:#0B0B0E;}#root{height:100%;height:100dvh;}</style></head>|' "$DESTINO/index.html" && rm -f "$DESTINO/index.html.bak"
fi
echo "Pronto. Agora rode: cd $DESTINO && npx vercel --prod"
