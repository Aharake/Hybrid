import SwiftUI
import WidgetKit

// MARK: - Shared data (written by the app: src/engine/widgetSync.ts)

let appGroup = "group.com.aleveatelier.hyvo"

// The app writes one JSON string. It is read by hand (not Codable) so one odd value can
// never blank every widget.
func nDbl(_ v: Any?) -> Double {
  let d = (v as? NSNumber)?.doubleValue ?? 0
  return d.isFinite ? d : 0
}
func nInt(_ v: Any?) -> Int { Int(nDbl(v)) }
func nOpt(_ v: Any?) -> Int? {
  guard let n = v as? NSNumber, n.doubleValue.isFinite else { return nil }
  return Int(n.doubleValue)
}
func dict(_ v: Any?) -> [String: Any] { v as? [String: Any] ?? [:] }
func list(_ v: Any?) -> [[String: Any]] { v as? [[String: Any]] ?? [] }

struct DayMark { let d: String; let l: Int; let r: Int }
struct WeekBar { let l: Double; let r: Double }
struct MonthData { let name: String; let days: Int; let lead: Int; let marks: [Int]; let today: Int }
struct FoodData {
  let hasTarget: Bool
  let target: Double
  let eaten: Double
  let p: Double; let pt: Double
  let c: Double; let ct: Double
  let f: Double; let ft: Double
  let water: Double; let waterGoal: Double
}
struct WeekData {
  let done: Int; let planned: Int; let lifts: Int; let runs: Int
  let kg: Double; let km: Double
  let bars: [WeekBar]
  let steps: Int?; let sleepMin: Int?; let rhr: Int?; let burned: Int?
}
struct Totals { let sessions: Int; let minutes: Int; let kg: Double; let km: Double; let lifts: Int; let runs: Int }
func totals(_ v: Any?) -> Totals {
  let d = dict(v)
  return Totals(sessions: nInt(d["sessions"]), minutes: nInt(d["minutes"]), kg: nDbl(d["kg"]), km: nDbl(d["km"]), lifts: nInt(d["lifts"]), runs: nInt(d["runs"]))
}

struct HyvoData {
  let thisWeek: Totals
  let lastWeek: Totals
  let streakCount: Int; let streakDay: Double
  let todayTitle: String; let todayKind: String
  let last7: [DayMark]
  let active7: Int; let lifts7: Int; let runs7: Int
  let month: MonthData
  let food: FoodData
  let week: WeekData

  init(_ j: [String: Any]) {
    let compare = dict(j["compare"])
    thisWeek = totals(compare["now"]); lastWeek = totals(compare["before"])
    let s = dict(j["streak"])
    streakCount = nInt(s["count"]); streakDay = nDbl(s["day"])
    let t = dict(j["today"])
    todayTitle = (t["title"] as? String) ?? ""; todayKind = (t["kind"] as? String) ?? "rest"
    last7 = list(j["last7"]).map { DayMark(d: ($0["d"] as? String) ?? "", l: nInt($0["l"]), r: nInt($0["r"])) }
    active7 = nInt(j["active7"]); lifts7 = nInt(j["lifts7"]); runs7 = nInt(j["runs7"])
    let m = dict(j["month"])
    month = MonthData(name: (m["name"] as? String) ?? "", days: nInt(m["days"]), lead: nInt(m["lead"]), marks: ((m["marks"] as? [Any]) ?? []).map { nInt($0) }, today: nInt(m["today"]))
    let f = dict(j["food"])
    food = FoodData(hasTarget: (f["hasTarget"] as? Bool) ?? false, target: nDbl(f["target"]), eaten: nDbl(f["eaten"]), p: nDbl(f["p"]), pt: nDbl(f["pt"]), c: nDbl(f["c"]), ct: nDbl(f["ct"]), f: nDbl(f["f"]), ft: nDbl(f["ft"]), water: nDbl(f["water"]), waterGoal: nDbl(f["waterGoal"]))
    let w = dict(j["week"])
    week = WeekData(done: nInt(w["done"]), planned: nInt(w["planned"]), lifts: nInt(w["lifts"]), runs: nInt(w["runs"]), kg: w["kg"] != nil ? nDbl(w["kg"]) : nDbl(w["tonnes"]) * 1000, km: nDbl(w["km"]), bars: list(w["bars"]).map { WeekBar(l: nDbl($0["l"]), r: nDbl($0["r"])) }, steps: nOpt(w["steps"]), sleepMin: nOpt(w["sleepMin"]), rhr: nOpt(w["rhr"]), burned: nOpt(w["burned"]))
  }
}

// Why the last read gave nothing — shown small on an empty widget so a problem can be told apart.
var lastProblem = "no data yet"

func loadData() -> HyvoData? {
  guard let defaults = UserDefaults(suiteName: appGroup) else {
    lastProblem = "no app group"
    return nil
  }
  var text: String? = defaults.string(forKey: "hyvo")
  if text == nil, let raw = defaults.data(forKey: "hyvo") { text = String(data: raw, encoding: .utf8) }
  guard let t = text, let bytes = t.data(using: .utf8) else {
    lastProblem = "nothing saved yet"
    return nil
  }
  guard let obj = (try? JSONSerialization.jsonObject(with: bytes)) as? [String: Any] else {
    lastProblem = "unreadable data"
    return nil
  }
  return HyvoData(obj)
}

// MARK: - Palette

extension Color {
  init(hex: UInt32, opacity: Double = 1) {
    self.init(.sRGB, red: Double((hex >> 16) & 0xFF) / 255, green: Double((hex >> 8) & 0xFF) / 255, blue: Double(hex & 0xFF) / 255, opacity: opacity)
  }
}
enum H {
  static let bg = Color(hex: 0x1C1C1E)
  static let text = Color(hex: 0xEDEDEF)
  static let muted = Color(hex: 0x8E8E93)
  static let subtle = Color(hex: 0x6E6E73)
  static let line = Color(hex: 0x2A2A2E)
  static let empty = Color(hex: 0x1C1C1F)
  static let strength = Color(hex: 0x22C55E)
  static let run = Color(hex: 0x3B82F6)
  static let runDeep = Color(hex: 0x1E6FE0)
  static let sleep = Color(hex: 0xA78BFA)
  static let heart = Color(hex: 0xF87171)
  static let protein = Color(hex: 0xE07A6E)
  static let carbs = Color(hex: 0xD9A066)
  static let fat = Color(hex: 0x9AA8C7)
  static let water = Color(hex: 0x38BDF8)
  static let flame = Color(hex: 0xF5A524)
}

// MARK: - Timeline

struct Entry: TimelineEntry {
  let date: Date
  let data: HyvoData?
}

struct Provider: TimelineProvider {
  func placeholder(in context: Context) -> Entry { Entry(date: Date(), data: nil) }
  func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) { completion(Entry(date: Date(), data: loadData())) }
  func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
    let next = Calendar.current.date(byAdding: .minute, value: 30, to: Date()) ?? Date().addingTimeInterval(1800)
    completion(Timeline(entries: [Entry(date: Date(), data: loadData())], policy: .after(next)))
  }
}

// MARK: - Pieces

struct Overline: View {
  let text: String
  var body: some View {
    Text(text.uppercased()).font(.system(size: 10, weight: .bold)).tracking(1.2).foregroundColor(H.muted)
  }
}

struct RingView: View {
  let progress: Double
  let color: Color
  let lineWidth: CGFloat
  var body: some View {
    ZStack {
      Circle().stroke(H.line, lineWidth: lineWidth)
      Circle()
        .trim(from: 0, to: CGFloat(min(max(progress, 0), 1)))
        .stroke(color, style: StrokeStyle(lineWidth: lineWidth, lineCap: .round))
        .rotationEffect(.degrees(-90))
    }
  }
}

struct MacroBar: View {
  let label: String
  let value: Double
  let target: Double
  let color: Color
  var body: some View {
    VStack(alignment: .leading, spacing: 3) {
      HStack {
        Text(label).font(.system(size: 11, weight: .medium)).foregroundColor(H.muted)
        Spacer()
        Text("\(Int(value))/\(Int(target))g").font(.system(size: 11, weight: .semibold)).foregroundColor(H.text)
      }
      GeometryReader { geo in
        ZStack(alignment: .leading) {
          Capsule().fill(H.line)
          Capsule().fill(color).frame(width: geo.size.width * CGFloat(target > 0 ? min(value / target, 1) : 0))
        }
      }
      .frame(height: 4)
    }
  }
}

struct EmptyState: View {
  var body: some View {
    VStack(spacing: 4) {
      Text("Hyvo").font(.system(size: 15, weight: .bold)).foregroundColor(H.text)
      Text("Open Hyvo to load your data").font(.system(size: 11)).foregroundColor(H.muted).multilineTextAlignment(.center)
      Text(lastProblem).font(.system(size: 9)).foregroundColor(H.subtle).multilineTextAlignment(.center)
    }
  }
}

func fmt(_ n: Double) -> String {
  let f = NumberFormatter()
  f.numberStyle = .decimal
  f.maximumFractionDigits = 0
  return f.string(from: NSNumber(value: n)) ?? "\(Int(n))"
}

// MARK: - Last 7 days (medium)

struct Last7View: View {
  let data: HyvoData?
  var body: some View {
    if let d = data {
      HStack(alignment: .top, spacing: 18) {
        VStack(alignment: .leading, spacing: 0) {
          Text("LAST 7 DAYS").font(.system(size: 11, weight: .semibold)).tracking(0.6).foregroundColor(H.muted)
          Spacer(minLength: 0)
          HStack(alignment: .firstTextBaseline, spacing: 1) {
            Text("\(d.active7)").font(.system(size: 36, weight: .heavy)).foregroundColor(H.text)
            Text("/7").font(.system(size: 18, weight: .bold)).foregroundColor(H.muted)
          }
          Text("days active").font(.system(size: 12, weight: .semibold)).foregroundColor(H.text)
          Spacer(minLength: 0)
          HStack(spacing: 6) {
            Circle().fill(H.strength).frame(width: 8, height: 8)
            Text("\(d.lifts7) lifts").font(.system(size: 11, weight: .semibold)).foregroundColor(H.text.opacity(0.8))
          }
          HStack(spacing: 6) {
            Circle().fill(H.runDeep).frame(width: 8, height: 8)
            Text("\(d.runs7) runs").font(.system(size: 11, weight: .semibold)).foregroundColor(H.text.opacity(0.8))
          }
          .padding(.top, 3)
        }
        .frame(width: 96, alignment: .leading)
        HStack(alignment: .bottom, spacing: 0) {
          ForEach(Array(d.last7.enumerated()), id: \.offset) { i, day in
            let active = day.l > 0 || day.r > 0
            let isToday = i == d.last7.count - 1
            VStack(spacing: 6) {
              ZStack(alignment: .bottom) {
                RoundedRectangle(cornerRadius: 11).fill(H.line)
                if active {
                  RoundedRectangle(cornerRadius: 11)
                    .fill(day.l > 0 && day.r > 0 ? AnyShapeStyle(LinearGradient(colors: [H.strength, H.runDeep], startPoint: .top, endPoint: .bottom)) : AnyShapeStyle(day.l > 0 ? H.strength : H.runDeep))
                    .frame(height: 76)
                }
                if isToday && !active {
                  RoundedRectangle(cornerRadius: 11).strokeBorder(H.muted, style: StrokeStyle(lineWidth: 1.5, dash: [3, 3]))
                }
              }
              .frame(width: 22, height: 92)
              Text(day.d).font(.system(size: 11, weight: .bold)).foregroundColor(isToday ? H.text : H.muted)
            }
            .frame(maxWidth: .infinity)
          }
        }
      }
    } else {
      EmptyState()
    }
  }
}

// MARK: - Month (small)

struct MonthView: View {
  let data: HyvoData?
  var body: some View {
    if let m = data?.month {
      VStack(alignment: .leading, spacing: 6) {
        HStack {
          Text(m.name).font(.system(size: 13, weight: .semibold)).foregroundColor(H.text)
          Spacer()
          Text("\(m.marks.filter { $0 > 0 }.count)").font(.system(size: 13, weight: .bold)).foregroundColor(H.strength)
        }
        let cells = Array(repeating: -1, count: m.lead) + m.marks
        let columns = Array(repeating: GridItem(.flexible(), spacing: 3), count: 7)
        LazyVGrid(columns: columns, spacing: 3) {
          ForEach(Array(cells.enumerated()), id: \.offset) { i, v in
            RoundedRectangle(cornerRadius: 3)
              .fill(v < 0 ? Color.clear : v == 1 ? H.strength : v == 2 ? H.run : v == 3 ? H.strength : H.empty)
              .overlay(
                RoundedRectangle(cornerRadius: 3).stroke(i - m.lead + 1 == m.today ? H.text : Color.clear, lineWidth: 1)
              )
              .frame(height: 12)
          }
        }
      }
    } else {
      EmptyState()
    }
  }
}

// MARK: - Food (small + medium)

struct FoodSmallView: View {
  let data: HyvoData?
  var body: some View {
    if let f = data?.food {
      let left = f.target - f.eaten
      VStack(alignment: .leading, spacing: 8) {
        Overline(text: "Calories")
        ZStack {
          RingView(progress: f.hasTarget ? f.eaten / max(f.target, 1) : 0, color: H.text, lineWidth: 8)
          VStack(spacing: 0) {
            Text(fmt(f.hasTarget ? abs(left) : f.eaten)).font(.system(size: 20, weight: .bold)).foregroundColor(H.text)
            Text(f.hasTarget ? (left >= 0 ? "kcal left" : "kcal over") : "kcal eaten").font(.system(size: 10, weight: .medium)).foregroundColor(H.muted)
          }
        }
        .frame(maxWidth: .infinity)
      }
    } else {
      EmptyState()
    }
  }
}

struct FoodMediumView: View {
  let data: HyvoData?
  var body: some View {
    if let f = data?.food {
      let left = f.target - f.eaten
      HStack(spacing: 16) {
        ZStack {
          RingView(progress: f.hasTarget ? f.eaten / max(f.target, 1) : 0, color: H.text, lineWidth: 9)
          VStack(spacing: 0) {
            Text(fmt(f.hasTarget ? abs(left) : f.eaten)).font(.system(size: 22, weight: .bold)).foregroundColor(H.text)
            Text(f.hasTarget ? (left >= 0 ? "kcal left" : "kcal over") : "kcal eaten").font(.system(size: 10, weight: .medium)).foregroundColor(H.muted)
          }
        }
        .frame(width: 104, height: 104)
        VStack(spacing: 7) {
          MacroBar(label: "Protein", value: f.p, target: f.pt, color: H.protein)
          MacroBar(label: "Carbs", value: f.c, target: f.ct, color: H.carbs)
          MacroBar(label: "Fat", value: f.f, target: f.ft, color: H.fat)
          HStack {
            Text("Water").font(.system(size: 11, weight: .medium)).foregroundColor(H.muted)
            Spacer()
            Text(String(format: "%.1f / %.1f L", f.water / 1000, f.waterGoal / 1000)).font(.system(size: 11, weight: .semibold)).foregroundColor(H.water)
          }
        }
      }
    } else {
      EmptyState()
    }
  }
}

// MARK: - Stats (small + medium)

struct StatsSmallView: View {
  let data: HyvoData?
  var body: some View {
    if let w = data?.week {
      VStack(alignment: .leading, spacing: 6) {
        Overline(text: "This week")
        HStack(alignment: .firstTextBaseline, spacing: 2) {
          Text("\(w.done)").font(.system(size: 34, weight: .bold)).foregroundColor(H.text)
          Text("/\(w.planned)").font(.system(size: 15, weight: .semibold)).foregroundColor(H.muted)
        }
        Text("sessions this week").font(.system(size: 11, weight: .medium)).foregroundColor(H.muted)
        Spacer(minLength: 0)
        HStack(spacing: 10) {
          Label("\(w.lifts) lifts", systemImage: "circle.fill").font(.system(size: 11, weight: .semibold)).foregroundColor(H.strength)
          Label("\(w.runs) run\(w.runs == 1 ? "" : "s")", systemImage: "circle.fill").font(.system(size: 11, weight: .semibold)).foregroundColor(H.run)
        }
        .labelStyle(.titleOnly)
      }
    } else {
      EmptyState()
    }
  }
}

struct StatsMediumView: View {
  let data: HyvoData?
  var body: some View {
    if let w = data?.week {
      let maxBar = max(1.0, w.bars.map { $0.l + $0.r }.max() ?? 1)
      HStack(spacing: 16) {
        VStack(alignment: .leading, spacing: 6) {
          Overline(text: "Training · this week")
          HStack(spacing: 10) {
            Text("\(fmt(w.kg)) kg").font(.system(size: 18, weight: .bold)).foregroundColor(H.strength).lineLimit(1).minimumScaleFactor(0.7)
            Text(String(format: "%.1f km", w.km)).font(.system(size: 18, weight: .bold)).foregroundColor(H.run).lineLimit(1).minimumScaleFactor(0.7)
          }
          HStack(alignment: .bottom, spacing: 5) {
            ForEach(Array(w.bars.enumerated()), id: \.offset) { _, b in
              VStack(spacing: 2) {
                RoundedRectangle(cornerRadius: 2).fill(H.run).frame(height: CGFloat(b.r / maxBar) * 44)
                RoundedRectangle(cornerRadius: 2).fill(H.strength).frame(height: CGFloat(b.l / maxBar) * 44)
              }
              .frame(maxWidth: .infinity, maxHeight: 48, alignment: .bottom)
            }
          }
        }
        Rectangle().fill(H.line).frame(width: 1)
        VStack(alignment: .leading, spacing: 8) {
          stat("Steps", w.steps.map { fmt(Double($0)) } ?? "—", H.text)
          stat("Sleep", w.sleepMin.map { "\($0 / 60)h \($0 % 60)m" } ?? "—", H.sleep)
          stat("Rest HR", w.rhr.map { "\($0) bpm" } ?? "—", H.heart)
          stat("Burned", w.burned.map { "\(fmt(Double($0))) kcal" } ?? "—", H.text)
        }
        .frame(width: 110)
      }
    } else {
      EmptyState()
    }
  }

  func stat(_ label: String, _ value: String, _ dot: Color) -> some View {
    VStack(alignment: .leading, spacing: 1) {
      HStack(spacing: 5) {
        Circle().fill(dot).frame(width: 6, height: 6)
        Text(label).font(.system(size: 10, weight: .medium)).foregroundColor(H.muted)
      }
      Text(value).font(.system(size: 14, weight: .bold)).foregroundColor(H.text)
    }
  }
}

// MARK: - Weekly snapshot (medium)

struct SnapshotView: View {
  let data: HyvoData?
  var body: some View {
    if let d = data {
      let a = d.thisWeek
      let b = d.lastWeek
      VStack(alignment: .leading, spacing: 8) {
        HStack {
          Text("This week · vs last week").font(.system(size: 12, weight: .semibold)).foregroundColor(H.muted)
          Spacer()
          Text("See more").font(.system(size: 12, weight: .semibold)).foregroundColor(H.text)
        }
        Spacer(minLength: 0)
        HStack(alignment: .top, spacing: 8) {
          column("\(a.sessions)", "", "Sessions", Double(a.sessions - b.sessions), "\(abs(a.sessions - b.sessions))")
          column(String(format: "%.1f", Double(a.minutes) / 60), "h", "Duration", Double(a.minutes - b.minutes), "\(abs(a.minutes - b.minutes))m")
          column(fmt(a.kg), "kg", "Volume", a.kg - b.kg, b.kg > 0 ? "\(Int((abs(a.kg - b.kg) / b.kg * 100).rounded()))%" : "\(fmt(abs(a.kg - b.kg)))")
          column(String(format: "%.1f", a.km), "km", "Distance", a.km - b.km, String(format: "%.1f", abs(a.km - b.km)))
        }
        Spacer(minLength: 0)
        GeometryReader { geo in
          let total = CGFloat(a.lifts + a.runs)
          HStack(spacing: 3) {
            if total == 0 {
              Capsule().fill(H.line)
            } else {
              if a.lifts > 0 { Capsule().fill(H.strength).frame(width: (geo.size.width - 3) * CGFloat(a.lifts) / total) }
              if a.runs > 0 { Capsule().fill(H.run) }
            }
          }
        }
        .frame(height: 6)
        HStack {
          legend(H.strength, "\(a.lifts) lift\(a.lifts == 1 ? "" : "s")")
          Spacer()
          legend(H.run, "\(a.runs) run\(a.runs == 1 ? "" : "s")")
        }
      }
    } else {
      EmptyState()
    }
  }

  func column(_ value: String, _ unit: String, _ label: String, _ diff: Double, _ diffText: String) -> some View {
    VStack(alignment: .leading, spacing: 3) {
      HStack(alignment: .firstTextBaseline, spacing: 1) {
        Text(value).font(.system(size: 22, weight: .bold)).foregroundColor(H.text).lineLimit(1).minimumScaleFactor(0.6)
        Text(unit).font(.system(size: 11, weight: .medium)).foregroundColor(H.muted)
      }
      Text(label).font(.system(size: 11)).foregroundColor(H.muted)
      Text(diff == 0 ? "same" : "\(diff > 0 ? "▲" : "▼") \(diffText)")
        .font(.system(size: 11, weight: .semibold))
        .foregroundColor(diff > 0 ? H.strength : H.muted)
        .lineLimit(1)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }

  func legend(_ color: Color, _ text: String) -> some View {
    HStack(spacing: 4) {
      Circle().fill(color).frame(width: 6, height: 6)
      Text(text).font(.system(size: 11)).foregroundColor(H.subtle)
    }
  }
}

// MARK: - Streak (small)

struct StreakView: View {
  let data: HyvoData?
  var body: some View {
    if let d = data {
      // A full day missed since the app was last opened ends the streak.
      let cal = Calendar.current
      let gap = cal.dateComponents([.day], from: cal.startOfDay(for: Date(timeIntervalSince1970: d.streakDay)), to: cal.startOfDay(for: Date())).day ?? 0
      let count = gap <= 1 ? d.streakCount : 0
      VStack(alignment: .leading, spacing: 2) {
        Image(systemName: "flame.fill").font(.system(size: 30)).foregroundColor(H.flame)
        Spacer(minLength: 0)
        Text("Streak").font(.system(size: 14, weight: .medium)).foregroundColor(H.muted)
        Text("\(count)").font(.system(size: 40, weight: .bold)).foregroundColor(H.text).lineLimit(1).minimumScaleFactor(0.6)
        Text(count == 1 ? "day" : "days").font(.system(size: 20, weight: .bold)).foregroundColor(H.text)
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    } else {
      EmptyState()
    }
  }
}

// MARK: - Quick start (small + medium)

struct QuickStartView: View {
  let data: HyvoData?
  @Environment(\.widgetFamily) var family

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      Text("Quick start").font(.system(size: 12, weight: .semibold)).foregroundColor(H.muted)
      HStack(spacing: 8) {
        // A small widget has a single tap target (today's training); medium has one per button.
        if family == .systemSmall {
          tile("Lift", "dumbbell.fill", H.strength)
          tile("Run", "figure.run", H.run)
        } else {
          Link(destination: URL(string: "hyvo://lift")!) { tile("Lift", "dumbbell.fill", H.strength) }
          Link(destination: URL(string: "hyvo://run")!) { tile("Run", "figure.run", H.run) }
        }
      }
      if let d = data, !d.todayTitle.isEmpty {
        HStack(spacing: 5) {
          Circle().fill(d.todayKind == "run" ? H.run : d.todayKind == "lift" ? H.strength : H.subtle).frame(width: 6, height: 6)
          Text("Today · \(d.todayTitle)").font(.system(size: 11)).foregroundColor(H.subtle).lineLimit(1)
        }
      }
    }
    .widgetURL(URL(string: data?.todayKind == "run" ? "hyvo://run" : "hyvo://lift"))
  }

  func tile(_ label: String, _ icon: String, _ color: Color) -> some View {
    VStack(spacing: 6) {
      Image(systemName: icon).font(.system(size: 16, weight: .semibold)).foregroundColor(Color(hex: 0x0A0A0B))
        .frame(width: 36, height: 36).background(Circle().fill(color))
      Text(label).font(.system(size: 11, weight: .semibold)).foregroundColor(H.text)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .background(RoundedRectangle(cornerRadius: 16).fill(color.opacity(0.15)))
  }
}

// MARK: - Widgets

struct SnapshotWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "HyvoSnapshot", provider: Provider()) { e in
      SnapshotView(data: e.data).widgetURL(URL(string: "hyvo://stats")).containerBackground(H.bg, for: .widget)
    }
    .configurationDisplayName("Weekly snapshot")
    .description("This week compared with last week.")
    .supportedFamilies([.systemMedium])
  }
}

struct StreakWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "HyvoStreak", provider: Provider()) { e in
      StreakView(data: e.data).widgetURL(URL(string: "hyvo://home")).containerBackground(H.bg, for: .widget)
    }
    .configurationDisplayName("Streak")
    .description("Days in a row you've opened Hyvo.")
    .supportedFamilies([.systemSmall])
  }
}

struct QuickStartWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "HyvoQuickStart", provider: Provider()) { e in
      QuickStartView(data: e.data).containerBackground(H.bg, for: .widget)
    }
    .configurationDisplayName("Quick start")
    .description("Jump straight into a lift or a run.")
    .supportedFamilies([.systemSmall, .systemMedium])
  }
}

struct Last7Widget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "HyvoLast7", provider: Provider()) { e in
      Last7View(data: e.data).widgetURL(URL(string: "hyvo://calendar")).containerBackground(H.bg, for: .widget)
    }
    .configurationDisplayName("Last 7 days")
    .description("Days you trained this past week.")
    .supportedFamilies([.systemMedium])
  }
}

struct MonthWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "HyvoMonth", provider: Provider()) { e in
      MonthView(data: e.data).widgetURL(URL(string: "hyvo://calendar")).containerBackground(H.bg, for: .widget)
    }
    .configurationDisplayName("Month")
    .description("This month's workouts and runs.")
    .supportedFamilies([.systemSmall])
  }
}

struct FoodSmallWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "HyvoFoodSmall", provider: Provider()) { e in
      FoodSmallView(data: e.data).widgetURL(URL(string: "hyvo://fuel")).containerBackground(H.bg, for: .widget)
    }
    .configurationDisplayName("Calories left")
    .description("Calories left today.")
    .supportedFamilies([.systemSmall])
  }
}

struct FoodMediumWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "HyvoFoodMedium", provider: Provider()) { e in
      FoodMediumView(data: e.data).widgetURL(URL(string: "hyvo://fuel")).containerBackground(H.bg, for: .widget)
    }
    .configurationDisplayName("Food today")
    .description("Calories, macros and water today.")
    .supportedFamilies([.systemMedium])
  }
}

struct StatsSmallWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "HyvoStatsSmall", provider: Provider()) { e in
      StatsSmallView(data: e.data).widgetURL(URL(string: "hyvo://stats")).containerBackground(H.bg, for: .widget)
    }
    .configurationDisplayName("This week")
    .description("Sessions done this week.")
    .supportedFamilies([.systemSmall])
  }
}

struct StatsMediumWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "HyvoStatsMedium", provider: Provider()) { e in
      StatsMediumView(data: e.data).widgetURL(URL(string: "hyvo://stats")).containerBackground(H.bg, for: .widget)
    }
    .configurationDisplayName("Stats")
    .description("Training volume and health this week.")
    .supportedFamilies([.systemMedium])
  }
}

@main
struct HyvoWidgetBundle: WidgetBundle {
  var body: some Widget {
    Last7Widget()
    MonthWidget()
    FoodSmallWidget()
    FoodMediumWidget()
    StatsSmallWidget()
    StatsMediumWidget()
    SnapshotWidget()
    StreakWidget()
    QuickStartWidget()
  }
}
