#!/bin/bash
# 08/12/2026 — Segurança: senha provisória sorteada (portal) + Modo equipe novo e mensagens de senha (app).
# Uso: bash ~/Projetos/meu-app-isolado/deploy-seguranca-0812.sh
cd "$(dirname "$0")" || exit 1
echo "=== 1/3 Conferindo o portal ==="
(cd portal-b2b-lgbt && npx tsc --noEmit -p .) || { echo "Erro de tipos no portal. Nada foi enviado."; exit 1; }
echo "=== 2/3 Enviando o portal (Vercel) ==="
git add portal-b2b-lgbt/src/lib/parceiroAuth.ts supabase-migration/178_fechar_leitura_publica_de_perfis.sql \
  "src/app/adm/(abas)/aprovar.tsx" "src/app/adm/(abas)/numeros.tsx" "src/app/adm/(abas)/_layout.tsx" "src/app/adm/(abas)/index.tsx" "src/app/adm/(abas)/locais.tsx" \
  "src/app/adm/local/[id].tsx" src/lib/adm/login.ts src/app/parceiro/trocar-senha.tsx src/lib/erroAuth.ts
git commit -m "Seguranca: senha provisoria sorteada, perfis fechados; Modo equipe: aprovar em sequencia, login no WhatsApp e painel Numeros" && git push
echo "=== 3/3 Atualizando o app pelo ar (sem Apple) ==="
read -p "Já testou no Expo Go? Enviar a atualização do app agora? (s/n) " r
[ "$r" = "s" ] && bash ./atualizar-app.sh "Modo equipe: Resumo, vencimento do plano, Conta com grupo Trabalho e autenticador no app, aprovar em sequência, login no WhatsApp; senhas mais seguras"
echo "Pronto."
