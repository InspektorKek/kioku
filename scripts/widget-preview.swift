import SwiftUI

/// Draws the Home Screen widget in every mood into one picture. Run by widget-preview.sh inside the simulator.
@main
struct Preview {
  @MainActor static func main() throws {
    let week = [true, false, true, true, true, true, false]
    func entry(_ hour: Int, due: Int, streak: Int, studied: Bool = false) -> DueEntry {
      let date = Calendar.current.date(bySettingHour: hour, minute: 0, second: 0, of: .now)!
      let days = Array(week.dropLast()) + [studied]
      return DueEntry(date: date, day: Day(from: 0, due: due, streak: streak, time: "4 min", studied: studied, week: days))
    }
    let entries = [
      entry(9, due: 24, streak: 0), entry(9, due: 24, streak: 7), entry(19, due: 24, streak: 7), entry(22, due: 1204, streak: 365),
      entry(12, due: 8, streak: 8, studied: true), entry(12, due: 0, streak: 8, studied: true), DueEntry(date: .now, day: nil),
    ]
    let looks: [(isDark: Bool, isFlat: Bool)] = [(false, false), (true, false), (true, true)]
    let sheet = HStack(alignment: .top, spacing: 12) {
      ForEach(looks.indices, id: \.self) { look in
        VStack(spacing: 12) {
          ForEach(entries.indices, id: \.self) { index in
            HStack(spacing: 12) {
              tile(entries[index], isWide: false, looks[look])
              tile(entries[index], isWide: true, looks[look])
            }
          }
        }
      }
    }
    .padding(12).background(.gray)
    let renderer = ImageRenderer(content: sheet)
    renderer.scale = 2
    try renderer.uiImage!.pngData()!.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
  }

  @MainActor static func tile(_ entry: DueEntry, isWide: Bool, _ look: (isDark: Bool, isFlat: Bool)) -> some View {
    let palette = Palette(entry.day?.mood(at: entry.date) ?? .calm, isDark: look.isDark)
    let colors = look.isFlat ? [Color(white: 0.2), Color(white: 0.2)] : [palette.top, palette.bottom]
    return HomeView(entry: entry, isWide: isWide, isFlat: look.isFlat, ink: look.isFlat ? .white : palette.ink, flame: palette.flame)
      .grayscale(look.isFlat ? 1 : 0)
      .padding(16)
      .frame(width: isWide ? 338 : 158, height: 158)
      .background(LinearGradient(colors: colors, startPoint: .top, endPoint: .bottom))
      .clipShape(.rect(cornerRadius: 24))
      .environment(\.colorScheme, look.isDark ? .dark : .light)
  }
}
