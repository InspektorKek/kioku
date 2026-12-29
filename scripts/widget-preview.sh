#!/bin/bash
# Draws the Home Screen widget in every mood into .tools/widget.png, without a build of the app.
set -euo pipefail
source "$(dirname "$0")/env.sh"
device="${KIOKU_SIMULATOR:-$(cat .tools/simulator)}"
xcrun -sdk iphonesimulator swiftc -parse-as-library -target arm64-apple-ios17.0-simulator \
  targets/due-widget/Daruma.swift targets/due-widget/DueWidget.swift scripts/widget-preview.swift -o .tools/widget-preview
xcrun simctl spawn "$device" "$PWD/.tools/widget-preview" "$PWD/.tools/widget.png"
echo "Drawn .tools/widget.png"
