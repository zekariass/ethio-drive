#!/usr/bin/env bash
# Copy the code from this PC to the VPS (use this while the repo is not on a git host the server can clone).
# Run from the repo root in Git Bash:   bash deploy/scripts/push-to-server.sh
# Never copies secrets (.env files, the dev licence key), build output or node_modules.
# Does NOT touch deploy/.env or deploy/backend.env on the server.
set -euo pipefail

HOST="${HOST:-ubuntu@46.105.28.150}"
KEY="${KEY:-$HOME/.ssh/zeydrive-vps}"
SSH=(ssh -i "$KEY" -o IdentitiesOnly=yes)
ARCHIVE="$(mktemp -d)/zeydrive-src.tgz"

# Excludes are anchored (./zey-drive-be/storage) because the Java package
# zey-drive-be/src/main/java/.../common/storage must be copied.
tar --force-local -czf "$ARCHIVE" \
  --exclude='node_modules' --exclude='.next' --exclude='.idea' --exclude='.windsurf' \
  --exclude='zey-drive-be/target' --exclude='zey-drive-be/storage' --exclude='zey-drive-be/effective-pom' \
  --exclude='zey-drive-be/.agents' --exclude='zey-drive-be/docs' --exclude='zey-drive-fe/docs' \
  --exclude='zey-drive-be/.env' --exclude='zey-drive-be/.dev-license-key' \
  --exclude='zey-drive-fe/.env' --exclude='zey-drive-fe/.env.*' \
  --exclude='ngrok*.yml' --exclude='*.log' --exclude='*.tsbuildinfo' \
  --exclude='deploy/backups' --exclude='deploy/content' --exclude='deploy/.env' --exclude='deploy/backend.env' \
  deploy zey-drive-be zey-drive-fe

echo "archive: $(du -h "$ARCHIVE" | cut -f1)"
if tar --force-local -tzf "$ARCHIVE" | grep -E '(^|/)\.env$|license-key$|backend\.env$'; then
  echo "A secret file is in the archive - aborting"; exit 1
fi

scp -i "$KEY" -o IdentitiesOnly=yes "$ARCHIVE" "$HOST:/tmp/zeydrive-src.tgz"
"${SSH[@]}" "$HOST" 'set -e; cd /opt/zeydrive/app && tar xzf /tmp/zeydrive-src.tgz && rm /tmp/zeydrive-src.tgz \
  && sed -i "s/\r$//" deploy/scripts/*.sh zey-drive-be/mvnw && chmod +x deploy/scripts/*.sh zey-drive-be/mvnw \
  && echo "copied. Next: cd /opt/zeydrive/app/deploy && docker compose up -d --build"'
