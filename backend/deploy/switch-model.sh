#!/usr/bin/env bash
# Switches SN between models without a rebuild: edits SN_PROVIDER in /srv/sn/env/api.env, recreates only SN's api.
#   switch-model.sh openai | claude | mock      (no argument: shows the current one)
# The monthly budget cap is shared by every provider (one counter in SN's data volume).
set -euo pipefail
ENV=/srv/sn/env/api.env
current=$(sed -n 's/^SN_PROVIDER=//p' "$ENV")
target=${1:-}
[ -n "$target" ] || { echo "Current model provider: $current"; exit 0; }
case "$target" in openai) key=openai_api_key ;; claude) key=anthropic_api_key ;; mock) key= ;; *) echo "usage: switch-model.sh openai|claude|mock" >&2; exit 2 ;; esac
[ -z "$key" ] || sudo test -s "/srv/sn/secrets/$key" || { echo "No key yet: run set-secret.sh $target first." >&2; exit 1; }
image=$(docker ps --filter label=com.docker.compose.project=sn --filter label=com.docker.compose.service=api --format '{{.Image}}' | head -1)
[ -n "$image" ] || { echo "SN's api is not running: deploy first." >&2; exit 1; }
release=${image#sn-api:}
sed -i "s/^SN_PROVIDER=.*/SN_PROVIDER=$target/" "$ENV"
export SN_IMAGE=$image SN_ENV_FILE=$ENV SN_HOST_PORT=${SN_HOST_PORT:-8090}
docker compose -p sn -f "/srv/sn/releases/$release/deploy/docker-compose.yml" up -d --no-build --force-recreate --no-deps api
for _ in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:$SN_HOST_PORT/health 2>/dev/null | grep -q "\"provider\":\"$target"; then
    echo "$(date -u +%FT%TZ) switch $current -> $target" >> /srv/sn/logs/deployments.log
    curl -fsS http://127.0.0.1:$SN_HOST_PORT/health; echo; exit 0
  fi
  sleep 2
done
echo "SN did not come back on $target; switching back to $current." >&2
sed -i "s/^SN_PROVIDER=.*/SN_PROVIDER=$current/" "$ENV"
docker compose -p sn -f "/srv/sn/releases/$release/deploy/docker-compose.yml" up -d --no-build --force-recreate --no-deps api
exit 1
