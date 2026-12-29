#!/bin/bash
# Generates ios/ with Swift packages and builds the simulator app.
# Skips itself when native inputs did not change since the last good build. --force builds anyway.
set -euo pipefail
source "$(dirname "$0")/env.sh"

STAMP=.tools/ios-fingerprint
fingerprint="$(npx fingerprint fingerprint:generate --platform ios | node -p 'JSON.parse(require("fs").readFileSync(0)).hash')"
if [ "${1:-}" != "--force" ] && [ -d "$APP_PATH" ] && [ "$(cat "$STAMP" 2>/dev/null)" = "$fingerprint" ]; then
  echo "Native inputs did not change, the build is up to date. JS changes come from Metro."
  exit 0
fi

if ! npx expo prebuild -p ios > .tools/prebuild.log 2>&1; then
  tail -30 .tools/prebuild.log
  exit 1
fi
# No -sdk flag: it would force the simulator SDK on Swift macros, which must be built for macOS.
echo "Building, full log: .tools/build.log"
if ! xcodebuild -project ios/Kioku.xcodeproj -scheme Kioku -configuration Debug \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath .tools/derived \
  ARCHS=arm64 COMPILER_INDEX_STORE_ENABLE=NO build > .tools/build.log 2>&1; then
  grep -E "error:|Undefined symbol|Could not resolve" .tools/build.log | sort -u | cut -c1-400 | head -20
  exit 1
fi
echo "$fingerprint" > "$STAMP"
echo "Built $APP_PATH"
