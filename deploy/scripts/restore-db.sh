#!/bin/sh
# Restaura um dump do bucket de backups. SUBSTITUI os dados atuais.
#   deploy/scripts/restore-db.sh                         lista os dumps
#   deploy/scripts/restore-db.sh showcase-<data>.dump    restaura esse dump
. "$(dirname "$0")/lib.sh"

BACKUP_BUCKET=$(env_get BACKUP_BUCKET)

if [ $# -eq 0 ]; then
  s3 s3 ls "s3://$BACKUP_BUCKET/postgres/"
  exit 0
fi

FILE=$1
printf 'Isto apaga os dados atuais e restaura %s. Digite "restaurar": ' "$FILE"
read -r answer
[ "$answer" = restaurar ] || { echo "Cancelado."; exit 1; }

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
S3_MOUNT=$WORK s3 s3 cp "s3://$BACKUP_BUCKET/postgres/$FILE" "$FILE" --only-show-errors

compose stop api storefront
compose exec -T postgres pg_restore -U showcase -d showcase --clean --if-exists --no-owner <"$WORK/$FILE"
compose start api storefront
echo "Restaurado: $FILE"
