#!/bin/bash
# Fontes de ingresso (Shotgun e Sympla): portal primeiro, depois o app. Antes, rode a migracao 191 no Supabase.
# Uso (Terminal do Mac):  bash ~/Projetos/meu-app-isolado/deploy-fontes-ingresso-1412.sh
cd "$(dirname "$0")" || exit 1
echo "=== 1/4 Conferindo o portal (TypeScript) ==="
if ! (cd portal-b2b-lgbt && npx tsc --noEmit); then echo "Erro de codigo no portal. Nada foi enviado."; exit 1; fi
echo "=== 2/4 Conferindo o app (TypeScript) ==="
if npx tsc --noEmit 2>&1 | grep -v _removido | grep -q "error TS"; then echo "Erro de codigo no app. Nada foi enviado."; npx tsc --noEmit 2>&1 | grep -v _removido | head; exit 1; fi
echo "OK: sem erros."
echo ""
echo "=== 3/4 Enviando ==="
git add portal-b2b-lgbt/src/lib/fontesIngresso.ts portal-b2b-lgbt/src/app/api/fontes portal-b2b-lgbt/src/app/api/admin/ig-fila portal-b2b-lgbt/src/app/api/admin/fontes portal-b2b-lgbt/src/components/PainelInstagramCasas.tsx portal-b2b-lgbt/src/components/ConectarCasaAdm.tsx \
  src/lib/parceiro/fontesIngresso.ts src/components/parceiro/ConectarIngresso.tsx src/components/parceiro/CartaoFestasDosIngressos.tsx "src/app/parceiro/(abas)/espaco.tsx" "src/app/parceiro/(abas)/index.tsx" src/app/parceiro/festa-editar.tsx \
  supabase-migration/191_fontes_ingresso.sql deploy-fontes-ingresso-1412.sh
if git diff --cached --quiet; then echo "Nada mudou."; exit 0; fi
git commit -q -m "Fontes de ingresso: Shotgun e Sympla no app e no ADM (Conectar casa: Instagram, Shotgun, Sympla)"
git push origin HEAD:main || { echo "Nao consegui enviar. Rode 'git pull --rebase origin main' e tente de novo."; exit 1; }
echo ""
echo "=== 4/4 Pronto ==="
echo "O portal (Vercel) publica em ~1 minuto. Para o app, depois rode: bash ~/Projetos/meu-app-isolado/atualizar-app.sh \"Ingressos: Shotgun e Sympla\"  (ou o deploy oficial que voce usa)."
