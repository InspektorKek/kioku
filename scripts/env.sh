# Sourced by the other scripts: project root, Node version, tool locations.
cd "$(dirname "${BASH_SOURCE[0]}")/.."
WANTED="$(cat .node-version)"
if [ "$(node -p 'process.versions.node.split(".")[0]')" != "$WANTED" ] && [ -x "/opt/homebrew/opt/node@$WANTED/bin/node" ]; then
  export PATH="/opt/homebrew/opt/node@$WANTED/bin:$PATH"
fi
export LANG=en_US.UTF-8 # Ruby tools behind prebuild fail on this path without a UTF-8 locale.
APP_ID=app.sveti.kioku
APP_PATH=.tools/derived/Build/Products/Debug-iphonesimulator/Kioku.app
MAESTRO=.tools/maestro-cli/maestro/bin/maestro
METRO_PORT=8097 # Not 8081: other projects may already run Metro there.
mkdir -p .tools
