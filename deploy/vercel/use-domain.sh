#!/bin/sh
# Demonstração na Vercel: troca os endereços *.vercel.app pelo domínio próprio.
# Rode na raiz do repositório, com o login da Vercel feito, DEPOIS que os
# registros do DNS do registro.br estiverem no ar (docs/04-architecture/deploy.md).
#   deploy/vercel/use-domain.sh [dominio]      (padrão: gestormoov.com.br)
#
# Mapa (domínios já adicionados aos projetos na Vercel):
#   <dominio>, www  → gestormoov-site (portfólio)
#   painel.         → showcase-demo-painel
#   admin.          → showcase-demo-admin
#   api.            → showcase-demo-api
#   <slug>.         → showcase-demo-vitrine (uma entrada por loja: add-store-domain.sh)
# Os endereços *.vercel.app continuam funcionando.
set -eu

DOMAIN=${1:-gestormoov.com.br}
ENV_FILE=deploy/vercel/.env
VERCEL="npx -y vercel@65.11.0 --non-interactive"
API_PROJECT=showcase-demo-api

[ -f "$ENV_FILE" ] || { echo "Falta $ENV_FILE" >&2; exit 1; }
for host in "$DOMAIN" "painel.$DOMAIN" "admin.$DOMAIN" "api.$DOMAIN"; do
  if [ -z "$(dig +short "$host")" ]; then
    echo "$host ainda não resolve: confira os registros no DNS do registro.br." >&2
    exit 1
  fi
done

set_env() {
  $VERCEL env update "$1" --project "$API_PROJECT" --environment production \
    --value "$2" --yes >/dev/null
  echo "  $1=$2"
}

echo "API: variáveis de ambiente"
set_env PLATFORM_BASE_DOMAIN "$DOMAIN"
set_env STORE_ADMIN_URL "https://painel.$DOMAIN"
set_env MASTER_ADMIN_URL "https://admin.$DOMAIN"
set_env CORS_ORIGINS "https://painel.$DOMAIN,https://admin.$DOMAIN,https://showcase-demo-painel.vercel.app,https://showcase-demo-admin.vercel.app"
set_env MAIL_FROM "GESTORMOOV <nao-responda@$DOMAIN>"

echo "Banco: subdomínio <slug>.$DOMAIN vira o endereço principal de cada loja"
psql "$(sed -n 's/^DIRECT_URL=//p' "$ENV_FILE")" -v ON_ERROR_STOP=1 -q <<SQL
BEGIN;
UPDATE tenant_domains d SET hostname = t.slug || '.$DOMAIN', "updatedAt" = now()
  FROM tenants t
  WHERE d."tenantId" = t.id AND d.type = 'SUBDOMAIN' AND d.hostname <> t.slug || '.$DOMAIN';
UPDATE tenant_domains SET "isPrimary" = false
  WHERE "tenantId" IN (SELECT "tenantId" FROM tenant_domains WHERE type = 'SUBDOMAIN');
UPDATE tenant_domains SET "isPrimary" = true, status = 'ACTIVE'
  WHERE type = 'SUBDOMAIN';
COMMIT;
SELECT t.slug, d.hostname FROM tenant_domains d JOIN tenants t ON t.id = d."tenantId"
  WHERE d."isPrimary" ORDER BY 1;
SQL

echo "API: novo deploy para valer as variáveis"
$VERCEL link --yes --project "$API_PROJECT" >/dev/null
rm -f .env.local
$VERCEL deploy --prod --yes >/dev/null
echo "Pronto: https://$DOMAIN · https://painel.$DOMAIN · https://admin.$DOMAIN"
