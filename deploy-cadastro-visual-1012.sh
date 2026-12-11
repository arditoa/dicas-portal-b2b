#!/bin/bash
# 10/12/2026 (tarde) — Tela de cadastro mais profissional: 4 opções limpas (Apple, Google, Facebook, e-mail),
# "G" oficial do Google, título maior, abas Entrar/Criar conta com mais contraste. Sobe pelo ar (sem Apple).
# Uso: bash ~/Projetos/meu-app-isolado/deploy-cadastro-visual-1012.sh
cd "$(dirname "$0")" || exit 1
echo "=== 1/3 Guardando ==="
git add src/lib/loginSocial.ts src/components/publico/BotoesSociais.tsx "src/app/(tabs)/profile.tsx" deploy-cadastro-visual-1012.sh 2>/dev/null
git commit -q -m "App: cadastro no mesmo padrão visual e só os logins ligados" && echo "Guardado."
echo "=== 2/3 Enviando para o GitHub (main) ==="
git push origin HEAD:main || echo "Aviso: o envio ao GitHub falhou (o app sobe mesmo assim no passo 3)."
echo "=== 3/3 Atualizando o app pelo ar ==="
read -p "Testou no Expo Go? Enviar agora? (s/n) " r
[ "$r" = "s" ] && bash ./atualizar-app.sh "Cadastro: campos e botões no mesmo padrão; só mostra os logins ligados"
echo "Pronto. Feche e abra o app duas vezes para pegar a atualização."
