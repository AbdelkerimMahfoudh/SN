#!/usr/bin/env bash
# Monthly cost per model from SN's usage log:  usage.sh [YYYY-MM]
set -euo pipefail
docker exec sn-api-1 node dist/tools/usage-report.js "$@"
