#!/usr/bin/env bash
# Sends the same exercise to every configured model and saves the answers side by side.
#   compare.sh "<consigne>" <file> [file…]     (files on this server)
# Runs in a one-off container from SN's current image, with SN's keys, budget and usage log; the running SN is untouched.
set -euo pipefail
[ $# -ge 2 ] || { echo 'usage: compare.sh "<consigne>" <file> [file…]' >&2; exit 2; }
prompt=$1; shift
image=$(docker ps --filter label=com.docker.compose.project=sn --filter label=com.docker.compose.service=api --format '{{.Image}}' | head -1)
[ -n "$image" ] || { echo "SN's api is not running." >&2; exit 1; }
mounts=(); args=(); i=0
for f in "$@"; do
  [ -f "$f" ] || { echo "No such file: $f" >&2; exit 1; }
  mounts+=(-v "$(readlink -f "$f"):/in/$i-$(basename "$f"):ro"); args+=("/in/$i-$(basename "$f")"); i=$((i+1))
done
out=/srv/sn/logs/compare-$(date -u +%Y%m%d-%H%M%S).md
docker run --rm --network sn_sn --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges:true \
  --memory 384m --cpus 0.5 --env-file /srv/sn/env/api.env \
  -e OPENAI_API_KEY_FILE=/run/secrets/openai_api_key -e ANTHROPIC_API_KEY_FILE=/run/secrets/anthropic_api_key \
  -v /srv/sn/secrets:/run/secrets:ro -v sn_data:/data "${mounts[@]}" \
  "$image" node dist/tools/compare.js "$prompt" "${args[@]}" | tee "$out"
echo "Saved: $out"
