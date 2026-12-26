import AppKit
// Zeichnet das App-Symbol: swift icon.swift ziel.iconset
let ziel = CommandLine.arguments[1]
try FileManager.default.createDirectory(atPath: ziel, withIntermediateDirectories: true)
func bild(_ px: Int) -> Data {
    let r = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: px, pixelsHigh: px, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: r)
    let t = NSAffineTransform(); t.scale(by: CGFloat(px) / 1024); t.concat()
    let platte = NSBezierPath(roundedRect: NSRect(x: 100, y: 100, width: 824, height: 824), xRadius: 185, yRadius: 185)
    NSGradient(colors: [NSColor(red: 0.05, green: 0.20, blue: 0.27, alpha: 1), NSColor(red: 0.16, green: 0.50, blue: 0.58, alpha: 1)])!.draw(in: platte, angle: 90)
    let p = NSBezierPath(); p.lineWidth = 34; p.lineCapStyle = .round; p.lineJoinStyle = .round
    p.move(to: NSPoint(x: 250, y: 330)); p.line(to: NSPoint(x: 250, y: 640)); p.curve(to: NSPoint(x: 400, y: 640), controlPoint1: NSPoint(x: 250, y: 760), controlPoint2: NSPoint(x: 400, y: 760)); p.line(to: NSPoint(x: 400, y: 330)); p.line(to: NSPoint(x: 560, y: 330))
    NSColor(red: 1, green: 0.82, blue: 0.25, alpha: 1).setStroke(); p.stroke()
    p.removeAllPoints(); p.setLineDash([10, 62], count: 2, phase: 0); p.move(to: NSPoint(x: 640, y: 330)); p.line(to: NSPoint(x: 800, y: 330)); NSColor(white: 1, alpha: 0.85).setStroke(); p.stroke()
    let k = NSBezierPath(); k.move(to: NSPoint(x: 566, y: 332)); k.line(to: NSPoint(x: 566, y: 560)); k.line(to: NSPoint(x: 600, y: 800)); k.line(to: NSPoint(x: 740, y: 800)); k.line(to: NSPoint(x: 740, y: 520)); k.close()
    NSGradient(colors: [NSColor(white: 1, alpha: 0.98), NSColor(white: 1, alpha: 0.55)])!.draw(in: k, angle: -60)
    NSColor(white: 1, alpha: 0.35).setStroke(); let rand = NSBezierPath(roundedRect: NSRect(x: 106, y: 106, width: 812, height: 812), xRadius: 180, yRadius: 180); rand.lineWidth = 8; rand.stroke()
    return r.representation(using: .png, properties: [:])!
}
for (g, n) in [(16, "16x16"), (32, "16x16@2x"), (32, "32x32"), (64, "32x32@2x"), (128, "128x128"), (256, "128x128@2x"), (256, "256x256"), (512, "256x256@2x"), (512, "512x512"), (1024, "512x512@2x")] {
    try bild(g).write(to: URL(fileURLWithPath: "\(ziel)/icon_\(n).png"))
}
