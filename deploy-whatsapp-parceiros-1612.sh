#!/bin/bash
# 16/12/2026 — Portal ADM › WhatsApp dos parceiros; senha provisória "dicas" + 4 números; app pede para ligar os avisos no 1º acesso.
# Uso: bash ~/Projetos/meu-app-isolado/deploy-whatsapp-parceiros-1612.sh
cd "$(dirname "$0")" || exit 1
echo "=== 1/5 Banco (SQL 195) ==="
pbcopy < supabase-migration/195_whatsapp_parceiros.sql && open "https://supabase.com/dashboard/project/fyisfucgzpdwupjterlh/sql/new"
echo "O SQL já está copiado. No Supabase: cole (Cmd+V) e toque em Run. Deve aparecer 'Success'."
read -p "Rodou com sucesso? (s/n) " r
[ "$r" = "s" ] || { echo "Parei aqui. Nada foi enviado."; exit 1; }
echo "=== 2/5 Conferindo o portal ==="
(cd portal-b2b-lgbt && npx tsc --noEmit -p .) || { echo "Erro de tipos no portal. Nada foi enviado."; exit 1; }
echo "=== 3/5 Guardando ==="
ARQ=(portal-b2b-lgbt/src/app/admin/page.tsx portal-b2b-lgbt/src/components/PainelWhatsappParceiros.tsx \
  portal-b2b-lgbt/src/lib/whatsappParceiros.ts portal-b2b-lgbt/src/lib/parceiroAuth.ts \
  portal-b2b-lgbt/src/app/api/admin/whatsapp-parceiros/route.ts portal-b2b-lgbt/src/app/api/aprovar-local/route.ts \
  portal-b2b-lgbt/src/app/api/aprovar-evento/route.ts \
  src/app/parceiro/ligar-avisos.tsx src/app/parceiro/trocar-senha.tsx src/lib/push.ts src/components/AvisosNoCelular.tsx src/lib/modoParceiro.tsx \
  supabase-migration/195_whatsapp_parceiros.sql deploy-whatsapp-parceiros-1612.sh)
git add "${ARQ[@]}" || { echo "Não consegui guardar. Nada foi enviado."; exit 1; }
git commit -q -m "Portal ADM: WhatsApp dos parceiros por grupo; senha provisória dicas + 4 números; app pede avisos no 1º acesso" -- "${ARQ[@]}" && echo "Guardado."
echo "=== 4/5 Enviando o portal para a Vercel (main) ==="
git push origin HEAD:main && echo "Enviado. A Vercel publica em 1 a 3 minutos." || echo "Aviso: o GitHub recusou o envio (o portal NÃO mudou)."
echo "=== 5/5 Atualizando o app pelo ar (sem Apple nem Google) ==="
read -p "Enviar a atualização do app agora? (s/n) " r
[ "$r" = "s" ] && bash ./atualizar-app.sh "Primeiro acesso do parceiro: ligar os avisos"
echo "Pronto."
