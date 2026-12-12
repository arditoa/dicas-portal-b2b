#!/bin/bash
# 12/12/2026 — Ajustes dos testadores: links (Indicar a amigos / WhatsApp), idioma EN/ES na Conta, Home e Mapa,
# foto na Conta, Modo Parceiro em cartão, "Benefícios ligados" discreto, hora do aviso no Cheguei bem
# e a página /volta do portal. Tudo vai PELO AR (sem mudança nativa, sem SQL).
# Uso: bash ~/Projetos/meu-app-isolado/deploy-ajustes-testadores-1212.sh
cd "$(dirname "$0")" || exit 1

echo "=== 1/4 Conferindo o código (app e portal) ==="
ERROS=$(npx tsc --noEmit -p . 2>&1 | grep -E "^src/")
if [ -n "$ERROS" ]; then echo "$ERROS"; echo "Erro no código do app. Nada foi enviado. Me mande o print."; exit 1; fi
if ! (cd portal-b2b-lgbt && npx tsc --noEmit); then echo "Erro no portal. Nada foi enviado. Me mande o print."; exit 1; fi
echo "Código ok."

echo "=== 2/4 Guardando no histórico ==="
git add src scripts/checar-i18n.py tsconfig.checagem.json deploy-ajustes-testadores-1212.sh "portal-b2b-lgbt/src/app/volta" 2>/dev/null
git commit -q -m "Ajustes dos testadores 12/12: links e WhatsApp, idioma EN/ES (Conta, Home, Mapa), foto na Conta, Modo Parceiro em cartão, Benefícios ligados discreto, Cheguei bem com hora do aviso" && echo "Guardado." || echo "Nada novo para guardar."

echo "=== 3/4 Enviando para o GitHub (main) — a Vercel publica o portal sozinha ==="
git push origin HEAD:main || echo "Aviso: o envio ao GitHub falhou (rode 'git pull --rebase origin main' e tente de novo). O app sobe mesmo assim no passo 4."

echo "=== 4/4 Enviando para quem tem o app (iPhone e Android) ==="
read -p "Já testou no Expo Go (Indicar a amigos, Indicar parceiro, idioma English, Conta com foto, benefícios)? Enviar agora? (s/n) " r
[ "$r" = "s" ] && bash ./atualizar-app.sh "Ajustes dos testadores: links, WhatsApp, idioma, foto na Conta e Cheguei bem"
echo "Pronto. Feche e abra o app duas vezes para pegar a atualização."
