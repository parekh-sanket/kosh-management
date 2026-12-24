// Asks the iPhone app's own code (Swift) for its answers, so the web app can be held against them.
import CoreGraphics
import Foundation

@MainActor func run() throws {
    let out = URL(filePath: CommandLine.arguments[1]), months = Int(CommandLine.arguments[2])!
    let folder = FileManager.default.temporaryDirectory.appending(path: "parity-\(UUID())")
    defer { try? FileManager.default.removeItem(at: folder) }
    let cal = Calendar.current
    let made = cal.date(from: DateComponents(year: 2026, month: 12, day: 24, hour: 13, minute: 5))!
    let store = Store(url: folder.appending(path: "expenses.sqlite"))
    var snap = DemoData.snapshot(months: months, now: made)
    snap.budgets.append(Budget(paise: 80_000, period: .month, person: "me", categoryID: snap.categories[8].id))
    try store.restore(from: Store.encode(snap))
    store.arrange(Array(store.categories(for: "me").reversed()), for: "me")

    func ms(_ d: Date) -> Int { Int((d.timeIntervalSince1970 * 1000).rounded()) }
    func budget(_ b: Budget?) -> Any { b?.id.uuidString ?? "" }
    func change(_ c: Comparison.Change) -> [Any] { [c.id, c.now, c.before] }
    var answers: [[String: Any]] = []
    let nows = [made, cal.date(from: DateComponents(year: 2026, month: 12, day: 3, hour: 9))!, cal.date(from: DateComponents(year: 2026, month: 11, day: 30, hour: 23, minute: 30))!, cal.date(from: DateComponents(year: 2026, month: 10, day: 31, hour: 1))!]
    let cats: [UUID?] = [nil, snap.categories[0].id, snap.categories[5].id, snap.categories[10].id], people: [String?] = [nil, "me", "home", "wife"]
    for now in nows {
        for who in people {
            var a: [String: Any] = ["now": ms(now), "who": who ?? ""]
            let f = store.figures(for: who, now: now)
            a["figures"] = [f.today, f.week, f.month, f.lastMonth, f.year, f.average, f.biggest?.paise ?? 0, ms(f.weekRange.lowerBound)]
            a["overall"] = budget(store.overallBudget(for: who))
            a["warnings"] = store.warnings(for: who, at: 80, now: now).map { [$0.kind.rawValue, budget($0.budget), $0.categoryID?.uuidString ?? "", $0.person ?? "", $0.paise, $0.percent, $0.usual] as [Any] }
            a["ideas"] = store.budgetIdeas(for: who, now: now).map { [$0.category.id.uuidString, $0.paise] as [Any] }
            if let who {
                a["often"] = store.oftenUsed(4, for: who, now: now).map(\.id.uuidString)
                a["quick"] = store.quickCategoryID(for: who)!.uuidString
                a["categories"] = store.categories(for: who).map(\.id.uuidString)
            }
            a["choices"] = store.categoryChoices(for: who).map(\.id.uuidString)
            for (i, cat) in cats.enumerated() {
                for (j, back) in [0, 1, 4].enumerated() {
                    let month = BudgetPeriod.month.range(containing: cal.date(byAdding: .month, value: -back, to: BudgetPeriod.month.range(containing: now).lowerBound)!).lowerBound
                    let s = store.insights(month: month, person: who, categoryID: cat, now: now)!
                    a["insights \(i) \(j)"] = [s.months.map { [ms($0.start), $0.paise] }, s.parts.map { [$0.id.uuidString, $0.paise, $0.count] as [Any] }, s.days, s.total, s.previous] as [Any]
                    for (k, against) in [Against.last, .average(3), .average(6), .month(cal.date(byAdding: .month, value: -2, to: month)!)].enumerated() {
                        let c = store.comparison(month: month, against: against, person: who, categoryID: cat, now: now)!
                        a["comparison \(i) \(j) \(k)"] = [c.now, c.before, c.months, c.upTo ?? 0, c.categories.map(change), c.people.map(change), c.days, c.usualDays, c.weekdays] as [Any]
                    }
                    let range = BudgetPeriod.month.range(containing: month), q = ExpenseQuery(range: range, person: who, categoryID: cat)
                    a["bars \(i) \(j)"] = store.bars(ExpenseQuery(person: who, categoryID: cat), in: range, by: .day)
                    a["year \(i) \(j)"] = store.bars(ExpenseQuery(person: who, categoryID: cat), in: BudgetPeriod.year.range(containing: month), by: .month)
                    a["noteTotals \(i) \(j)"] = store.noteTotals(q).map { [$0.note, $0.paise] as [Any] }
                    a["page \(i) \(j)"] = store.expenses(q, limit: 40).map(\.id.uuidString)
                }
                for (j, price) in [0, 50_000, 700_000, 9_000_000].enumerated() {
                    let b = store.buying(price, cat, for: who, now: now)
                    a["buying \(i) \(j)"] = [b.budgets.map { [budget($0.budget), $0.left, $0.after, $0.daysLeft, $0.usual > 0 ? $0.usualDay : 0, $0.aDay, $0.slow] as [Any] }, b.people.map { [$0.person.id, $0.after] as [Any] }, b.most ?? 0, "\(b.answer)", budget(b.decides?.budget)] as [Any]
                }
            }
            answers.append(a)
        }
        var a: [String: Any] = ["now": ms(now), "who": "budgets"]
        for (i, b) in store.data.budgets.enumerated() {
            let p = store.pace(b, now: now), u = store.usual(for: b, now: now)
            a["budget \(i)"] = [p.soFar, p.days, p.expected, p.projected, p.daysLeft, p.aDay, "\(p.state)", u?.last ?? 0, u?.average ?? 0, store.pastMonths(for: b, now: now).map { [ms($0.start), $0.paise] }] as [Any]
        }
        answers.append(a)
    }
    var words: [String: Any] = [:]
    for c in snap.categories { for t in ["", "a", "M", "in", "o", "gift", "Swig"] {
        words["\(c.id.uuidString) \(t)"] = store.notes(for: c.id, containing: t).map { [$0.text, $0.other?.uuidString ?? ""] }
    } }
    let icons = Dictionary(uniqueKeysWithValues: ["petrol", "bank", "Grocery", "chai", "dcotor", "electrcity", "kids school", "online banking", "gym", "movie tickets", "qqqq", "Bills", "water"].map { ($0, IconSearch.find($0)) })
    let monies = [0, 5, 100, 9_950, 99_900, 100_000, 1_234_567, 9_994_900, 9_995_000, 12_500_000, 999_499_999, 123_456_789_012].map { [$0, Money.text($0), Money.whole($0), Money.short($0), Money.forecast($0, spent: 1_234)] as [Any] }
    let cuts = ["Dinner with everyone from the office", "Swiggy", "Averyveryverylongsinglewordhere", "Lunch, dinner and more things"].map { [$0, $0.shortened(to: 20)] }
    let all: [String: Any] = ["backup": String(data: try store.backupData(), encoding: .utf8)!, "answers": answers, "notes": words, "icons": icons, "money": monies, "cuts": cuts, "csv": store.csv()]
    try JSONSerialization.data(withJSONObject: all).write(to: out)
    print(store.summary(.init()).count, "expenses")
}
try MainActor.assumeIsolated { try run() }
