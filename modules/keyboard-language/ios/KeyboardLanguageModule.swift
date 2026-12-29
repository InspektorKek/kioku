import ExpoModulesCore
import UIKit

/// Text fields ask `textInputMode` which keyboard to open. Neither React Native nor SwiftUI lets an app answer,
/// so the answer is put into UIKit's own fields. The person can still switch the keyboard by hand.
@MainActor
private enum KeyboardLanguage {
  /// Language code of the focused field, nil for the keyboard used last.
  static var wanted: String?
  /// The field that asked last.
  static weak var field: UIResponder?

  static let install: Void = {
    answer(for: UITextField.self)
    answer(for: UITextView.self)
  }()

  static func prepare() { _ = install }

  static func use(_ language: String?) {
    prepare()
    guard wanted != language else { return }
    wanted = language
    if let field, field.isFirstResponder { field.reloadInputViews() }
  }

  /// Nil when the person has not added such a keyboard in Settings.
  private static var mode: UITextInputMode? {
    guard let wanted else { return nil }
    return UITextInputMode.activeInputModes.first { $0.primaryLanguage?.hasPrefix(wanted) == true }
  }

  private static func answer(for type: UIResponder.Type) {
    typealias Getter = @convention(c) (UIResponder, Selector) -> UITextInputMode?
    let selector = #selector(getter: UIResponder.textInputMode)
    guard let method = class_getInstanceMethod(type, selector) else { return }
    let original = unsafeBitCast(method_getImplementation(method), to: Getter.self)
    let replacement: @convention(block) (UIResponder) -> UITextInputMode? = { responder in
      MainActor.assumeIsolated {
        field = responder
        return mode ?? original(responder, selector)
      }
    }
    class_replaceMethod(type, selector, imp_implementationWithBlock(replacement), method_getTypeEncoding(method))
  }
}

public class KeyboardLanguageModule: Module {
  public func definition() -> ModuleDefinition {
    Name("KeyboardLanguage")

    // Before the first field opens: a field that was never asked could not be switched afterwards.
    OnCreate {
      Task { @MainActor in KeyboardLanguage.prepare() }
    }

    AsyncFunction("use") { (language: String?) in
      MainActor.assumeIsolated { KeyboardLanguage.use(language) }
    }.runOnQueue(.main)
  }
}
