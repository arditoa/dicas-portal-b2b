#!/bin/bash
# 08/12/2026 — Sobe o portal (Vercel) e o app (pelo ar, sem Apple) com tudo do dia.
# Por que existe: o script anterior fazia "git push" num ramo sem destino no GitHub, então o portal NÃO subiu.
# Este envia direto para o ramo main, que é o que a Vercel publica.
# Uso: bash ~/Projetos/meu-app-isolado/deploy-0812-tudo.sh
cd "$(dirname "$0")" || exit 1

echo "=== 1/4 Conferindo o portal ==="
(cd portal-b2b-lgbt && npx tsc --noEmit -p .) || { echo "Erro de tipos no portal. Nada foi enviado."; exit 1; }

echo "=== 2/4 Guardando as mudanças do app de hoje (histórico) ==="
git add "src/app/adm" src/lib/adm src/components/adm src/components/CartaoEquipeDicas.tsx src/components/EntradaEquipe.tsx \
  src/lib/admin.ts "src/app/(tabs)/profile.tsx" src/app/acesso-equipe.tsx \
  supabase-migration/179_admin_agora_nas_casas.sql supabase-migration/180_vencimento_do_plano.sql deploy-0812-tudo.sh 2>/dev/null
git commit -q -m "Modo equipe: Resumo, Agora nas casas, vencimento do plano; Conta com grupo Trabalho e autenticador no app; cadastro mais claro" && echo "Guardado."

read -p "Incluir também o portal de 02/12 (cadastro com várias categorias e relatório de locais, ainda não publicado)? (s/n) " p
if [ "$p" = "s" ]; then
  git add portal-b2b-lgbt/src
  git commit -q -m "Portal 02/12: cadastro com varias categorias, tick comunidade e relatorio de locais" && echo "Portal 02/12 incluído."
fi

echo "=== 3/4 Enviando o portal para a Vercel (ramo main) ==="
if git push origin HEAD:main; then
  echo "Portal enviado. A Vercel publica sozinha em 1 a 3 minutos."
else
  echo "O GitHub recusou o envio. Nada mudou no portal. Me mande o print desta tela."
  exit 1
fi

echo "=== 4/4 Atualizando o app pelo ar (sem Apple) ==="
read -p "Enviar a atualização do app agora? (s/n) " r
[ "$r" = "s" ] && bash ./atualizar-app.sh "Modo equipe: Resumo, vencimento do plano, Conta com grupo Trabalho e autenticador no app; cadastro mais claro; senhas mais seguras"
echo "Pronto."
