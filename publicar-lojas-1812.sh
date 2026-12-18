#!/bin/bash
# 18/12/2026 — Versão nova nas lojas (App Store e Google Play), para quem BAIXAR o app já abrir com tudo atualizado
# (perfil novo, Promoção, abertura com os ícones do app, atualização na 1ª abertura, vídeo de apresentação gravado e tocado no app).
# O runtime continua 1.0.0: quem já tem o app e quem baixar a versão nova recebem as MESMAS atualizações pelo ar.
# Leva ~1h na nuvem do Expo; a Apple revisa em 1 a 2 dias.
# Uso: bash ~/Projetos/meu-app-isolado/publicar-lojas-1812.sh
cd "$(dirname "$0")" || exit 1
grep -q '"runtimeVersion": "1.0.0"' app.json || { echo "app.json sem runtimeVersion 1.0.0. Pare e me chame."; exit 1; }

# Vídeo dentro do app (gravar e tocar): precisa do expo-video nesta versão das lojas.
if ! grep -q '"expo-video"' package.json; then
  echo "Instalando o player de vídeo (expo-video)..."
  npx expo install expo-video || { echo "Não deu para instalar o expo-video. Me mande o print."; exit 1; }
  git add package.json package-lock.json && git commit -q -m "expo-video para o vídeo de apresentação" 2>/dev/null
fi

ATUAL=$(grep -m1 '"version"' app.json | sed -E 's/.*"version": "([^"]+)".*/\1/')
echo "Versão no app.json: $ATUAL"
read -p "A versão $ATUAL já foi ENVIADA às lojas antes (ontem ou outro dia)? (s/n) " ja
if [ "$ja" = "s" ]; then
  NOVA=$(echo "$ATUAL" | awk -F. '{print $1"."$2"."$3+1}')
  sed -i '' -E "s/\"version\": \"$ATUAL\"/\"version\": \"$NOVA\"/" app.json
  echo "Versão trocada para $NOVA (a loja não aceita repetir o número)."
else
  NOVA=$ATUAL
  echo "Mantendo a versão $NOVA."
fi

git add app.json && git commit -q -m "Versão $NOVA nas lojas" 2>/dev/null
git push -q origin HEAD:main 2>/dev/null

echo "Vai gerar e enviar iPhone e Android (versão $NOVA). O Expo pode pedir login ou para confirmar credenciais: responda no Terminal."
read -p "Continuar? (s/n) " r
[ "$r" = "s" ] || { echo "Parei aqui. Nada foi enviado às lojas."; exit 0; }
npx eas-cli@latest build --platform all --profile production --auto-submit || { echo "O build ou o envio falhou. Me mande o print."; exit 1; }
echo ""
echo "Pronto. Apple: App Store Connect › versão $NOVA › escolha o build e clique em Enviar para revisão (se não foi sozinho)."
echo "Google: Play Console › Produção › Criar nova versão com o build $NOVA e publicar (se não foi sozinho)."
