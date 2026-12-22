#!/usr/bin/env bash
# Deploys SN's backend on the shared host, as its own compose project. Run on the server:
#   /srv/sn/releases/<release>/deploy/deploy.sh <release>
# Refuses before changing anything if SN would collide with another stack (Dukan: erp-production).
set -euo pipefail
die() { echo "Refusing: $*" >&2; exit 2; }

RELEASE=${1:?usage: deploy.sh <release-name>}
BASE=/srv/sn
SRC=$BASE/releases/$RELEASE
export SN_ENV_FILE=$BASE/env/api.env
export SN_HOST_PORT=${SN_HOST_PORT:-8090}
export SN_IMAGE=sn-api:$RELEASE
LOG=$BASE/logs/deployments.log
PROJECT=sn

[ -d "$SRC" ] || die "$SRC does not exist."
[ -f "$SN_ENV_FILE" ] || die "missing $SN_ENV_FILE (copy deploy/api.env.example, chmod 600)."
[ "$(stat -c %a "$SN_ENV_FILE")" = 600 ] || die "$SN_ENV_FILE must be chmod 600."
grep -qE '^SN_APP_KEYS=.{24,}' "$SN_ENV_FILE" || die "SN_APP_KEYS must hold a key of 24+ characters."
PROVIDER=$(sed -n 's/^SN_PROVIDER=//p' "$SN_ENV_FILE" | tr -d '[:space:]')
case "$PROVIDER" in
  openai) KEYFILE=openai_api_key ;;
  claude) KEYFILE=anthropic_api_key ;;
  mock) KEYFILE= ;;
  *) die "SN_PROVIDER must be openai, claude or mock (api.env says \"$PROVIDER\")." ;;
esac
[ -z "$KEYFILE" ] || sudo test -s "$BASE/secrets/$KEYFILE" || die "missing $BASE/secrets/$KEYFILE: run deploy/set-secret.sh $PROVIDER."

compose() { docker compose -p "$PROJECT" -f "$SRC/deploy/docker-compose.yml" "$@"; }

# ── Collision checks: SN's names and port must not belong to anything else on this host ──────────────────────────────
for kind in network volume; do
  for name in $(docker $kind ls --format '{{.Name}}' | grep -E "^${PROJECT}_" || true); do
    owner=$(docker $kind inspect -f '{{index .Labels "com.docker.compose.project"}}' "$name")
    [ "$owner" = "$PROJECT" ] || die "$kind $name exists and belongs to \"$owner\"."
  done
done
if ss -ltnH "sport = :$SN_HOST_PORT" | grep -q .; then
  holder=$(docker ps --filter "label=com.docker.compose.project=$PROJECT" --format '{{.Ports}}' | grep -c "127.0.0.1:$SN_HOST_PORT->" || true)
  [ "$holder" -ge 1 ] || die "port $SN_HOST_PORT is already used by something other than SN."
fi

mkdir -p "$BASE/logs"
echo "$(date -u +%FT%TZ) deploy $RELEASE start" >> "$LOG"
PREVIOUS=$(docker ps --filter "label=com.docker.compose.project=$PROJECT" --filter "label=com.docker.compose.service=api" --format '{{.Image}}' | head -1)

# Build first: a failed build leaves the running SN untouched.
compose build api
compose up -d api
# The tunnel starts once its token exists (set-secret.sh tunnel); until then SN answers on loopback only.
if sudo test -s "$BASE/secrets/tunnel_token"; then compose up -d tunnel; else echo "No tunnel token yet: tunnel not started."; fi

# Wait for the container's own health check, then check the endpoint from the host.
for _ in $(seq 1 60); do
  status=$(docker inspect -f '{{.State.Health.Status}}' "$(compose ps -q api)" 2>/dev/null || echo missing)
  [ "$status" = healthy ] && break
  sleep 2
done
if [ "$status" != healthy ] || ! curl -fsS "http://127.0.0.1:$SN_HOST_PORT/health"; then
  echo "SN is not healthy (status: $status)." >&2
  if [ -n "$PREVIOUS" ]; then
    echo "Rolling back to $PREVIOUS." >&2
    SN_IMAGE=$PREVIOUS compose up -d --no-build api
  fi
  echo "$(date -u +%FT%TZ) deploy $RELEASE FAILED (previous: ${PREVIOUS:-none})" >> "$LOG"
  exit 1
fi
echo
echo "$(date -u +%FT%TZ) deploy $RELEASE ok (previous: ${PREVIOUS:-none})" >> "$LOG"
echo "SN $RELEASE is running on 127.0.0.1:$SN_HOST_PORT."
