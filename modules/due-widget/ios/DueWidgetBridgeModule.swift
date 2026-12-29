import ExpoModulesCore
import WidgetKit

public class DueWidgetBridgeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("DueWidgetBridge")

    // The widget reads the same group and key in targets/due-widget/DueWidget.swift.
    Function("show") { (days: String) in
      UserDefaults(suiteName: "group.app.sveti.kioku")?.set(days, forKey: "days")
      WidgetCenter.shared.reloadAllTimelines()
    }
  }
}
