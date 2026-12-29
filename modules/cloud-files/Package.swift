// swift-tools-version: 6.2
import PackageDescription

// Built through a symlink in ios/build/generated/autolinking/expo/direct, so the path below resolves there.
let package = Package(
  name: "cloud-files",
  platforms: [.iOS("16.4")],
  products: [.library(name: "CloudFiles", targets: ["CloudFiles"])],
  dependencies: [.package(path: "../ExpoModulesCoreHeaders")],
  targets: [
    .target(
      name: "CloudFiles",
      dependencies: [.product(name: "ExpoModulesCoreHeaders", package: "ExpoModulesCoreHeaders")],
      path: "ios",
      exclude: ["CloudFiles.podspec"]
    )
  ],
  swiftLanguageModes: [.v5]
)
