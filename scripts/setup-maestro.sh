#!/bin/bash
# Installs a pinned Maestro inside the project, once per computer (about 350 MB).
set -euo pipefail
source "$(dirname "$0")/env.sh"
VERSION=2.14.0
mkdir -p .tools/maestro-cli
curl -fL -o .tools/maestro.zip "https://github.com/mobile-dev-inc/Maestro/releases/download/cli-$VERSION/maestro.zip"
unzip -q -o .tools/maestro.zip -d .tools/maestro-cli
rm .tools/maestro.zip
"$MAESTRO" --version
