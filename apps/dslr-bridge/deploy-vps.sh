#!/usr/bin/env bash
set -e

echo "=== Installing Node.js 22 LTS & PM2 ==="
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs git ufw
npm install -g pm2

echo "=== Opening Firewall Ports (SSH 22, FTP 2121, PASV 40000-40050) ==="
ufw allow 22/tcp
ufw allow 2121/tcp
ufw allow 40000:40050/tcp
ufw --force enable

echo "=== Installing Bridge Dependencies ==="
cd /opt/agam/apps/dslr-bridge
npm install --omit=dev

echo "=== Starting Cloud Bridge with PM2 ==="
pm2 start cloud-bridge.js --name agam-cloud-bridge
pm2 save
pm2 startup systemd -u root --hp /root

echo "=== Done! Bridge is running 24/7 on port 2121 ==="
