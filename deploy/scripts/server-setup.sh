#!/usr/bin/env bash
# One-time setup for a fresh Ubuntu 22.04+ VPS (tested path: Ubuntu 26.04). Run as root or with sudo:  sudo bash server-setup.sh
# Installs Docker, adds a 2 GB swap file, turns on the firewall (SSH, HTTP, HTTPS only) and fail2ban.
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then echo "Run as root (sudo bash server-setup.sh)"; exit 1; fi

apt-get update
apt-get install -y ca-certificates curl ufw fail2ban unattended-upgrades

# Docker (official convenience script)
if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | sh
fi

# 2 GB swap as a safety net against out-of-memory kills
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
  echo 'vm.swappiness=10' > /etc/sysctl.d/99-swap.conf
  sysctl -p /etc/sysctl.d/99-swap.conf
fi

# Firewall: only SSH + web. Postgres is never exposed (it has no published port).
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

systemctl enable --now fail2ban
dpkg-reconfigure -f noninteractive unattended-upgrades || true

mkdir -p /opt/zeydrive
# When run with sudo from a normal account (e.g. ubuntu), let that account use Docker and own the folder.
if [ -n "${SUDO_USER:-}" ] && [ "$SUDO_USER" != "root" ]; then
  usermod -aG docker "$SUDO_USER"
  chown "$SUDO_USER":"$SUDO_USER" /opt/zeydrive
  echo "Log out and back in once so $SUDO_USER can run docker without sudo."
fi
echo "Done. Next: put the repo in /opt/zeydrive/app, then follow deploy/README.md"
