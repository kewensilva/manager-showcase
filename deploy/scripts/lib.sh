# Funções comuns dos scripts de deploy. Uso: . "$(dirname "$0")/lib.sh"
set -eu

DEPLOY_DIR=$(cd "$(dirname "$0")/.." && pwd)
ENV_FILE=${ENV_FILE:-$DEPLOY_DIR/.env}

[ -f "$ENV_FILE" ] || {
  echo "Arquivo $ENV_FILE não encontrado (copie de deploy/.env.example)." >&2
  exit 1
}

# Lê uma variável do .env sem executá-lo (há valores com espaços e "<").
env_get() {
  sed -n "s/^$1=//p" "$ENV_FILE" | tail -n 1
}

# AWS CLI em contêiner, apontando para o R2 (ou outro S3) do .env.
s3() {
  docker run --rm -i \
    -e AWS_ACCESS_KEY_ID="$(env_get S3_ACCESS_KEY)" \
    -e AWS_SECRET_ACCESS_KEY="$(env_get S3_SECRET_KEY)" \
    -e AWS_DEFAULT_REGION="$(env_get S3_REGION)" \
    -e AWS_REQUEST_CHECKSUM_CALCULATION=when_required \
    -e AWS_RESPONSE_CHECKSUM_VALIDATION=when_required \
    -v "${S3_MOUNT:-$PWD}:/work" -w /work \
    amazon/aws-cli:2.39.3 --endpoint-url "$(env_get S3_ENDPOINT)" "$@"
}

compose() {
  docker compose -f "$DEPLOY_DIR/compose.yml" --env-file "$ENV_FILE" "$@"
}
