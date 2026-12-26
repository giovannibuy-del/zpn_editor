import Foundation
import Darwin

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
            if handshake == "software" { t.c_iflag |= tcflag_t(IXON | IXOFF) } else { t.c_cflag |= tcflag_t(CCTS_OFLOW | CRTS_IFLOW) }
            guard cfsetspeed(&t, speed_t(baud)) == 0, tcsetattr(fd, TCSANOW, &t) == 0 else { throw Fehler(text: "Der Anschluss unterstützt \(baud) Baud mit diesem Datenformat nicht.") }
            var p: [Int32] = [0, 0]
            guard pipe(&p) == 0 else { throw Fehler(text: "Interner Fehler beim Öffnen.") }
            weckLesen = p[0]; weckSchreiben = p[1]
            _ = fcntl(weckLesen, F_SETFL, O_NONBLOCK); _ = fcntl(weckSchreiben, F_SETFL, O_NONBLOCK)
            tcflush(fd, TCIOFLUSH)
        } catch { Darwin.close(fd); throw error }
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
