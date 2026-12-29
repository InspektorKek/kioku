#!/bin/bash
# Release archive for TestFlight. Without arguments: archive and check only. --upload also signs and uploads.
# --simulator builds the same Release app for the simulator, to try it before an upload.
# Upload needs ASC_KEY_ID and ASC_ISSUER_ID in the environment (or in .env.release.local, which git ignores).
# The key itself stays in ~/.appstoreconnect/private_keys.
set -euo pipefail
source "$(dirname "$0")/env.sh"
[ -f .env.release.local ] && source .env.release.local

ARCHIVE=.tools/release/Kioku.xcarchive
BUILD_NUMBER="$(date +%Y%m%d%H%M)"
if [ "${1:-}" = "--upload" ]; then
  : "${ASC_KEY_ID:?is not set}" "${ASC_ISSUER_ID:?is not set}"
  KEY="$HOME/.appstoreconnect/private_keys/AuthKey_$ASC_KEY_ID.p8"
  [ -f "$KEY" ] || { echo "No key file $KEY"; exit 1; }
fi

npm run --silent verify

# The developer launcher does not run in Release, but Swift packages would still embed it.
# Autolinking reads the exclusions only from package.json, also during the build, so they are added until exit.
cp package.json .tools/package.json.backup
trap 'cp .tools/package.json.backup package.json' EXIT
node -e '
const fs = require("fs"), config = JSON.parse(fs.readFileSync("package.json", "utf8"));
config.expo.autolinking.exclude.push("expo-dev-client", "expo-dev-launcher", "expo-dev-menu", "expo-dev-menu-interface");
fs.writeFileSync("package.json", JSON.stringify(config, null, 2) + "\n");'
npx expo prebuild -p ios > .tools/prebuild.log 2>&1 || { tail -30 .tools/prebuild.log; exit 1; }
# App Store Connect wants the same numbers in the app and in its extensions.
VERSION="$(node -p 'require("./app.json").expo.version')"
for plist in ios/Kioku/Info.plist ios/expo-sharing-extension/Info.plist ios/DueWidget/DueWidget-Info.plist; do
  plutil -replace CFBundleVersion -string "$BUILD_NUMBER" "$plist"
  plutil -replace CFBundleShortVersionString -string "$VERSION" "$plist"
done

if [ "${1:-}" = "--simulator" ]; then
  xcodebuild -project ios/Kioku.xcodeproj -scheme Kioku -configuration Release \
    -destination 'generic/platform=iOS Simulator' -derivedDataPath .tools/derived-release \
    ARCHS=arm64 COMPILER_INDEX_STORE_ENABLE=NO build > .tools/release-simulator.log 2>&1 ||
    { grep -E "error:|Undefined symbol" .tools/release-simulator.log | sort -u | cut -c1-400 | head -20; exit 1; }
  echo "Built .tools/derived-release/Build/Products/Release-iphonesimulator/Kioku.app"
  exit 0
fi

rm -rf .tools/release
echo "Archiving build $BUILD_NUMBER, full log: .tools/release.log"
# Signed at export: a signed archive would ask for a development profile and a registered device.
if ! xcodebuild -project ios/Kioku.xcodeproj -scheme Kioku -configuration Release \
  -destination 'generic/platform=iOS' -derivedDataPath .tools/derived-release -archivePath "$ARCHIVE" \
  COMPILER_INDEX_STORE_ENABLE=NO CODE_SIGNING_ALLOWED=NO archive > .tools/release.log 2>&1; then
  grep -E "error:|Undefined symbol|Could not resolve" .tools/release.log | sort -u | cut -c1-400 | head -20
  exit 1
fi

APP="$ARCHIVE/Products/Applications/Kioku.app"
[ -s "$APP/main.jsbundle" ] || { echo "The archive has no JavaScript bundle"; exit 1; }
[ -f "$APP/PrivacyInfo.xcprivacy" ] || { echo "The archive has no privacy manifest"; exit 1; }
if plutil -p "$APP/Info.plist" | grep -qE "NSLocalNetworkUsageDescription|NSBonjourServices"; then
  echo "The archive still has the developer launcher's local network keys"; exit 1
fi
if ls "$APP/Frameworks" | grep -qiE "DevLauncher|DevMenu"; then
  echo "The archive contains the developer launcher"; exit 1
fi
# The export takes the rights (app group, iCloud) from the signature inside the archive, and there is none yet.
# "-" signs without an identity; the extensions come first, because the app's signature covers them.
for target in PlugIns/DueWidget.appex:ios/DueWidget/DueWidget.entitlements \
  PlugIns/expo-sharing-extension.appex:ios/expo-sharing-extension/expo-sharing-extension.entitlements \
  .:ios/Kioku/Kioku.entitlements; do
  rights=.tools/release/rights.plist
  cp "${target#*:}" "$rights"
  # Only local notifications are used; push would need a capability of its own.
  plutil -remove aps-environment "$rights" 2> /dev/null || true
  codesign --force --sign - --entitlements "$rights" --generate-entitlement-der "$APP/${target%%:*}"
done
codesign -d --entitlements - "$APP" 2>&1 | grep -q iCloud || { echo "The archive lost its iCloud rights"; exit 1; }
echo "Archive is ready: $ARCHIVE"
[ "${1:-}" = "--upload" ] || exit 0

if ! xcodebuild -exportArchive -archivePath "$ARCHIVE" -exportPath .tools/release/export \
  -exportOptionsPlist scripts/ExportOptions.plist -allowProvisioningUpdates \
  -authenticationKeyPath "$KEY" -authenticationKeyID "$ASC_KEY_ID" -authenticationKeyIssuerID "$ASC_ISSUER_ID" \
  > .tools/upload.log 2>&1; then
  grep -E "error|Error" .tools/upload.log | sort -u | cut -c1-500 | head -10
  exit 1
fi
echo "Uploaded build $BUILD_NUMBER. App Store Connect processes it for some minutes."
