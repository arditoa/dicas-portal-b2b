#!/bin/bash
# 26/12/2026 — "Quem está aqui agora" (fase 2a) para o teste no Vezpa.
# Ordem: confere o código → confere a migração 198 no banco → guarda no git → atualiza o app pelo ar.
# Se faltar a migração, o script para e deixa o SQL copiado para colar no Supabase.
# Uso: bash ~/Projetos/meu-app-isolado/publicar-quem-esta-aqui-2612.sh
cd "$(dirname "$0")" || exit 1
SUPA=https://fyisfucgzpdwupjterlh.supabase.co
CHAVE=sb_publishable_qSAiGoo7ZEGZ0IboqClunQ_NyJ8OnbY   # chave pública, a mesma do atualizar-app.sh

echo "=== 1/4 Conferindo o código ==="
ERROS=$(npx tsc --noEmit -p tsconfig.checagem.json 2>&1 | grep -E "^src/.*error TS" | grep -vE "^src/lib/(auth|requireAuth)\.ts")
if [ -n "$ERROS" ]; then echo "$ERROS"; echo "Erro no app. Nada foi enviado. Me mande o print."; exit 1; fi
echo "Código ok."

echo "=== 2/4 Conferindo o banco (migração 198) ==="
R=$(curl -s -m 20 -X POST "$SUPA/rest/v1/rpc/quem_esta_aqui_status" -H "apikey: $CHAVE" -H "Content-Type: application/json" -d '{"p_local":"00000000-0000-0000-0000-000000000000"}') \
  || { echo "Sem resposta do banco. Confira a internet e rode de novo. Nada foi enviado."; exit 1; }
if echo "$R" | grep -q "PGRST202"; then
  pbcopy < supabase-migration/198_quem_esta_aqui.sql 2>/dev/null
  echo "Falta rodar a migração 198. O SQL já está copiado: cole no Supabase (SQL Editor), clique em Run e rode este script de novo."
  echo "No fim do SQL deve aparecer: funcoes = 13 e balde_publico = false."
  echo "Nada foi enviado."; exit 1
fi
echo "Banco ok."

read -p "Já testou no Expo Go com uma conta da equipe? Publicar agora? (s/n) " r
[ "$r" = "s" ] || { echo "Nada foi enviado."; exit 0; }

echo "=== 3/4 Guardando no git ==="
git add supabase-migration/198_quem_esta_aqui.sql src/lib/quemEstaAqui.ts src/app/quem-esta-aqui \
  src/components/perfil/CartaoQuemEstaAqui.tsx src/components/perfil/FeedDoLocal.tsx "src/app/business/[id].tsx" publicar-quem-esta-aqui-2612.sh \
  || { echo "Não consegui guardar. Nada foi enviado."; exit 1; }
if git diff --cached --quiet; then echo "Nada novo para guardar."; else
  git commit -q -m "Quem está aqui agora (fase 2a): Modo visível, aceno, conexão e conversa; só equipe ou casa ligada" \
    || { echo "Não consegui guardar. Nada foi enviado."; exit 1; }
  echo "Guardado."
fi
git push origin HEAD:main || echo "Aviso: o GitHub recusou o envio (o app sobe mesmo assim)."

echo "=== 4/4 Enviando o app (iPhone e Android) ==="
bash ./atualizar-app.sh "Quem está aqui agora: teste da equipe" || { echo "O app não foi enviado. Me mande o print."; exit 1; }
echo "Feche e abra o app duas vezes. Na página do Vezpa, a aba Quem está aqui aparece como AO VIVO para a equipe."
