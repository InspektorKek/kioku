import SwiftUI
import WidgetKit

/// Written by modules/due-widget each time the app goes to the background (src/services/widget.ts).
struct Day: Decodable {
  let from: Double
  let due: Int
  let streak: Int
  // Missing in what an older version of the app wrote.
  var time: String?
  var studied: Bool?
  var week: [Bool]?

  static func load() -> [Day] {
    guard let json = UserDefaults(suiteName: "group.app.sveti.kioku")?.string(forKey: "days") else { return [] }
    return (try? JSONDecoder().decode([Day].self, from: Data(json.utf8))) ?? []
  }
}

extension Day {
  var date: Date { Date(timeIntervalSince1970: from / 1000) }
  var isStudied: Bool { studied ?? false }
  var count: String { due.formatted(.number.locale(Locale(identifier: "en"))) }
  var cards: String { due == 1 ? "1 card" : "\(count) cards" }
  var streakText: String { streak == 1 ? "1 day" : "\(streak) days" }

  /// Worry only while there is a streak to lose and something to do about it.
  func mood(at date: Date) -> Mood {
    if isStudied { return due == 0 ? .proud : .happy }
    if due == 0 || streak == 0 { return .calm }
    let hour = Calendar.current.component(.hour, from: date)
    if hour >= Hours.late || hour < Hours.dayStart { return .alarmed }
    return hour >= Hours.evening ? .worried : .calm
  }

  func message(at date: Date) -> String {
    switch mood(at: date) {
    case .proud: "All done today!"
    case .happy: "Your streak is safe"
    case .worried: "Still time today"
    case .alarmed: "Save your streak!"
    case .calm: due == 0 ? "Nothing to study" : streak == 0 ? "Start a streak" : "Keep it going"
    }
  }
}

enum Hours {
  /// The same as DAY_START_HOUR in src/domain/studyDay.ts.
  static let dayStart = 4
  static let evening = 18
  static let late = 21
}

struct DueEntry: TimelineEntry {
  let date: Date
  /// Missing until the app runs for the first time.
  let day: Day?
}

struct DueProvider: TimelineProvider {
  func placeholder(in context: Context) -> DueEntry {
    let week = [true, true, false, true, true, true, true]
    return DueEntry(date: .now, day: Day(from: 0, due: 12, streak: 4, time: "3 min", studied: true, week: week))
  }

  func getSnapshot(in context: Context, completion: @escaping (DueEntry) -> Void) {
    completion(context.isPreview ? placeholder(in: context) : DueEntry(date: .now, day: Day.load().last { $0.date <= .now }))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<DueEntry>) -> Void) {
    let days = Day.load()
    let entries = days.indices.flatMap { index in
      let next = index + 1 < days.count ? days[index + 1].date : .distantFuture
      return Self.moments(from: days[index].date, to: next).map { DueEntry(date: $0, day: days[index]) }
    }
    completion(Timeline(entries: entries.isEmpty ? [DueEntry(date: .now, day: nil)] : entries, policy: .never))
  }

  /// The start of the day and the hours when the mood changes.
  static func moments(from start: Date, to end: Date) -> [Date] {
    let calendar = Calendar.current
    // Before dayStart it is still the evening of the day before.
    let day = calendar.date(byAdding: .hour, value: -Hours.dayStart, to: start) ?? start
    let changes = [Hours.evening, Hours.late].compactMap { calendar.date(bySettingHour: $0, minute: 0, second: 0, of: day) }
    return [start] + changes.filter { $0 > start && $0 < end }
  }
}

/// Colours of the background and of what stands on it.
struct Palette {
  let top: Color
  let bottom: Color
  let ink: Color
  let flame: Color

  init(_ mood: Mood, isDark: Bool) {
    let dark = Color(red: 0.169, green: 0.106, blue: 0.090)
    switch (mood, isDark) {
    case (.alarmed, _):
      (top, bottom, ink, flame) = (Self.rgb(0x6A2038), Self.rgb(0x2C0F26), .white, Self.rgb(0xFFB03B))
    case (.worried, false):
      (top, bottom, ink, flame) = (Self.rgb(0xFFC98A), Self.rgb(0xFF9B57), dark, Self.rgb(0xA32A06))
    case (.worried, true):
      (top, bottom, ink, flame) = (Self.rgb(0x5A2E12), Self.rgb(0x2A1408), .white, Self.rgb(0xFFB03B))
    case (.proud, false), (.happy, false):
      (top, bottom, ink, flame) = (Self.rgb(0xDDF3D8), Self.rgb(0xA6DDAE), dark, Self.rgb(0xC2410C))
    case (.proud, true), (.happy, true):
      (top, bottom, ink, flame) = (Self.rgb(0x1B4030), Self.rgb(0x0C2018), .white, Self.rgb(0xFFB03B))
    case (.calm, false):
      (top, bottom, ink, flame) = (Self.rgb(0xFFE9C7), Self.rgb(0xFFC98A), dark, Self.rgb(0xC2410C))
    case (.calm, true):
      (top, bottom, ink, flame) = (Self.rgb(0x3A2418), Self.rgb(0x1C110B), .white, Self.rgb(0xFFB03B))
    }
  }

  private static func rgb(_ hex: Int) -> Color {
    Color(red: Double(hex >> 16) / 255, green: Double(hex >> 8 & 255) / 255, blue: Double(hex & 255) / 255)
  }
}

struct DueView: View {
  @Environment(\.widgetFamily) private var family
  @Environment(\.widgetRenderingMode) private var renderingMode
  @Environment(\.showsWidgetContainerBackground) private var hasBackground
  @Environment(\.colorScheme) private var colorScheme
  let entry: DueEntry

  var body: some View {
    let mood = entry.day?.mood(at: entry.date) ?? .calm
    let palette = Palette(mood, isDark: colorScheme == .dark)
    content(palette)
      // A tap goes to the cards; the app picks the deck (src/app/continue.tsx).
      .widgetURL(URL(string: "kioku://continue"))
      .containerBackground(for: .widget) {
        LinearGradient(colors: [palette.top, palette.bottom], startPoint: .top, endPoint: .bottom)
      }
  }

  @ViewBuilder private func content(_ palette: Palette) -> some View {
    switch family {
    case .accessoryInline: Text(inline)
    case .accessoryCircular: circular
    case .accessoryRectangular: rectangular
    default:
      HomeView(
        entry: entry,
        isWide: family == .systemMedium,
        isFlat: renderingMode != .fullColor,
        // Without its background, as in StandBy, the widget stands on black or on glass.
        ink: hasBackground && renderingMode == .fullColor ? palette.ink : .primary,
        flame: hasBackground ? palette.flame : .orange
      )
    }
  }

  private var inline: String {
    guard let day = entry.day else { return "Open Kioku" }
    return day.due == 0 ? "Kioku: all done" : "Kioku: \(day.cards)"
  }

  @ViewBuilder private var circular: some View {
    ZStack {
      AccessoryWidgetBackground()
      if let day = entry.day, day.due > 0 {
        VStack(spacing: 0) {
          Text(day.count).font(.title2.weight(.semibold)).minimumScaleFactor(0.5)
          Text(day.due == 1 ? "card" : "cards").font(.caption2)
        }
      } else {
        Image(systemName: entry.day == nil ? "rectangle.stack" : "checkmark").font(.title2)
      }
    }
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(entry.day.map { $0.due == 0 ? "All done" : "\($0.cards) to study" } ?? "Open Kioku")
  }

  @ViewBuilder private var rectangular: some View {
    if let day = entry.day {
      HStack(spacing: 8) {
        Daruma(mood: day.mood(at: entry.date), isFlat: true).widgetAccentable()
        VStack(alignment: .leading) {
          Label(day.streakText, systemImage: "flame.fill").font(.headline).accessibilityLabel("Streak: \(day.streakText)")
          Text(day.message(at: entry.date))
          if day.due > 0 { Text("\(day.cards) to study").foregroundStyle(.secondary) }
        }
        .font(.caption)
        .minimumScaleFactor(0.7)
        .frame(maxWidth: .infinity, alignment: .leading)
      }
    } else {
      Text("Open Kioku").font(.headline)
    }
  }
}

/// The widget on the Home Screen, small and medium.
struct HomeView: View {
  let entry: DueEntry
  let isWide: Bool
  let isFlat: Bool
  let ink: Color
  let flame: Color

  var body: some View {
    Group {
      if isWide { wide } else { small }
    }
    .foregroundStyle(ink)
    .lineLimit(1)
    .minimumScaleFactor(0.7)
    // The space is fixed: larger text would push the doll and the button out.
    .dynamicTypeSize(...DynamicTypeSize.xLarge)
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    .accessibilityElement(children: .combine)
  }

  private var mood: Mood { entry.day?.mood(at: entry.date) ?? .calm }
  private var message: String { entry.day?.message(at: entry.date) ?? "Open Kioku to begin" }

  private var small: some View {
    VStack(alignment: .leading, spacing: 2) {
      if let day = entry.day { streak(day) }
      Text(message).font(.subheadline.weight(.semibold))
      HStack(alignment: .bottom, spacing: 4) {
        if let day = entry.day, day.due > 0 {
          VStack(alignment: .leading, spacing: -2) {
            Text(day.count).font(.title3.weight(.bold))
            Text(day.due == 1 ? "card" : "cards").font(.caption.weight(.medium))
          }
          .layoutPriority(1)
        }
        Spacer(minLength: 0)
        Daruma(mood: mood, isFlat: isFlat).widgetAccentable()
      }
      .frame(maxHeight: .infinity, alignment: .bottom)
    }
  }

  private var wide: some View {
    HStack(spacing: 16) {
      Daruma(mood: mood, isFlat: isFlat).widgetAccentable().frame(maxWidth: 108)
      VStack(alignment: .leading, spacing: 0) {
        if let day = entry.day {
          HStack(alignment: .firstTextBaseline, spacing: 8) {
            streak(day)
            Text(message).font(.subheadline.weight(.semibold))
          }
          Spacer(minLength: 4)
          if let week = day.week {
            WeekView(week: week, today: entry.date, flame: flame, isFlat: isFlat)
            Spacer(minLength: 4)
          }
          if day.due > 0 {
            Text("Study \(day.cards)\(day.time.map { " · \($0)" } ?? "")")
              .font(.subheadline.weight(.semibold))
              .padding(.vertical, 6)
              .padding(.horizontal, 12)
              .frame(maxWidth: .infinity)
              .background(ink.opacity(0.16), in: .capsule)
          } else {
            Text("See you tomorrow").font(.subheadline)
          }
        } else {
          Text(message).font(.headline).frame(maxHeight: .infinity)
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    }
  }

  private func streak(_ day: Day) -> some View {
    HStack(spacing: 4) {
      Image(systemName: "flame.fill").foregroundStyle(day.streak == 0 ? ink.opacity(0.4) : flame)
      Text("\(day.streak)")
    }
    // Not the rounded design: a real widget draws it thin, whatever the weight.
    .font((isWide ? Font.title2 : .title).weight(.heavy))
    .layoutPriority(1)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel("Streak: \(day.streakText)")
  }
}

/// The last seven days, today last.
struct WeekView: View {
  let week: [Bool]
  let today: Date
  let flame: Color
  let isFlat: Bool

  var body: some View {
    HStack(spacing: 0) {
      ForEach(week.indices, id: \.self) { index in
        let isToday = index == week.count - 1
        VStack(spacing: 2) {
          Text(letter(daysAgo: week.count - 1 - index)).font(.caption2.weight(isToday ? .heavy : .medium))
          Image(systemName: week[index] ? "checkmark.circle.fill" : isToday ? "circle.dotted" : "circle")
            .font(.callout.weight(.semibold))
            .foregroundStyle(week[index] && !isFlat ? AnyShapeStyle(flame) : AnyShapeStyle(.primary.opacity(week[index] || isToday ? 1 : 0.35)))
        }
        .frame(maxWidth: .infinity)
      }
    }
    .accessibilityElement(children: .ignore)
    .accessibilityLabel("Studied on \(week.filter { $0 }.count) of the last \(week.count) days")
  }

  private func letter(daysAgo: Int) -> String {
    var calendar = Calendar.current
    calendar.locale = Locale(identifier: "en")
    let day = today.addingTimeInterval(-Double(Hours.dayStart) * 3600)
    let date = calendar.date(byAdding: .day, value: -daysAgo, to: day) ?? day
    return calendar.veryShortWeekdaySymbols[calendar.component(.weekday, from: date) - 1]
  }
}

struct DueWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "DueWidget", provider: DueProvider()) { DueView(entry: $0) }
      .configurationDisplayName("Streak and Cards")
      .description("Your streak and today's cards. Tap to start studying.")
      .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular, .accessoryInline])
  }
}
