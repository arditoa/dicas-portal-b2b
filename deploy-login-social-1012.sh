#!/bin/bash
# 10/12/2026 — Login com Apple, Google e Facebook + tela "Complete seu perfil". Sobe pelo ar (sem Apple).
# ANTES de rodar: ligar Apple, Google e Facebook em Supabase › Authentication › Providers
# e pôr dicaslgbt://** e exp://** em Supabase › Authentication › URL Configuration › Redirect URLs.
# Uso: bash ~/Projetos/meu-app-isolado/deploy-login-social-1012.sh
cd "$(dirname "$0")" || exit 1

echo "=== 1/3 Guardando os arquivos do login social ==="
git add src/lib/loginSocial.ts src/components/publico/BotoesSociais.tsx src/app/completar-perfil.tsx src/app/auth-callback.tsx \
  "src/app/(tabs)/profile.tsx" deploy-login-social-1012.sh 2>/dev/null
git commit -q -m "App: entrar com Apple, Google e Facebook; tela Complete seu perfil" && echo "Guardado."

echo "=== 2/3 Enviando para o GitHub (main) ==="
git push origin HEAD:main || echo "Aviso: o envio ao GitHub falhou (o app sobe mesmo assim no passo 3)."

echo "=== 3/3 Atualizando o app pelo ar ==="
read -p "Já ligou os 3 logins no Supabase e testou no Expo Go? Enviar agora? (s/n) " r
[ "$r" = "s" ] && bash ./atualizar-app.sh "Entrar com Apple, Google e Facebook; Complete seu perfil"
echo "Pronto. Feche e abra o app duas vezes para pegar a atualização."
