#!/bin/bash
# Registers the bundle ID and shows the state of the app and its builds in App Store Connect.
set -euo pipefail
source "$(dirname "$0")/env.sh"
source .env.release.local
export ASC_KEY_ID ASC_ISSUER_ID KEYFILE="${ASC_KEY_PATH/#\~/$HOME}"
exec node scripts/asc.mjs
