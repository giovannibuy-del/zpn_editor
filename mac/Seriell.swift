import Foundation
import Darwin

private let IOSSIOSPEED: UInt = 0x8008_5402 // beliebige Baudrate, auch über 230400

/// Serielle Schnittstelle. Ein einzelner Thread besitzt den Dateideskriptor und erledigt Lesen und Schreiben,
/// dadurch kann ein von der Maschine angehaltener Sendevorgang (CTS/XOFF) jederzeit abgebrochen werden.
final class Seriell {
    struct Fehler: LocalizedError { let text: String; var errorDescription: String? { text } }
    typealias Antwort = (Error?) -> Void
    var empfangen: (Data) -> Void = { _ in }
    var verloren: () -> Void = {}

    private var fd: Int32 = -1, weckLesen: Int32 = -1, weckSchreiben: Int32 = -1
    private let sperre = NSLock()
    private var warten: [(daten: Data, fertig: Antwort)] = []
    private var schliessen = false
    private let beendet = DispatchSemaphore(value: 0)

    static func anschluesse() -> [String] {
        let alle = (try? FileManager.default.contentsOfDirectory(atPath: "/dev")) ?? []
        return alle.filter { $0.hasPrefix("cu.") && !$0.contains("Bluetooth-Incoming") && $0 != "cu.debug-console" && $0 != "cu.wlan-debug" }.sorted().map { "/dev/" + $0 }
    }

    init(port: String, baud: Int, bits: Int, paritaet: String, stopp: Int, handshake: String) throws {
        fd = Darwin.open(port, O_RDWR | O_NOCTTY | O_NONBLOCK)
        guard fd >= 0 else {
            throw Fehler(text: errno == EBUSY ? "Der Anschluss wird bereits von einem anderen Programm verwendet." : "Der Anschluss \(port) lässt sich nicht öffnen: \(String(cString: strerror(errno)))")
        }
        do {
            guard ioctl(fd, TIOCEXCL) == 0 else { throw Fehler(text: "Der Anschluss lässt sich nicht exklusiv öffnen.") }
            var t = termios()
            guard tcgetattr(fd, &t) == 0 else { throw Fehler(text: "\(port) ist keine serielle Schnittstelle.") }
            cfmakeraw(&t)
            t.c_cflag |= tcflag_t(CLOCAL | CREAD)
            t.c_cflag &= ~tcflag_t(CSIZE | PARENB | PARODD | CSTOPB | CCTS_OFLOW | CRTS_IFLOW)
            t.c_cflag |= tcflag_t(bits == 7 ? CS7 : CS8)
            if paritaet == "E" { t.c_cflag |= tcflag_t(PARENB) }
            if paritaet == "O" { t.c_cflag |= tcflag_t(PARENB | PARODD) }
            if stopp == 2 { t.c_cflag |= tcflag_t(CSTOPB) }
            t.c_iflag &= ~tcflag_t(IXON | IXOFF | IXANY)
            if handshake == "software" { t.c_iflag |= tcflag_t(IXON | IXOFF) } else if handshake != "none" { t.c_cflag |= tcflag_t(CCTS_OFLOW | CRTS_IFLOW) }
            guard cfsetspeed(&t, speed_t(baud)) == 0, tcsetattr(fd, TCSANOW, &t) == 0 else { throw Fehler(text: "Der Anschluss unterstützt \(baud) Baud mit diesem Datenformat nicht.") }
            try weckerAnlegen()
            tcflush(fd, TCIOFLUSH)
        } catch { Darwin.close(fd); throw error }
        starten()
    }

    /// ESP32-Bridge im Netzwerk. Blockiert bis zu einige Sekunden, deshalb nicht im Hauptthread aufrufen.
    init(host: String, tcp: Int, baud: Int, format: String, handshake: String) throws {
        var wunsch = addrinfo(), liste: UnsafeMutablePointer<addrinfo>?
        wunsch.ai_family = AF_INET; wunsch.ai_socktype = SOCK_STREAM
        guard getaddrinfo(host, String(tcp), &wunsch, &liste) == 0, let ziel = liste else { throw Fehler(text: "Die Adresse \(host) wurde nicht gefunden.") }
        defer { freeaddrinfo(liste) }
        fd = socket(AF_INET, SOCK_STREAM, 0)
        guard fd >= 0 else { throw Fehler(text: "Interner Fehler beim Öffnen.") }
        do {
            func opt(_ ebene: Int32, _ name: Int32, _ wert: Int32) { var w = wert; setsockopt(fd, ebene, name, &w, socklen_t(MemoryLayout<Int32>.size)) }
            opt(SOL_SOCKET, SO_NOSIGPIPE, 1); opt(IPPROTO_TCP, TCP_NODELAY, 1)
            opt(SOL_SOCKET, SO_KEEPALIVE, 1); opt(IPPROTO_TCP, TCP_KEEPALIVE, 4); opt(IPPROTO_TCP, TCP_KEEPINTVL, 2); opt(IPPROTO_TCP, TCP_KEEPCNT, 3)
            opt(IPPROTO_TCP, TCP_RXT_CONNDROPTIME, 10) // Funkabbruch auch bei unbestätigten Daten nach rund 10 s melden
            _ = fcntl(fd, F_SETFL, O_NONBLOCK)
            var grund: Int32 = 0
            if connect(fd, ziel.pointee.ai_addr, ziel.pointee.ai_addrlen) != 0 {
                grund = errno
                if grund == EINPROGRESS {
                    var p = pollfd(fd: fd, events: Int16(POLLOUT), revents: 0), l = socklen_t(MemoryLayout<Int32>.size)
                    grund = poll(&p, 1, 5000) > 0 ? 0 : ETIMEDOUT
                    if grund == 0 { getsockopt(fd, SOL_SOCKET, SO_ERROR, &grund, &l) }
                }
            }
            if grund == ECONNREFUSED { throw Fehler(text: "Unter \(host) läuft keine ESP32-Bridge. IP-Adresse prüfen.") }
            if grund != 0 { throw Fehler(text: "Die ESP32-Bridge unter \(host) ist nicht erreichbar. Strom, WLAN und IP-Adresse prüfen. Falls macOS nachgefragt hat: Systemeinstellungen, Datenschutz & Sicherheit, Lokales Netzwerk, dort diese App erlauben und nochmals verbinden.") }
            let gruss = Array("ZPN1 \(baud) \(format) \(handshake)\n".utf8)
            guard Darwin.write(fd, gruss, gruss.count) == gruss.count else { throw Fehler(text: "Verbindung unterbrochen") }
            var zeile = "", b: UInt8 = 0; let ende = Date().addingTimeInterval(5)
            while !zeile.hasSuffix("\n"), zeile.count < 80, Date() < ende {
                var p = pollfd(fd: fd, events: Int16(POLLIN), revents: 0)
                if poll(&p, 1, 200) <= 0 { continue }
                let n = Darwin.read(fd, &b, 1)
                if n == 1 { zeile.append(Character(UnicodeScalar(b))) } else if n == 0 || (errno != EAGAIN && errno != EINTR) { break }
            }
            if zeile.hasPrefix("ZPN1 BELEGT") { throw Fehler(text: "Die ESP32-Bridge wird gerade von einem anderen Computer benutzt. Nach einem Verbindungsabbruch wird sie nach rund 10 Sekunden wieder frei.") }
            guard zeile.hasPrefix("ZPN1 OK") else { throw Fehler(text: "Unter \(host) antwortet keine passende ESP32-Bridge. IP-Adresse prüfen oder die Software neu aufspielen.") }
            try weckerAnlegen()
        } catch { Darwin.close(fd); throw error }
        starten()
    }

    private func weckerAnlegen() throws {
        var p: [Int32] = [0, 0]
        guard pipe(&p) == 0 else { throw Fehler(text: "Interner Fehler beim Öffnen.") }
        weckLesen = p[0]; weckSchreiben = p[1]
        _ = fcntl(weckLesen, F_SETFL, O_NONBLOCK); _ = fcntl(weckSchreiben, F_SETFL, O_NONBLOCK)
    }

    /// Steuerleitungen DTR und RTS gemeinsam setzen (ESP32 neu starten, Bootloader).
    func leitungen(dtr: Bool, rts: Bool) {
        var m: Int32 = 0
        _ = ioctl(fd, TIOCMGET, &m)
        m &= ~(TIOCM_DTR | TIOCM_RTS)
        if dtr { m |= TIOCM_DTR }
        if rts { m |= TIOCM_RTS }
        _ = ioctl(fd, TIOCMSET, &m)
    }
    func baudrate(_ n: Int) throws {
        tcdrain(fd)
        try Seriell.tempo(fd, n)
    }
    private static func tempo(_ fd: Int32, _ n: Int) throws {
        var t = termios()
        if tcgetattr(fd, &t) == 0, cfsetspeed(&t, speed_t(n)) == 0, tcsetattr(fd, TCSANOW, &t) == 0 { return }
        var s = speed_t(n)
        guard ioctl(fd, IOSSIOSPEED, &s) == 0 else { throw Fehler(text: "Der Anschluss unterstützt \(n) Baud nicht.") }
    }

    private func starten() {
        let th = Thread { [self] in schleife() }
        th.name = "Seriell"; th.qualityOfService = .userInitiated
        th.start()
    }

    func schreiben(_ d: Data, fertig: @escaping Antwort) {
        sperre.lock()
        if schliessen { sperre.unlock(); fertig(Fehler(text: "Verbindung unterbrochen")); return }
        warten.append((d, fertig)); wecken(); sperre.unlock()
    }

    /// Verwirft noch nicht gesendete Daten und schliesst den Anschluss.
    func beenden() {
        sperre.lock(); let schon = schliessen; schliessen = true; if !schon { wecken() }; sperre.unlock()
        if !schon { _ = beendet.wait(timeout: .now() + 2) }
    }

    private func wecken() { var b: UInt8 = 1; _ = Darwin.write(weckSchreiben, &b, 1) }

    private func schleife() {
        var puffer = [UInt8](repeating: 0, count: 4096), offen = 0, defekt = false
        while true {
            sperre.lock(); let ende = schliessen, stueck = warten.first; sperre.unlock()
            if ende { break }
            var p = [pollfd(fd: fd, events: Int16(POLLIN) | (stueck != nil ? Int16(POLLOUT) : 0), revents: 0), pollfd(fd: weckLesen, events: Int16(POLLIN), revents: 0)]
            if poll(&p, 2, 1000) < 0 { if errno == EINTR { continue }; defekt = true; break }
            if p[1].revents != 0 { while Darwin.read(weckLesen, &puffer, puffer.count) > 0 {} }
            if p[0].revents & Int16(POLLIN) != 0 {
                let n = Darwin.read(fd, &puffer, puffer.count)
                if n > 0 { empfangen(Data(puffer[0..<n])) } else if n == 0 || (errno != EAGAIN && errno != EINTR) { defekt = true; break }
            } else if p[0].revents & Int16(POLLHUP | POLLERR | POLLNVAL) != 0 { defekt = true; break }
            if p[0].revents & Int16(POLLOUT) != 0, let s = stueck {
                let n = s.daten.withUnsafeBytes { Darwin.write(fd, $0.baseAddress! + offen, s.daten.count - offen) }
                if n > 0 { offen += n } else if errno == EAGAIN { usleep(2000) } else if errno != EINTR { defekt = true; break }
                if offen >= s.daten.count { offen = 0; sperre.lock(); warten.removeFirst(); sperre.unlock(); s.fertig(nil) }
            }
        }
        sperre.lock(); schliessen = true; let rest = warten; warten = []; sperre.unlock()
        tcflush(fd, TCOFLUSH); Darwin.close(fd); Darwin.close(weckLesen); Darwin.close(weckSchreiben)
        for r in rest { r.fertig(Fehler(text: "Verbindung unterbrochen")) }
        beendet.signal()
        if defekt { verloren() }
    }
}
