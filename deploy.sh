#!/bin/bash
set -e
cd /workspace/fasel-workers
export CLOUDFLARE_API_TOKEN="$(cat /tmp/cf-token)"
export CLOUDFLARE_ACCOUNT_ID=804b7db1217017dd156b4784bef92993
export CI=1
export WRANGLER_SEND_METRICS=false
npx wrangler deploy 2>&1 | tail -10
