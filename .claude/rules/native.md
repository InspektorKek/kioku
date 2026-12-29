---
paths:
  - "app.json"
  - "package.json"
  - "patches/**"
  - "scripts/**"
---
# Native changes

- `ios/` is generated. Never edit it; change `app.json` or a config plugin.
- iOS dependencies are Swift packages (`ios.useCocoaPods: false`). Before adding a library, check that it ships `Package.swift`.
- Install with `npx expo install <name>` to get the version this SDK expects.
- `patches/react-native-webview*` only adds a missing `Package.swift`. Delete it once upstream ships one.
- Batch native changes, then build once.
- The widget (`targets/due-widget`): look at every mood with `scripts/widget-preview.sh` in seconds, build once at the end. A new Swift file needs `rm -rf ios` before the build, or the project does not list it.

## Build traps already met
- `-sdk iphonesimulator` breaks Swift macros ("Unable to resolve module dependency: SwiftSyntax"). Use `-destination` only.
- Ruby tools behind prebuild need `LANG=en_US.UTF-8`; `scripts/env.sh` sets it.
- `npm` keeps old optional peers in the lockfile (`ERESOLVE` after an SDK upgrade): delete `node_modules` and `package-lock.json`, then install.
