#!/bin/sh
# Demonstração na Vercel: dá à loja <slug> o endereço <slug>.gestormoov.com.br
# (ou <slug>-showcase.vercel.app com DOMAIN=vercel).
# Adiciona o alias ao projeto da vitrine e o marca como domínio principal no
# banco. Rode na raiz do repositório, com o login da Vercel feito.
#   deploy/vercel/add-store-domain.sh <slug>
set -eu

SLUG=${1:?uso: deploy/vercel/add-store-domain.sh <slug>}
DOMAIN=${DOMAIN:-gestormoov.com.br}
if [ "$DOMAIN" = vercel ]; then HOST="$SLUG-showcase.vercel.app"; else HOST="$SLUG.$DOMAIN"; fi
PROJECT=${VERCEL_STOREFRONT_PROJECT:-showcase-demo-vitrine}
ENV_FILE=deploy/vercel/.env
VERCEL="npx -y vercel@65.11.0 --non-interactive"

[ -f "$ENV_FILE" ] || { echo "Falta $ENV_FILE" >&2; exit 1; }

BODY=$(mktemp)
trap 'rm -f "$BODY"' EXIT
printf '{"name":"%s"}' "$HOST" >"$BODY"
# 409 = alias já está no projeto; segue para o banco.
$VERCEL api "/v10/projects/$PROJECT/domains" -X POST --input "$BODY" --raw >/dev/null 2>&1 ||
  echo "Aviso: a Vercel recusou $HOST (talvez já esteja no projeto ou em uso por outra conta)."

DATABASE_URL=$(sed -n 's/^DIRECT_URL=//p' "$ENV_FILE") \
  npx tsx --tsconfig tsconfig.base.json deploy/vercel/store-domain.ts "$SLUG" "$HOST"
