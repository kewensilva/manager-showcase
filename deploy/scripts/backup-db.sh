#!/bin/sh
# Dump do PostgreSQL enviado ao bucket de backups (R2). Rode no servidor;
# o server-setup.sh agenda uma execução diária no cron.
. "$(dirname "$0")/lib.sh"

BACKUP_BUCKET=$(env_get BACKUP_BUCKET)
[ -n "$BACKUP_BUCKET" ] || { echo "Defina BACKUP_BUCKET no .env" >&2; exit 1; }

STAMP=$(date -u +%Y%m%dT%H%M%SZ)
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
FILE="showcase-$STAMP.dump"

# Formato custom (-Fc): já comprimido e restaurável com pg_restore.
compose exec -T postgres pg_dump -U showcase -d showcase -Fc >"$WORK/$FILE"
[ -s "$WORK/$FILE" ] || { echo "Dump vazio, abortando" >&2; exit 1; }

S3_MOUNT=$WORK s3 s3 cp "$FILE" "s3://$BACKUP_BUCKET/postgres/$FILE" --only-show-errors
echo "$(date -u +%FT%TZ) backup enviado: $FILE ($(du -h "$WORK/$FILE" | cut -f1))"
