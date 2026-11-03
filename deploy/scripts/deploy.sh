#!/bin/sh
# Envia o código para a VPS e (re)sobe a stack. Rode na raiz do repositório:
#   deploy/scripts/deploy.sh root@<ip>
# O deploy/.env fica só no servidor (crie-o lá na primeira vez).
set -eu

TARGET=${1:?uso: deploy/scripts/deploy.sh usuario@servidor}
APP_DIR=${APP_DIR:-/opt/showcase}

[ -f deploy/compose.yml ] || { echo "Rode na raiz do repositório." >&2; exit 1; }

rsync -az --delete \
  --exclude .git --exclude node_modules --exclude dist --exclude tmp \
  --exclude .nx --exclude .angular --exclude .claude --exclude .env \
  --exclude 'deploy/.env' --exclude 'apps/*/dist' --exclude apps/api/build \
  --exclude apps/api/src/generated \
  ./ "$TARGET:$APP_DIR/"

ssh "$TARGET" "set -e
  cd $APP_DIR/deploy
  if [ ! -f .env ]; then
    echo 'Falta $APP_DIR/deploy/.env (copie de .env.example e preencha).' >&2
    exit 1
  fi
  docker compose up -d --build --remove-orphans
  docker image prune -f >/dev/null
  docker compose ps"
