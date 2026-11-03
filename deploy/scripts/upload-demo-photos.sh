#!/bin/sh
# Envia as fotos das lojas de demonstração (tmp/storage/tenants, geradas no
# desenvolvimento) para o bucket de fotos. Rode na sua máquina, na raiz do
# repositório, com um deploy/.env que tenha as chaves do R2.
. "$(dirname "$0")/lib.sh"

SOURCE=${1:-tmp/storage}
[ -d "$SOURCE/tenants" ] || { echo "Nada em $SOURCE/tenants" >&2; exit 1; }

S3_MOUNT=$(cd "$SOURCE" && pwd) s3 s3 sync tenants "s3://$(env_get S3_BUCKET)/tenants" \
  --only-show-errors
echo "Fotos de demonstração enviadas para $(env_get S3_BUCKET)"
