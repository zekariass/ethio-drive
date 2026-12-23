#!/usr/bin/env bash
# Server half of the GitHub "Deploy" workflow (.github/workflows/deploy.yml). Not meant to be run by hand.
#
# It is the forced command of the GitHub deploy key, so that key can do nothing else on the server:
#   ~/.ssh/authorized_keys:
#   restrict,command="/opt/zeydrive/app/deploy/scripts/ci-deploy.sh" ssh-ed25519 AAAA... github-deploy
# Input: the SSH command line "<backend|web|both> <commit id> <github user>"; on stdin a GitHub token that
# can read the images (valid only while the workflow job runs). The token is used for this run and not kept.
#
# For each service: pull ghcr.io/<owner>/zeydrive-<service>:<commit>, point BACKEND_IMAGE / WEB_IMAGE in
# deploy/.env at it, restart only that service, wait until it answers. If it does not, put the previous image back.
# Backend first; if the backend fails, the website is not touched.
set -euo pipefail

REGISTRY="${ZEYDRIVE_REGISTRY:-ghcr.io/zekariass}"
DEPLOY_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$DEPLOY_DIR"

read -r TARGET TAG ACTOR EXTRA <<< "${SSH_ORIGINAL_COMMAND:-}" || true
case "${TARGET:-}" in
  backend|web|both) ;;
  *) echo "usage: <backend|web|both> <commit id> <github user>" >&2; exit 2 ;;
esac
if ! [[ "${TAG:-}" =~ ^[0-9a-f]{40}$ ]]; then echo "the version must be a full commit id" >&2; exit 2; fi
if ! [[ "${ACTOR:-}" =~ ^[A-Za-z0-9-]{1,39}$ ]] || [ -n "${EXTRA:-}" ]; then echo "bad arguments" >&2; exit 2; fi

IFS= read -r TOKEN || true
if [ -z "${TOKEN:-}" ]; then echo "no registry token on stdin" >&2; exit 2; fi

# A private Docker config for this run only: the login is gone when the script ends.
DOCKER_CONFIG="$(mktemp -d)"
export DOCKER_CONFIG
trap 'docker logout ghcr.io >/dev/null 2>&1 || true; rm -rf "$DOCKER_CONFIG"' EXIT
printf '%s' "$TOKEN" | docker login ghcr.io -u "$ACTOR" --password-stdin >/dev/null
unset TOKEN

current_image() { # VAR -> value in .env, empty if not set
  grep -E "^$1=" .env | tail -n 1 | cut -d= -f2- || true
}

set_image() { # VAR VALUE (empty VALUE removes the line: compose then uses the image built on the server)
  local var=$1 val=$2 tmp
  tmp="$(mktemp "$DEPLOY_DIR/.env.XXXXXX")"
  grep -vE "^$var=" .env > "$tmp" || true
  if [ -n "$val" ]; then printf '%s=%s\n' "$var" "$val" >> "$tmp"; fi
  chmod --reference=.env "$tmp"
  mv "$tmp" .env
}

wait_backend() {
  local id status i
  id="$(docker compose ps -q backend)"
  for i in $(seq 1 48); do # up to 4 minutes (start_period is 90 s)
    status="$(docker inspect -f '{{.State.Health.Status}}' "$id" 2>/dev/null || echo missing)"
    if [ "$status" = healthy ]; then echo "backend healthy after about $((i * 5)) s"; return 0; fi
    if [ "$status" = unhealthy ] || [ "$status" = missing ]; then break; fi
    sleep 5
  done
  echo "backend not healthy (last status: ${status:-unknown})"
  docker compose logs --tail 40 backend || true
  return 1
}

wait_web() {
  local i
  for i in $(seq 1 24); do # up to 2 minutes
    if docker compose exec -T caddy wget -q -O /dev/null http://web:3000/am 2>/dev/null; then
      echo "website answers after about $((i * 5)) s"; return 0
    fi
    sleep 5
  done
  echo "website does not answer"
  docker compose logs --tail 40 web || true
  return 1
}

deploy_one() { # service VAR image-name
  local svc=$1 var=$2 name=$3 image previous
  image="$REGISTRY/$name:$TAG"
  previous="$(current_image "$var")"
  echo "== $svc: $image (now running: ${previous:-the image built on the server})"
  # set -e does not apply inside a function called with ||, so each step that matters checks its own result.
  if ! docker pull -q "$image"; then
    echo "== $svc: could not pull $image; nothing changed"
    return 1
  fi
  cp -p .env .env.before-ci-deploy
  set_image "$var" "$image"
  docker compose up -d --no-deps "$svc"
  if "wait_$svc"; then
    echo "== $svc: live"
    return 0
  fi
  echo "== $svc: going back to ${previous:-the image built on the server}"
  set_image "$var" "$previous"
  docker compose up -d --no-deps "$svc"
  "wait_$svc" || echo "== $svc: the previous image does not answer either; check the server by hand"
  return 1
}

prune_old() { # image-name: keep the 3 newest commit images, so a rollback stays possible
  docker images "$REGISTRY/$1" --format '{{.CreatedAt}}\t{{.Repository}}:{{.Tag}}' | sort -r | tail -n +4 | cut -f2 |
    while read -r old; do
      if [ "$old" != "$(current_image BACKEND_IMAGE)" ] && [ "$old" != "$(current_image WEB_IMAGE)" ]; then
        docker image rm "$old" >/dev/null 2>&1 || true
      fi
    done
}

status=0
if [ "$TARGET" = backend ] || [ "$TARGET" = both ]; then
  deploy_one backend BACKEND_IMAGE zeydrive-backend || status=1
fi
if [ "$status" = 0 ] && { [ "$TARGET" = web ] || [ "$TARGET" = both ]; }; then
  deploy_one web WEB_IMAGE zeydrive-web || status=1
fi
prune_old zeydrive-backend
prune_old zeydrive-web
docker image prune -f >/dev/null 2>&1 || true

if [ "$status" = 0 ]; then echo "DEPLOY OK ($TARGET $TAG)"; else echo "DEPLOY FAILED ($TARGET $TAG)"; fi
exit "$status"
