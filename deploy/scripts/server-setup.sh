#!/bin/sh
# Prepara uma VPS Ubuntu 24.04 recém-criada (rodar uma vez, como root):
# Docker, firewall, swap, atualizações de segurança e o backup diário.
#   ssh root@<ip> 'sh -s' < deploy/scripts/server-setup.sh
set -eu

APP_DIR=/opt/showcase

apt-get update
apt-get install -y ca-certificates curl ufw unattended-upgrades rsync

# Docker (repositório oficial).
if ! command -v docker >/dev/null; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
    >/etc/apt/sources.list.d/docker.list
  apt-get update
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi

# Swap: o build do Angular passa de 2 GB de memória.
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 4G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >>/etc/fstab
fi

# Firewall: só SSH e web. (O Docker publica 80/443 por conta própria.)
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

dpkg-reconfigure -f noninteractive unattended-upgrades

mkdir -p "$APP_DIR"

# Backup diário às 06:15 UTC (03:15 em Brasília).
cat >/etc/cron.d/showcase-backup <<EOF
15 6 * * * root sh $APP_DIR/deploy/scripts/backup-db.sh >>/var/log/showcase-backup.log 2>&1
EOF

echo "Servidor pronto. Próximo passo: deploy/scripts/deploy.sh root@<ip>"
