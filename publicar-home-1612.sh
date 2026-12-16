#!/bin/bash
# 16/12/2026 — Publica tudo o que está pronto desde 14/12: Home (Próximos rolês, Em alta, Ganhe mais, títulos), aba Eventos,
# Cupons, Modo parceiro (Agenda, Porta, Clientes, Conexões) e a conexão com Shotgun/Sympla.
# Ordem: confere → banco (migração 191) → portal → app. Se faltar algo, para e avisa.
# Uso: bash ~/Projetos/meu-app-isolado/publicar-home-1612.sh
cd "$(dirname "$0")" || exit 1
SUPA=https://fyisfucgzpdwupjterlh.supabase.co
CHAVE=sb_publishable_qSAiGoo7ZEGZ0IboqClunQ_NyJ8OnbY   # chave pública, a mesma do atualizar-app.sh
PORTAL=https://dicas-portal-b2b-dun.vercel.app

echo "=== 1/5 Conferindo o código ==="
# src/lib/auth.ts e requireAuth.ts são do servidor antigo e não entram no app.
ERROS=$(npx tsc --noEmit -p tsconfig.checagem.json 2>&1 | grep -E "^src/.*error TS" | grep -vE "^src/lib/(auth|requireAuth)\.ts")
if [ -n "$ERROS" ]; then echo "$ERROS"; echo "Erro no app. Nada foi enviado. Me mande o print."; exit 1; fi
(cd portal-b2b-lgbt && npx tsc --noEmit -p .) || { echo "Erro no portal. Nada foi enviado. Me mande o print."; exit 1; }
echo "Código ok."

echo "=== 2/5 Conferindo o banco (migração 191) ==="
R=$(curl -s -m 20 -X POST "$SUPA/rest/v1/rpc/fontes_ingresso_status" -H "apikey: $CHAVE" -H "Content-Type: application/json" -d '{"p_local":"00000000-0000-0000-0000-000000000000"}') \
  || { echo "Sem resposta do banco. Confira a internet e rode de novo. Nada foi enviado."; exit 1; }
if echo "$R" | grep -q "PGRST202"; then
  pbcopy < supabase-migration/191_fontes_ingresso.sql 2>/dev/null
  echo "Falta rodar a migração 191. O SQL já está copiado: cole no Supabase (SQL Editor), clique em Run e rode este script de novo."
  echo "Nada foi enviado."; exit 1
fi
echo "Banco ok."

read -p "Já conferiu no Expo Go (Home, Eventos, Cupons, Modo parceiro)? Publicar agora? (s/n) " r
[ "$r" = "s" ] || { echo "Nada foi enviado."; exit 0; }

echo "=== 3/5 Guardando no git ==="
git add src supabase-migration/191_fontes_ingresso.sql deploy-fontes-ingresso-1412.sh publicar-home-1612.sh \
  portal-b2b-lgbt/src/lib/fontesIngresso.ts portal-b2b-lgbt/src/app/api/fontes portal-b2b-lgbt/src/app/api/admin/fontes \
  portal-b2b-lgbt/src/app/api/admin/ig-fila portal-b2b-lgbt/src/components/PainelInstagramCasas.tsx portal-b2b-lgbt/src/components/ConectarCasaAdm.tsx \
  || { echo "Não consegui guardar. Nada foi enviado."; exit 1; }
if git diff --cached --quiet; then echo "Nada novo para guardar."; else
  git commit -q -m "App 16/12: Home com Próximos rolês, Em alta e Ganhe mais; Eventos e Cupons; Modo parceiro com Conexões (Shotgun e Sympla)" \
    || { echo "Não consegui guardar. Nada foi enviado."; exit 1; }
  echo "Guardado."
fi

echo "=== 4/5 Enviando o portal (Vercel) ==="
git push origin HEAD:main || { echo "O GitHub recusou o envio. O app NÃO foi atualizado. Me mande o print."; exit 1; }
echo "Esperando o portal novo entrar no ar (até 6 minutos)..."
NO_AR=""
for i in $(seq 1 36); do
  C=$(curl -s -m 10 -o /dev/null -w "%{http_code}" "$PORTAL/api/fontes/eventos")
  case "$C" in 400|401|403) NO_AR=1; break;; esac
  sleep 10
done
[ -n "$NO_AR" ] || { echo "O portal não respondeu a tempo (último código: $C). O app NÃO foi atualizado. Confira a Vercel e rode de novo."; exit 1; }
echo "Portal no ar."

echo "=== 5/5 Enviando o app (iPhone e Android) ==="
bash ./atualizar-app.sh "Home nova: próximos rolês, em alta e benefícios; modo parceiro com conexões" || { echo "O app não foi enviado. Me mande o print."; exit 1; }
echo "Feche e abra o app duas vezes para ver a novidade."
