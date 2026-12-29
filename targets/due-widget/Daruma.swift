import SwiftUI

/// How the day goes. A daruma gets its second eye when the goal is reached, so ours has it once you have studied.
enum Mood {
  /// Every card of the day is done.
  case proud
  /// The streak is safe, cards are left.
  case happy
  case calm
  /// Evening, and the streak is not safe yet.
  case worried
  /// The last hours.
  case alarmed
}

/// The doll of the app icon (design/icons/daruma.py), in the same units of 1024 to a side.
struct Daruma: View {
  let mood: Mood
  /// One colour only: what is light becomes a hole, or the doll would be a blot.
  let isFlat: Bool

  private static let red = Color(red: 0.898, green: 0.220, blue: 0.231)
  private static let cream = Color(red: 1, green: 0.945, blue: 0.863)
  private static let ink = Color(red: 0.169, green: 0.106, blue: 0.090)
  private static let sweat = Color(red: 0.310, green: 0.640, blue: 0.950)
  private static let frame = CGRect(x: 92, y: 100, width: 840, height: 832)
  private static let left = CGPoint(x: 372, y: 530)
  private static let right = CGPoint(x: 652, y: 530)

  var body: some View {
    Canvas { context, size in
      let scale = min(size.width / Self.frame.width, size.height / Self.frame.height)
      context.scaleBy(x: scale, y: scale)
      context.translateBy(x: -Self.frame.minX, y: -Self.frame.minY)
      draw(in: context)
    }
    .aspectRatio(Self.frame.width / Self.frame.height, contentMode: .fit)
    .accessibilityHidden(true)
  }

  private func draw(in context: GraphicsContext) {
    var holes = context
    if isFlat { holes.blendMode = .destinationOut }

    context.fill(Self.shell, with: .color(Self.red))
    holes.fill(Self.face, with: .color(Self.cream))

    if mood == .proud {
      for eye in [Self.left, Self.right] { stroke(context, Self.arc(eye, width: 176, rise: -88), 44) }
    } else {
      eye(Self.left, isFilled: true, context, holes)
      eye(Self.right, isFilled: mood == .happy, context, holes)
    }

    // The inner end of a brow goes up with worry.
    let tilt: CGFloat = switch mood {
    case .proud, .happy, .calm: 0
    case .worried: 44
    case .alarmed: 70
    }
    let lift: CGFloat = mood == .proud || mood == .happy ? 18 : 0
    stroke(context, Self.brow(from: CGPoint(x: 262, y: 372 + tilt / 2 - lift), to: CGPoint(x: 456, y: 372 - tilt - lift)), 54)
    stroke(context, Self.brow(from: CGPoint(x: 762, y: 372 + tilt / 2 - lift), to: CGPoint(x: 568, y: 372 - tilt - lift)), 54)

    switch mood {
    case .proud, .happy: stroke(context, Self.arc(CGPoint(x: 512, y: 652), width: 132, rise: 62), 28)
    case .calm: stroke(context, Self.arc(CGPoint(x: 512, y: 650), width: 92, rise: 38), 26)
    case .worried: stroke(context, Self.arc(CGPoint(x: 512, y: 678), width: 88, rise: -34), 26)
    case .alarmed: context.fill(Path(ellipseIn: CGRect(x: 474, y: 646, width: 76, height: 66)), with: .color(Self.ink))
    }

    // In one colour a drop would look like a bite.
    guard !isFlat else { return }
    if mood == .worried || mood == .alarmed { context.fill(Self.drop(at: CGPoint(x: 838, y: 236), size: 96), with: .color(Self.sweat)) }
    if mood == .alarmed { context.fill(Self.drop(at: CGPoint(x: 188, y: 262), size: 76), with: .color(Self.sweat)) }
  }

  private func eye(_ center: CGPoint, isFilled: Bool, _ context: GraphicsContext, _ holes: GraphicsContext) {
    context.fill(Self.circle(center, 112), with: .color(Self.ink))
    if isFilled {
      holes.fill(Self.circle(CGPoint(x: center.x + 38, y: center.y - 40), 32), with: .color(.white))
    } else {
      holes.fill(Self.circle(center, 80), with: .color(.white))
    }
  }

  private func stroke(_ context: GraphicsContext, _ path: Path, _ width: CGFloat) {
    context.stroke(path, with: .color(Self.ink), style: StrokeStyle(lineWidth: width, lineCap: .round))
  }

  private static func circle(_ center: CGPoint, _ radius: CGFloat) -> Path {
    Path(ellipseIn: CGRect(x: center.x - radius, y: center.y - radius, width: radius * 2, height: radius * 2))
  }

  /// A smile for a positive `rise`, its opposite for a negative one.
  private static func arc(_ center: CGPoint, width: CGFloat, rise: CGFloat) -> Path {
    Path { path in
      path.move(to: CGPoint(x: center.x - width / 2, y: center.y - rise / 4))
      path.addQuadCurve(
        to: CGPoint(x: center.x + width / 2, y: center.y - rise / 4),
        control: CGPoint(x: center.x, y: center.y + rise)
      )
    }
  }

  private static func brow(from outer: CGPoint, to inner: CGPoint) -> Path {
    Path { path in
      path.move(to: outer)
      path.addQuadCurve(to: inner, control: CGPoint(x: (outer.x + inner.x) / 2, y: (outer.y + inner.y) / 2 - 62))
    }
  }

  private static func drop(at top: CGPoint, size: CGFloat) -> Path {
    Path { path in
      path.move(to: top)
      path.addCurve(
        to: CGPoint(x: top.x, y: top.y + size * 1.4),
        control1: CGPoint(x: top.x + size * 0.35, y: top.y + size * 0.5),
        control2: CGPoint(x: top.x + size * 0.95, y: top.y + size * 1.4)
      )
      path.addCurve(
        to: top,
        control1: CGPoint(x: top.x - size * 0.95, y: top.y + size * 1.4),
        control2: CGPoint(x: top.x - size * 0.35, y: top.y + size * 0.5)
      )
    }
  }

  private static let shell = Path { path in
    path.move(to: CGPoint(x: 512, y: 112))
    path.addCurve(to: CGPoint(x: 920, y: 556), control1: CGPoint(x: 800, y: 112), control2: CGPoint(x: 920, y: 330))
    path.addCurve(to: CGPoint(x: 512, y: 920), control1: CGPoint(x: 920, y: 790), control2: CGPoint(x: 760, y: 920))
    path.addCurve(to: CGPoint(x: 104, y: 556), control1: CGPoint(x: 264, y: 920), control2: CGPoint(x: 104, y: 790))
    path.addCurve(to: CGPoint(x: 512, y: 112), control1: CGPoint(x: 104, y: 330), control2: CGPoint(x: 224, y: 112))
  }

  private static let face = Path { path in
    path.move(to: CGPoint(x: 512, y: 268))
    path.addCurve(to: CGPoint(x: 816, y: 506), control1: CGPoint(x: 724, y: 268), control2: CGPoint(x: 816, y: 372))
    path.addCurve(to: CGPoint(x: 512, y: 742), control1: CGPoint(x: 816, y: 660), control2: CGPoint(x: 690, y: 742))
    path.addCurve(to: CGPoint(x: 208, y: 506), control1: CGPoint(x: 334, y: 742), control2: CGPoint(x: 208, y: 660))
    path.addCurve(to: CGPoint(x: 512, y: 268), control1: CGPoint(x: 208, y: 372), control2: CGPoint(x: 300, y: 268))
  }
}
