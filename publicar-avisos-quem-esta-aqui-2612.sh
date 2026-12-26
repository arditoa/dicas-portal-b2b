#!/bin/bash
# 26/12/2026 — Quem está aqui: "chegou mensagem" na tela e aviso no celular. Rode a migração 199 no Supabase antes.
# Uso: bash ~/Projetos/meu-app-isolado/publicar-avisos-quem-esta-aqui-2612.sh
cd "$(dirname "$0")" || exit 1
python3 scripts/aplicar_avisos_app.py || { echo "Não consegui aplicar a mudança. Nada foi enviado. Me mande o print."; exit 1; }
ERROS=$(npx tsc --noEmit -p tsconfig.checagem.json 2>&1 | grep -E "^src/.*error TS" | grep -vE "^src/lib/(auth|requireAuth)\.ts")
if [ -n "$ERROS" ]; then echo "$ERROS"; echo "Erro no app. Nada foi enviado. Me mande o print."; exit 1; fi
git add src/lib/quemEstaAqui.ts src/app/quem-esta-aqui src/components/perfil/CartaoQuemEstaAqui.tsx "src/app/business/[id].tsx" supabase-migration/199_quem_esta_aqui_avisos.sql scripts/aplicar_avisos_app.py publicar-avisos-quem-esta-aqui-2612.sh
git commit -q -m "Quem está aqui: mensagem nova na tela e aviso no celular; sem conta pede para entrar" && echo "Guardado."
bash ./atualizar-app.sh "Quem está aqui: aviso de mensagem nova e pedido de conta" || { echo "O app não foi enviado. Me mande o print."; exit 1; }
echo "Feche e abra o app duas vezes."
