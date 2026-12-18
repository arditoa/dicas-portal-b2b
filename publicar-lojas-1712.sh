#!/bin/bash
# 17/12/2026 — Versão 1.0.1 nas lojas (App Store e Google Play) com tudo o que já subiu pelo ar.
# Rode DEPOIS de publicar-reserva-e-link-do-bar-1712.sh. Leva ~1h na nuvem do Expo; a Apple ainda revisa (1 a 2 dias).
# A "versão do motor" (runtime) continua 1.0.0: quem está na 1.0.0 e quem baixar a 1.0.1 recebem as MESMAS atualizações pelo ar.
# Uso: bash ~/Projetos/meu-app-isolado/publicar-lojas-1712.sh
cd "$(dirname "$0")" || exit 1
grep -q '"runtimeVersion": "1.0.0"' app.json || { echo "app.json sem runtimeVersion 1.0.0. Pare e me chame."; exit 1; }
echo "Vai gerar e enviar iPhone e Android (versão 1.0.1). O Expo pode pedir para você entrar na conta ou confirmar as credenciais: responda no Terminal."
read -p "Continuar? (s/n) " r
[ "$r" = "s" ] || { echo "Nada foi feito."; exit 0; }
npx eas-cli@latest build --platform all --profile production --auto-submit || { echo "O build ou o envio falhou. Me mande o print."; exit 1; }
echo "Pronto. Apple: confira no App Store Connect › 1.0.1 e clique em Enviar para revisão, se ele não enviar sozinho."
echo "Google: confira no Play Console › Produção (ou Teste interno) e publique a versão nova."
