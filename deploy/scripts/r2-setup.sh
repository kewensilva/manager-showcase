#!/bin/sh
# Configura os buckets no R2 (idempotente):
#   - fotos: CORS para upload direto pelo navegador a partir do painel;
#   - backups: apaga dumps mais velhos que BACKUP_RETENTION_DAYS.
# Os buckets em si são criados no painel da Cloudflare (ver deploy-vps.md).
. "$(dirname "$0")/lib.sh"

DOMAIN=$(env_get DOMAIN)
BUCKET=$(env_get S3_BUCKET)
BACKUP_BUCKET=$(env_get BACKUP_BUCKET)
RETENTION=$(env_get BACKUP_RETENTION_DAYS)

s3 s3api put-bucket-cors --bucket "$BUCKET" --cors-configuration "{
  \"CORSRules\": [{
    \"AllowedOrigins\": [\"https://painel.$DOMAIN\", \"https://admin.$DOMAIN\"],
    \"AllowedMethods\": [\"PUT\", \"GET\"],
    \"AllowedHeaders\": [\"*\"],
    \"MaxAgeSeconds\": 3600
  }]
}"
echo "CORS do bucket $BUCKET liberado para painel.$DOMAIN e admin.$DOMAIN"

if [ -n "$BACKUP_BUCKET" ]; then
  s3 s3api put-bucket-lifecycle-configuration --bucket "$BACKUP_BUCKET" \
    --lifecycle-configuration "{
      \"Rules\": [{
        \"ID\": \"expirar-dumps\",
        \"Status\": \"Enabled\",
        \"Filter\": { \"Prefix\": \"postgres/\" },
        \"Expiration\": { \"Days\": ${RETENTION:-14} }
      }]
    }"
  echo "Backups em $BACKUP_BUCKET expiram após ${RETENTION:-14} dias"
fi
