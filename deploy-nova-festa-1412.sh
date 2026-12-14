#!/bin/bash
# 14/12/2026 — Portal ADM: "Nova festa" por link + Avisos (push) por cidade e por gosto. App: informa a cidade do aparelho para os avisos.
# O banco (migração 192) e a função enviar-push já foram atualizados.
# Uso: bash ~/Projetos/meu-app-isolado/deploy-nova-festa-1412.sh
cd "$(dirname "$0")" || exit 1
echo "=== 1/4 Conferindo o portal ==="
(cd portal-b2b-lgbt && npx tsc --noEmit -p .) || { echo "Erro de tipos no portal. Nada foi enviado."; exit 1; }
echo "=== 2/4 Guardando ==="
git add portal-b2b-lgbt/src/app/admin/page.tsx portal-b2b-lgbt/src/components/NovaFestaAdm.tsx portal-b2b-lgbt/src/components/PainelPush.tsx \
  portal-b2b-lgbt/src/lib/lerLinkFesta.ts portal-b2b-lgbt/src/app/api/admin/nova-festa/route.ts \
  src/lib/push.ts src/hooks/useCidadeAtual.ts src/components/CadastroExtras.tsx src/app/beneficios.tsx \
  supabase-functions/enviar-push/index.ts supabase-migration/192_push_por_cidade.sql supabase-migration/193_push_por_gosto.sql supabase-migration/194_push_teste_em_aparelho_da_equipe.sql deploy-nova-festa-1412.sh
git commit -q -m "Portal ADM: Nova festa por link e avisos por cidade; app informa a cidade do aparelho" && echo "Guardado."
echo "=== 3/4 Enviando o portal para a Vercel (main) ==="
git push origin HEAD:main && echo "Enviado. A Vercel publica em 1 a 3 minutos." || echo "Aviso: o GitHub recusou o envio (o app sobe mesmo assim no passo 4)."
echo "=== 4/4 Atualizando o app pelo ar (sem Apple) ==="
read -p "Enviar a atualização do app agora? (s/n) " r
[ "$r" = "s" ] && bash ./atualizar-app.sh "Avisos por cidade e por gosto; O que você curte? em Benefícios"
echo "Pronto."
