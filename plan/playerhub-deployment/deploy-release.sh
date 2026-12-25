#!/usr/bin/env bash
set -euo pipefail
service=${1:?Service required}
revision=${2:?Commit required}
archive=${3:?Archive required}
[[ "$revision" =~ ^[a-f0-9]{40}$ ]] || exit 2
case "$service" in api|openclaw|aichat) ;; *) exit 2;; esac
base=/srv/playerhub
exec 9>"$base/.deployment.lock"
flock -x 9
mkdir -p "$base/releases/$service"
release=$(mktemp -d "$base/releases/$service/$revision.XXXXXX")
tar -xzf "$archive" -C "$release"
if [[ "$service" == aichat ]]; then
  test -s "$release/index.html"
  test -s "$release/version.json"
  previous=$(readlink "$base/aichat")
  ln -s "$release" "$base/aichat-next"
  mv -Tf "$base/aichat-next" "$base/aichat"
  if ! curl -fsS --resolve aichat.playerhub.io.vn:443:127.0.0.1 https://aichat.playerhub.io.vn/version.json | grep -q "$revision"; then
    ln -s "$previous" "$base/aichat-rollback"
    mv -Tf "$base/aichat-rollback" "$base/aichat"
    exit 1
  fi
else
  python3 - "$base/secrets/$service.env" "$service" <<'PY'
import sys
from pathlib import Path

values = {}
for line in Path(sys.argv[1]).read_text().splitlines():
    if line.strip() and not line.lstrip().startswith('#') and '=' in line:
        key, value = line.split('=', 1)
        values[key] = value.strip().strip('"').strip("'")
required = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD', 'PORT', 'JWT_SECRET']
if sys.argv[2] == 'api':
    required += ['SESSION_SECRET', 'OPENCLAW_API_URL', 'OPENCLAW_API_SECRET']
else:
    required += ['API_SECRET', 'DAN_AI_API_URL', 'DAN_AI_API_SECRET']
missing = [key for key in required if not values.get(key)]
if missing:
    sys.exit('Missing required runtime env keys: ' + ', '.join(missing))
print('Required runtime environment validated.')
PY
  image="playerhub-$service:$revision"
  active="playerhub-$service:active"
  # Reclaim stopped containers & dangling images without wiping active layer cache (keeps Playwright cached)
  docker container prune -f >/dev/null 2>&1 || true
  docker image prune -f >/dev/null 2>&1 || true
  docker build --cache-from "$active" -t "$image" "$release"
  cd "$base"
  previous=$(docker image inspect "$active" --format '{{.Id}}')
  docker tag "$image" "$active"
  targets=("$service")
  if [[ "$service" == api ]]; then
    targets+=(bot)
  fi
  if ! docker compose up -d --no-build --wait --wait-timeout 180 "${targets[@]}"; then
    docker tag "$previous" "$active"
    docker compose up -d --no-build --wait --wait-timeout 180 "${targets[@]}"
    exit 1
  fi
  ln -sfn "$release" "$base/releases/current-$service"
  # Post-deploy cleanup: remove old unused images, archive, and keep last 2 releases (preserve active cache layers)
  rm -f "$archive" || true
  ls -1dt "$base/releases/$service"/* 2>/dev/null | tail -n +3 | xargs -r rm -rf || true
  docker image prune -f >/dev/null 2>&1 || true
  docker builder prune --filter "until=24h" -f >/dev/null 2>&1 || true
fi
printf 'Deployed %s at %s\n' "$service" "$revision"
