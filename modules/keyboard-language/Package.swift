// swift-tools-version: 6.2
import PackageDescription

// Built through a symlink in ios/build/generated/autolinking/expo/direct, so the path below resolves there.
let package = Package(
  name: "keyboard-language",
  platforms: [.iOS("16.4")],
  products: [.library(name: "KeyboardLanguage", targets: ["KeyboardLanguage"])],
  dependencies: [.package(path: "../ExpoModulesCoreHeaders")],
  targets: [
    .target(
      name: "KeyboardLanguage",
      dependencies: [.product(name: "ExpoModulesCoreHeaders", package: "ExpoModulesCoreHeaders")],
      path: "ios",
      exclude: ["KeyboardLanguage.podspec"]
    )
  ],
  swiftLanguageModes: [.v5]
)
