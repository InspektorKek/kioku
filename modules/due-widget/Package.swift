// swift-tools-version: 6.2
import PackageDescription

// Built through a symlink in ios/build/generated/autolinking/expo/direct, so the path below resolves there.
let package = Package(
  name: "due-widget",
  platforms: [.iOS("16.4")],
  products: [.library(name: "DueWidgetBridge", targets: ["DueWidgetBridge"])],
  dependencies: [.package(path: "../ExpoModulesCoreHeaders")],
  targets: [
    .target(
      name: "DueWidgetBridge",
      dependencies: [.product(name: "ExpoModulesCoreHeaders", package: "ExpoModulesCoreHeaders")],
      path: "ios",
      exclude: ["DueWidgetBridge.podspec"]
    )
  ],
  swiftLanguageModes: [.v5]
)
