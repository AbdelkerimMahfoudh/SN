#!/usr/bin/env bash
# Asks for one SN secret through a hidden prompt and stores it for its container only. Prints nothing secret.
#   set-secret.sh openai   → /srv/sn/secrets/openai_api_key (read by the SN api, uid 1000)
#   set-secret.sh claude   → /srv/sn/secrets/anthropic_api_key (read by the SN api, uid 1000)
#   set-secret.sh tunnel   → /srv/sn/secrets/tunnel_token   (read by cloudflared, uid 65532)
set -euo pipefail
case "${1:-}" in
  openai) file=openai_api_key; owner=1000;  check='^sk-[A-Za-z0-9_-]{20,}$' ;;
  claude) file=anthropic_api_key; owner=1000; check='^sk-ant-[A-Za-z0-9_-]{20,}$' ;;
  tunnel) file=tunnel_token;   owner=65532; check='^[A-Za-z0-9+/=_-]{40,}$' ;;
  *) echo "usage: set-secret.sh openai|claude|tunnel" >&2; exit 2 ;;
esac
dir=/srv/sn/secrets
sudo install -d -m 711 -o root -g root "$dir"
read -rsp "Paste the $1 secret (hidden), then Enter: " value; echo
value=$(printf '%s' "$value" | tr -d '[:space:]')
[[ "$value" =~ $check ]] || { echo "That doesn't look like a $1 secret; nothing was saved." >&2; exit 1; }
tmp=$(mktemp)
printf '%s' "$value" > "$tmp"; unset value
sudo install -m 400 -o "$owner" -g "$owner" "$tmp" "$dir/$file"
shred -u "$tmp" 2>/dev/null || rm -f "$tmp"
echo "Saved $dir/$file ($(sudo stat -c '%s bytes, mode %a, owner %u' "$dir/$file"))."
