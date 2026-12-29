import SwiftUI
import WidgetKit

/// Written by modules/due-widget each time the app goes to the background.
struct Day: Decodable {
  let from: Double
  let due: Int
  let streak: Int

  static func load() -> [Day] {
    guard let json = UserDefaults(suiteName: "group.app.sveti.kioku")?.string(forKey: "days") else { return [] }
    return (try? JSONDecoder().decode([Day].self, from: Data(json.utf8))) ?? []
  }
}

struct DueEntry: TimelineEntry {
  let date: Date
  /// Missing until the app runs for the first time.
  let day: Day?
}

struct DueProvider: TimelineProvider {
  func placeholder(in context: Context) -> DueEntry {
    DueEntry(date: .now, day: Day(from: 0, due: 12, streak: 7))
  }

  func getSnapshot(in context: Context, completion: @escaping (DueEntry) -> Void) {
    completion(context.isPreview ? placeholder(in: context) : DueEntry(date: .now, day: Day.load().last { $0.date <= .now }))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<DueEntry>) -> Void) {
    let entries = Day.load().map { DueEntry(date: $0.date, day: $0) }
    completion(Timeline(entries: entries.isEmpty ? [DueEntry(date: .now, day: nil)] : entries, policy: .never))
  }
}

extension Day {
  var date: Date { Date(timeIntervalSince1970: from / 1000) }
  var cards: String { due == 1 ? "1 card" : "\(due) cards" }
  var streakText: String { streak == 1 ? "1 day" : "\(streak) days" }
}

struct DueView: View {
  @Environment(\.widgetFamily) private var family
  let entry: DueEntry

  var body: some View {
    content.containerBackground(.background, for: .widget)
  }

  @ViewBuilder private var content: some View {
    if let day = entry.day {
      switch family {
      case .accessoryInline: Text(day.due == 0 ? "Kioku: all done" : "Kioku: \(day.cards)")
      case .accessoryCircular: circular(day)
      case .accessoryRectangular: rectangular(day)
      default: square(day)
      }
    } else {
      Text("Open Kioku").font(.headline)
    }
  }

  private func circular(_ day: Day) -> some View {
    ZStack {
      AccessoryWidgetBackground()
      if day.due == 0 {
        Image(systemName: "checkmark").font(.title2)
      } else {
        VStack(spacing: 0) {
          Text("\(day.due)").font(.title2.weight(.semibold)).minimumScaleFactor(0.5)
          Text(day.due == 1 ? "card" : "cards").font(.caption2)
        }
      }
    }
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(day.due == 0 ? "All done" : "\(day.cards) to study")
  }

  private func rectangular(_ day: Day) -> some View {
    VStack(alignment: .leading) {
      Text("Kioku").font(.headline).widgetAccentable()
      Text(day.due == 0 ? "All done" : "\(day.cards) to study")
      Text("Streak: \(day.streakText)").foregroundStyle(.secondary)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }

  private func square(_ day: Day) -> some View {
    VStack(alignment: .leading, spacing: 2) {
      Text("To Study").font(.subheadline.weight(.semibold)).foregroundStyle(.secondary)
      Text(day.due == 0 ? "Done" : "\(day.due)")
        .font(.system(.largeTitle, design: .rounded, weight: .bold))
        .minimumScaleFactor(0.5)
        .widgetAccentable()
      Text(day.due == 0 ? "for today" : day.due == 1 ? "card" : "cards").font(.subheadline).foregroundStyle(.secondary)
      Spacer(minLength: 0)
      Label(day.streakText, systemImage: "flame.fill")
        .font(.footnote.weight(.medium))
        .foregroundStyle(day.streak == 0 ? AnyShapeStyle(.secondary) : AnyShapeStyle(.orange))
        .accessibilityLabel("Streak: \(day.streakText)")
    }
    .lineLimit(1)
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
  }
}

@main
struct DueWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "DueWidget", provider: DueProvider()) { DueView(entry: $0) }
      .configurationDisplayName("Cards to Study")
      .description("Cards that wait for you today, and your streak.")
      .supportedFamilies([.systemSmall, .accessoryCircular, .accessoryRectangular, .accessoryInline])
  }
}
