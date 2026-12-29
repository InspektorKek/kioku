---
name: native-change
description: Add, update or remove a native library, change app.json, or fix a failing iOS build in Kioku. Covers SwiftPM, patches and how to read build errors cheaply.
---
# Native change

1. Check the need: can Expo's SDK or a few dozen lines do it?
2. Check support: `npm view <name> peerDependencies`, and that the package contains `Package.swift`.
3. `npx expo install <name>`. Finish every native change before building.
4. No `Package.swift`: `npx react-native spm scaffold`, then `npx patch-package <name>`.
5. `npm run build:ios` in the background, once. It prints only the errors; the full log is `.tools/build.log`.
6. On failure fix the first error. Do not rebuild without a change that explains the failure.
7. Run one E2E flow to prove that the app starts.
