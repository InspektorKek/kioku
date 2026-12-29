import SwiftUI
import WidgetKit

/// Apart from the views, so that scripts/widget-preview.sh can draw them without the extension.
@main
struct KiokuWidgets: WidgetBundle {
  var body: some Widget { DueWidget() }
}
