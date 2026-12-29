#!/bin/bash
# Runs Maestro flows against the existing build: npm run e2e -- [flow ...]
# KIOKU_LOOK=dark|large changes the appearance. Results: .tools/e2e/<look>[-release], the log next to it.
# KIOKU_RELEASE=1 tests the build of `release:ios -- --simulator` without Metro, on a simulator of its own.
# KIOKU_DECK=<path to .apkg> replaces the small test deck; use it with the flow real-deck.
# Simulator: $KIOKU_SIMULATOR, or the UDID in .tools/simulator, or a new one named "Kioku".
set -euo pipefail
source "$(dirname "$0")/env.sh"
export MAESTRO_CLI_NO_ANALYTICS=1

simulator_file=.tools/simulator simulator_name=Kioku
if [ -n "${KIOKU_RELEASE:-}" ]; then
  APP_PATH=.tools/derived-release/Build/Products/Release-iphonesimulator/Kioku.app
  simulator_file=.tools/simulator-release simulator_name="Kioku Release"
fi
[ -d "$APP_PATH" ] || { echo "No build yet. Run: npm run build:ios"; exit 1; }
[ -x "$MAESTRO" ] || { echo "Maestro is missing. Run: scripts/setup-maestro.sh"; exit 1; }

device="${KIOKU_SIMULATOR:-$(cat "$simulator_file" 2>/dev/null || true)}"
if [ -z "$device" ] || ! xcrun simctl list devices | grep -q "$device"; then
  device="$(xcrun simctl create "$simulator_name" "iPhone 17")"
  echo "$device" > "$simulator_file"
fi
xcrun simctl bootstatus "$device" -b > /dev/null

built_id="$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$APP_PATH/Info.plist")"
[ "$built_id" = "$APP_ID" ] || { echo "$APP_PATH is an old build ($built_id). Build it again."; exit 1; }

# Install only a new build.
if [ -n "${KIOKU_RELEASE:-}" ]; then
  xcrun simctl install "$device" "$APP_PATH"
elif [ "$(cat ".tools/installed-$device" 2>/dev/null)" != "$(cat .tools/ios-fingerprint)" ]; then
  xcrun simctl install "$device" "$APP_PATH"
  cp .tools/ios-fingerprint ".tools/installed-$device"
fi

metro_link="kioku://expo-development-client/?url=http%3A%2F%2Flocalhost%3A$METRO_PORT"
[ -z "${KIOKU_RELEASE:-}" ] || metro_link=""
if [ -n "$metro_link" ] && ! curl -s "localhost:$METRO_PORT/status" | grep -q running; then
  echo "Starting Metro on port $METRO_PORT, log: .tools/metro.log"
  nohup npx expo start --dev-client --port "$METRO_PORT" > .tools/metro.log 2>&1 < /dev/null &
  for _ in $(seq 60); do
    curl -s "localhost:$METRO_PORT/status" | grep -q running && break
    sleep 1
  done
fi

look="${KIOKU_LOOK:-light}"
xcrun simctl ui "$device" appearance "$([ "$look" = dark ] && echo dark || echo light)"
xcrun simctl ui "$device" content_size "$([ "$look" = large ] && echo accessibility-extra-large || echo large)"

encode() { node -p 'encodeURIComponent(process.argv[1])' "$1"; }
fixture="$(node -p 'require("url").pathToFileURL(process.env.KIOKU_DECK || "tests/fixtures/modern.apkg").href')"
flows=()
for name in "$@"; do flows+=(".maestro/$name.yaml"); done
[ ${#flows[@]} -gt 0 ] || flows=(.maestro)
output=".tools/e2e/$look${KIOKU_RELEASE:+-release}"
mkdir -p .tools/e2e
rm -rf "$output" # Screenshots and hierarchies of the last run only.

if "$MAESTRO" --udid "$device" test --test-output-dir "$output" \
  -e METRO_LINK="$metro_link" \
  -e DECK_LINK="kioku://import?uri=$(encode "$fixture")" \
  -e OCCLUSION_LINK="kioku://import?uri=$(encode "$(node -p 'require("url").pathToFileURL("tests/fixtures/occlusion.apkg").href')")" \
  "${flows[@]}" > "$output.log" 2>&1; then
  grep -E "Passed|Failed" "$output.log" || true
  echo "ok      e2e"
else
  grep -E "FAILED|not found|is false" "$output.log" | head -8
  echo "Screenshots and element IDs: $output"
  exit 1
fi
