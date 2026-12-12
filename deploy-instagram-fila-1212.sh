#!/bin/bash
# 12/12/2026 — Instagram das casas, parte 2: tela "Instagram das casas" no Portal ADM, chave "Deixar o Dicas subir…"
# no app (Início e Meu espaço), aviso "A equipe Dicas subiu…" no Início e leitura diária automática (cron da Vercel).
# ANTES: rode no Supabase (SQL Editor) a 188 e depois a 189 (supabase-migration/189_ig_fila_equipe_e_avisos.sql).
# ANTES: crie CRON_SECRET em Vercel › dicasportalparceiro › Settings › Environment Variables (texto longo aleatório).
# Uso: bash ~/Projetos/meu-app-isolado/deploy-instagram-fila-1212.sh
cd "$(dirname "$0")" || exit 1

echo "=== 1/4 Conferindo o portal ==="
if ! (cd portal-b2b-lgbt && npx tsc --noEmit); then echo "Erro no portal. Nada foi enviado. Me mande o print."; exit 1; fi
echo "Portal ok."

echo "=== 2/4 Conferindo os arquivos do app que mudaram ==="
ERROS=$(npx tsc --noEmit -p . 2>&1 | grep -E "^src/(lib/parceiro/instagram|components/parceiro/(ChaveEquipeIg|BannerInstagram|CartaoPostsInstagram)|app/parceiro/\(abas\)/espaco)")
if [ -n "$ERROS" ]; then echo "$ERROS"; echo "Erro no app. Nada foi enviado. Me mande o print."; exit 1; fi
echo "App ok."

echo "=== 3/4 Guardando e enviando (a Vercel publica o portal sozinha) ==="
git add portal-b2b-lgbt/vercel.json portal-b2b-lgbt/src/lib/instagram.ts portal-b2b-lgbt/src/lib/igFila.ts supabase-migration/188_ig_fila_de_posts.sql portal-b2b-lgbt/src/app/api/ig \
  portal-b2b-lgbt/src/app/api/admin/ig-fila portal-b2b-lgbt/src/app/api/cron portal-b2b-lgbt/src/components/PainelInstagramCasas.tsx \
  portal-b2b-lgbt/src/app/admin/page.tsx supabase-migration/189_ig_fila_equipe_e_avisos.sql \
  src/lib/parceiro/instagram.ts src/components/parceiro/ChaveEquipeIg.tsx src/components/parceiro/BannerInstagram.tsx \
  src/components/parceiro/CartaoPostsInstagram.tsx "src/app/parceiro/(abas)/espaco.tsx" "src/app/parceiro/(abas)/index.tsx" src/app/parceiro/festa-editar.tsx src/components/parceiro/EscolherDoInstagram.tsx deploy-instagram-fila-1212.sh docs/COMPLIANCE_INSTAGRAM_EQUIPE_12-12.md
git commit -q -m "Instagram das casas: fila no Portal ADM, chave da equipe no app, aviso de subido pela equipe, leitura diária" && echo "Guardado." || echo "Nada novo para guardar."
git push origin HEAD:main || { echo "Não consegui enviar. Rode 'git pull --rebase origin main' e tente de novo."; exit 1; }

echo "=== 4/4 App (pelo ar) ==="
read -p "Já testou no Expo Go (Início com Instagram conectado e Meu espaço)? Enviar o app agora? (s/n) " r
[ "$r" = "s" ] && bash ./atualizar-app.sh "Instagram: o Dicas sobe sua festa se você esquecer (dá para desligar)"
echo ""
echo "Pronto. Portal: em ~1 minuto, /admin › Instagram das casas."
echo "Leitura automática: todo dia às 10h (Brasília). Para testar já: /admin › Instagram das casas › 'Ler Instagram de todas'."
