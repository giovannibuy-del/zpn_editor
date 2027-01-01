import AppKit
import WebKit

let appName = "Cutter-Steuerung PN"

final class App: NSObject, NSApplicationDelegate, NSWindowDelegate, WKScriptMessageHandler, WKUIDelegate, WKNavigationDelegate {
    var fenster: NSWindow!, web: WKWebView!, seriell: Seriell?, anlauf = 0
    var aktivitaet: NSObjectProtocol?, klick: NSEvent?
    lazy var ordner: URL = {
        #if TEST
        let u = URL(fileURLWithPath: ProcessInfo.processInfo.environment["CUTTER_DATEN"]!)
        #else
        let u = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent(appName)
        #endif
        try? FileManager.default.createDirectory(at: u, withIntermediateDirectories: true)
        return u
    }()
    var datei: URL { ordner.appendingPathComponent("daten.json") }

    func applicationDidFinishLaunching(_ n: Notification) {
        menue()
        let k = WKWebViewConfiguration()
        k.userContentController.add(self, name: "host")
        k.preferences.inactiveSchedulingPolicy = .none // Auftrag läuft auch bei verdecktem Fenster ungebremst weiter
        // Sonst laufen Zeitgeber bei verdecktem oder minimiertem Fenster nur noch einmal pro Sekunde und der Auftrag stockt (geprüft in tests/verdeckt.js)
        for n in ["hiddenPageDOMTimerThrottlingEnabled", "pageVisibilityBasedProcessSuppressionEnabled"] where k.preferences.responds(to: NSSelectorFromString("_set" + n.prefix(1).uppercased() + n.dropFirst() + ":")) { k.preferences.setValue(false, forKey: n) }
        k.websiteDataStore = .nonPersistent()
        gespeichertesEinsetzen(k.userContentController)
        fenster = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1360, height: 860), styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView], backing: .buffered, defer: false)
        fenster.title = appName; fenster.titleVisibility = .hidden; fenster.titlebarAppearsTransparent = true
        fenster.minSize = NSSize(width: 900, height: 600); fenster.isReleasedWhenClosed = false; fenster.delegate = self
        fenster.tabbingMode = .disallowed
        web = WKWebView(frame: fenster.contentView!.bounds, configuration: k)
        web.autoresizingMask = [.width, .height]; web.uiDelegate = self; web.navigationDelegate = self
        fenster.contentView!.addSubview(web)
        fenster.center(); fenster.setFrameAutosaveName("Hauptfenster")
        laden()
        NSEvent.addLocalMonitorForEvents(matching: .leftMouseDown) { [weak self] e in self?.klick = e; return e }
        fenster.makeKeyAndOrderFront(nil); ampel(); NSApp.activate()
        #if TEST
        testStarten()
        #endif
    }

    func gespeichertesEinsetzen(_ c: WKUserContentController) {
        c.removeAllUserScripts()
        guard let t = try? String(contentsOf: datei, encoding: .utf8) else { return }
        c.addUserScript(WKUserScript(source: "window.__stored=\(js(t));", injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }
    func laden() { let u = Bundle.main.url(forResource: "Cutter-Steuerung", withExtension: "html")!; web.loadFileURL(u, allowingReadAccessTo: u) }
    func js(_ v: Any) -> String { String(data: try! JSONSerialization.data(withJSONObject: v, options: .fragmentsAllowed), encoding: .utf8)! }

    // Fensterknöpfe auf die Mitte der Kopfleiste setzen
    func ampel() {
        guard !fenster.styleMask.contains(.fullScreen), let s = fenster.standardWindowButton(.closeButton), let leiste = s.superview, let halter = leiste.superview else { return }
        halter.frame = NSRect(x: 0, y: fenster.frame.height - 64, width: fenster.frame.width, height: 64)
        leiste.frame = halter.bounds
        for (i, b) in [NSWindow.ButtonType.closeButton, .miniaturizeButton, .zoomButton].enumerated() {
            if let k = fenster.standardWindowButton(b) { k.setFrameOrigin(NSPoint(x: 20 + CGFloat(i) * 22, y: (64 - k.frame.height) / 2)) }
        }
    }
    func windowDidResize(_ n: Notification) { ampel() }
    func windowDidExitFullScreen(_ n: Notification) { ampel() }
    func windowDidBecomeKey(_ n: Notification) { ampel() }

    // MARK: Befehle aus der Oberfläche
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard let t = m.body as? String, let d = t.data(using: .utf8), let a = try? JSONSerialization.jsonObject(with: d) as? [String: Any], let id = a["id"] as? Int, let cmd = a["cmd"] as? String else { return }
        func ok(_ v: Any = true) { antwort(id, true, v) }
        func fehler(_ s: String) { antwort(id, false, s) }
        switch cmd {
        case "ports": ok(Seriell.anschluesse())
        case "open":
            seriell?.beenden(); seriell = nil; anlauf += 1
            do {
                let s = try Seriell(port: a["port"] as? String ?? "", baud: a["baud"] as? Int ?? 19200, bits: a["bits"] as? Int ?? 8, paritaet: a["parity"] as? String ?? "N", stopp: a["stop"] as? Int ?? 1, handshake: a["flow"] as? String ?? "hardware")
                uebernehmen(s); ok()
            } catch { fehler(error.localizedDescription) }
        case "opennet":
            seriell?.beenden(); seriell = nil; anlauf += 1
            let nr = anlauf, host = a["host"] as? String ?? "", tcp = a["tcp"] as? Int ?? 2323, baud = a["baud"] as? Int ?? 19200, flow = a["flow"] as? String ?? "hardware"
            let format = "\(a["bits"] as? Int ?? 8)\(a["parity"] as? String ?? "N")\(a["stop"] as? Int ?? 1)"
            DispatchQueue.global(qos: .userInitiated).async {
                let r = Result { try Seriell(host: host, tcp: tcp, baud: baud, format: format, handshake: flow) }
                DispatchQueue.main.async { [self] in
                    switch r {
                    case .success(let s): if nr == anlauf { uebernehmen(s); ok() } else { s.beenden(); fehler("Verbindung unterbrochen") }
                    case .failure(let e): fehler(e.localizedDescription)
                    }
                }
            }
        case "signal": seriell?.leitungen(dtr: a["dtr"] as? Bool ?? false, rts: a["rts"] as? Bool ?? false); ok()
        case "baud":
            do { try seriell?.baudrate(a["baud"] as? Int ?? 115200); ok() } catch { fehler(error.localizedDescription) }
        case "write":
            guard let s = seriell, let b = Data(base64Encoded: a["data"] as? String ?? ""), !b.isEmpty else { fehler("Keine Verbindung"); return }
            s.schreiben(b) { e in DispatchQueue.main.async { if let e { fehler(e.localizedDescription) } else { ok() } } }
        case "close": seriell?.beenden(); seriell = nil; anlauf += 1; ok()
        case "store":
            do { try Data((a["text"] as? String ?? "").utf8).write(to: datei, options: .atomic); ok() } catch { fehler(error.localizedDescription) }
        case "save":
            let p = NSSavePanel(); p.nameFieldStringValue = a["name"] as? String ?? "Projekt.json"; p.canCreateDirectories = true
            p.beginSheetModal(for: fenster) { r in
                guard r == .OK, let u = p.url else { ok(false); return }
                do { try Data((a["text"] as? String ?? "").utf8).write(to: u, options: .atomic); ok() } catch { fehler("Speichern fehlgeschlagen: \(error.localizedDescription)") }
            }
        case "busy": beschaeftigt(a["on"] as? Bool ?? false); ok()
        case "drag": if let k = klick, NSEvent.pressedMouseButtons & 1 == 1 { fenster.performDrag(with: k) }; ok()
        case "zoom": fenster.performZoom(nil); ok()
        default: fehler("Unbekannter Befehl \(cmd)")
        }
    }
    func uebernehmen(_ s: Seriell) {
        s.empfangen = { [weak self, weak s] d in DispatchQueue.main.async { if let self, self.seriell === s { self.ereignis("data", d.base64EncodedString()) } } }
        s.verloren = { [weak self, weak s] in DispatchQueue.main.async { if let self, self.seriell === s { self.seriell = nil; self.ereignis("lost", true) } } }
        seriell = s
    }
    func antwort(_ id: Int, _ gut: Bool, _ v: Any) { web.evaluateJavaScript("__host.reply(\(id),\(gut),\(js(v)))", completionHandler: nil) }
    func ereignis(_ t: String, _ v: Any) { web.evaluateJavaScript("__host.event(\(js(t)),\(js(v)))", completionHandler: nil) }
    func beschaeftigt(_ an: Bool) {
        if an, aktivitaet == nil { aktivitaet = ProcessInfo.processInfo.beginActivity(options: [.userInitiated, .idleSystemSleepDisabled], reason: "Schneidauftrag läuft") }
        if !an, let x = aktivitaet { ProcessInfo.processInfo.endActivity(x); aktivitaet = nil }
    }

    // MARK: Fenster schliessen und beenden
    func darfBeenden() -> Bool {
        guard aktivitaet != nil else { return true }
        let a = NSAlert(); a.alertStyle = .warning; a.messageText = "Es läuft noch ein Schneidauftrag."
        a.informativeText = "Beim Beenden wird die Übertragung abgebrochen. Bereits übertragene Blöcke führt die Maschine noch aus, das Werkzeug kann danach unten stehen bleiben. Besser zuerst «Stopp» drücken."
        a.addButton(withTitle: "Weiterarbeiten"); a.addButton(withTitle: "Trotzdem beenden")
        return a.runModal() == .alertSecondButtonReturn
    }
    func windowShouldClose(_ s: NSWindow) -> Bool { NSApp.terminate(nil); return false }
    func applicationShouldTerminate(_ s: NSApplication) -> NSApplication.TerminateReply {
        guard darfBeenden() else { return .terminateCancel }
        // letzte Änderungen sichern, dann beenden
        web.evaluateJavaScript("JSON.stringify(pack())") { [self] r, _ in
            if let t = r as? String { try? Data(t.utf8).write(to: datei, options: .atomic) }
            seriell?.beenden(); NSApp.reply(toApplicationShouldTerminate: true)
        }
        return .terminateLater
    }

    // MARK: WebView
    func webView(_ w: WKWebView, runOpenPanelWith p: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo, completionHandler h: @escaping ([URL]?) -> Void) {
        let o = NSOpenPanel(); o.allowsMultipleSelection = p.allowsMultipleSelection
        o.beginSheetModal(for: fenster) { h($0 == .OK ? o.urls : nil) }
    }
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler h: @escaping (WKNavigationActionPolicy) -> Void) { h(a.request.url?.isFileURL == true ? .allow : .cancel) }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) {
        let lief = aktivitaet != nil
        seriell?.beenden(); seriell = nil; beschaeftigt(false)
        gespeichertesEinsetzen(web.configuration.userContentController); laden()
        let a = NSAlert(); a.messageText = "Die Oberfläche wurde neu gestartet."
        a.informativeText = lief ? "Der laufende Auftrag wurde abgebrochen und die Verbindung getrennt. Bitte den Zustand der Maschine prüfen." : "Die Verbindung zur Maschine wurde getrennt."
        a.runModal()
    }

    func menue() {
        let haupt = NSMenu()
        func unter(_ t: String, _ e: [(String, Selector?, String)]) {
            let i = NSMenuItem(), m = NSMenu(title: t); haupt.addItem(i); i.submenu = m
            for (n, s, k) in e { if n == "-" { m.addItem(.separator()) } else { m.addItem(withTitle: n, action: s, keyEquivalent: k) } }
        }
        unter(appName, [("Über \(appName)", #selector(NSApplication.orderFrontStandardAboutPanel(_:)), ""), ("-", nil, ""), ("\(appName) ausblenden", #selector(NSApplication.hide(_:)), "h"), ("-", nil, ""), ("\(appName) beenden", #selector(NSApplication.terminate(_:)), "q")])
        // Rückgängig (⌘Z) übernimmt die Zeichenfläche selbst
        unter("Bearbeiten", [("Ausschneiden", #selector(NSText.cut(_:)), "x"), ("Kopieren", #selector(NSText.copy(_:)), "c"), ("Einsetzen", #selector(NSText.paste(_:)), "v")])
        unter("Fenster", [("Im Dock ablegen", #selector(NSWindow.performMiniaturize(_:)), "m"), ("Zoomen", #selector(NSWindow.performZoom(_:)), ""), ("Schliessen", #selector(NSWindow.performClose(_:)), "w")])
        NSApp.mainMenu = haupt
    }

    #if TEST
    func testStarten() {
        let u = ProcessInfo.processInfo.environment
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [self] in
            if web.isLoading { return testStarten() }
            if u["CUTTER_DUNKEL"] != nil { NSApp.appearance = NSAppearance(named: .darkAqua) }
            let rahmen = fenster.contentView!.superview!
            for x in [30.0, 300, 680, 1270] { print("KLICK", x, type(of: rahmen.hitTest(NSPoint(x: x, y: rahmen.frame.height - 32)) ?? rahmen)) }
            print("KNOPF", fenster.standardWindowButton(.closeButton)!.convert(fenster.standardWindowButton(.closeButton)!.bounds, to: nil), "HOEHE", rahmen.frame.height)
            if u["CUTTER_MINI"] != nil { fenster.miniaturize(nil) }
            let skript = try! String(contentsOfFile: u["CUTTER_SKRIPT"]!, encoding: .utf8)
            web.callAsyncJavaScript(skript, arguments: ["port": u["CUTTER_PORT"] ?? ""], in: nil, in: .page) { r in
                switch r { case .success(let v): print("ERGEBNIS", v); case .failure(let e): print("FEHLER", (e as NSError).userInfo) }
                self.web.takeSnapshot(with: nil) { b, _ in
                    if let b, let t = b.tiffRepresentation, let p = NSBitmapImageRep(data: t)?.representation(using: .png, properties: [:]) { try? p.write(to: URL(fileURLWithPath: u["CUTTER_BILD"]!)) }
                    fflush(stdout); NSApp.terminate(nil)
                }
            }
        }
    }
    #endif
}

let app = NSApplication.shared
let delegierter = App()
app.delegate = delegierter
app.setActivationPolicy(.regular)
app.run()
