import XCTest
final class Film: XCTestCase {
  let out = "/tmp/out", board = XCUIApplication(bundleIdentifier: "com.apple.springboard"), safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  override func setUp() { continueAfterFailure = true }
  func shot(_ name: String) { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "\(out)/shot-\(name).png")) }
  func tree(_ name: String, _ app: XCUIApplication) { try? app.debugDescription.write(toFile: "\(out)/tree-\(name).txt", atomically: true, encoding: .utf8) }
  func mark(_ name: String) { let line = "\(Date().timeIntervalSince1970) \(name)\n"; if let h = FileHandle(forWritingAtPath: "\(out)/marks.txt") { h.seekToEndOfFile(); h.write(line.data(using: .utf8)!); h.closeFile() } }
  func first(_ app: XCUIApplication, _ names: [String], _ wait: TimeInterval = 6) -> XCUIElement? {
    let end = Date().addingTimeInterval(wait)
    repeat { for n in names { for q in [app.buttons, app.cells, app.staticTexts, app.otherElements] { let e = q.matching(NSPredicate(format: "label ==[c] %@ OR identifier == %@", n, n)).firstMatch; if e.exists && e.isHittable { return e } } }; usleep(300_000) } while Date() < end
    return nil
  }
  func testAdd() {
    safari.launch(); sleep(3); shot("a-safari"); tree("a-safari", safari)
    for n in ["Continue", "Not Now", "Close"] { first(safari, [n], 1)?.tap() }
    safari.open(URL(string: "http://localhost:8080/")!); sleep(9); shot("b-page"); tree("b-page", safari)
    if let s = first(safari, ["ShareButton", "Share"], 3) { s.tap() }
    else { first(safari, ["MoreMenuButton", "More", "Page Menu", "PageFormatMenuButton"], 4)?.tap(); sleep(1); shot("c-more"); tree("c-more", safari); first(safari, ["ShareButton", "Share"], 4)?.tap() }
    sleep(3); shot("d-share"); tree("d-share", safari)
    for _ in 0..<6 { if let e = first(safari, ["Add to Home Screen"], 1.5) { e.tap(); break }; if let m = first(safari, ["View More", "More Options"], 1) { m.tap() } else { safari.swipeUp() }; sleep(1) }
    sleep(3); shot("e-add"); tree("e-add", safari); first(safari, ["Add"], 5)?.tap(); sleep(4); shot("f-added"); tree("f-board", board)
  }
  func open(_ name: String) {
    XCUIDevice.shared.press(.home); sleep(2); let icon = board.icons["Kosh"].firstMatch
    for _ in 0..<4 { if icon.exists && icon.isHittable { break }; board.swipeLeft(); sleep(1) }
    guard icon.exists else { shot("no-icon-\(name)"); tree("no-icon", board); XCTFail("no icon"); return }
    sleep(2); mark(name); icon.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap(); sleep(8); shot("open-\(name)")
  }
  func testFirst() { open("first") }
  func testAgain() { open("again") }
  func testBack() { open("back") }
  func testReboot() { open("reboot") }
  func testKilled() { open("killed") }
  /** Away from the app switcher with a swipe, as with a finger. */
  func swipeAway() {
    let c = { (x: Double, y: Double) in self.board.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y)) }
    XCUIDevice.shared.press(.home); sleep(2)
    c(0.5, 0.998).press(forDuration: 0.1, thenDragTo: c(0.5, 0.55), withVelocity: .slow, thenHoldForDuration: 1); sleep(2); shot("switcher"); tree("switcher", board)
    c(0.5, 0.5).press(forDuration: 0.05, thenDragTo: c(0.5, 0.02), withVelocity: .fast, thenHoldForDuration: 0); sleep(2); shot("switcher-after")
  }
  func testSwiped() { swipeAway(); open("swiped") }
}
