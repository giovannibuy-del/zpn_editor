# Cutter-Steuerung PN

Software zum Bedienen eines Cutters der Zünd PN-Serie über RS232 (HP-GL), für macOS und Windows 11.

> Bisher nur mit Simulation und nachgebildeter Maschine getestet, **noch nie an einem echten Cutter**. Beim ersten Mal ohne Werkzeug oder mit Zeichenstift fahren, Hand am Not-Aus.

## Starten
- **macOS 15 oder neuer** (Apple Silicon und Intel): `apps/Cutter-Steuerung-PN-Mac.zip` entpacken, App in «Programme» ziehen.
  Die App ist nicht bei Apple beglaubigt. Meldet macOS das beim ersten Start: Systemeinstellungen, «Datenschutz & Sicherheit», «Dennoch öffnen».
- **Windows 11** (64 Bit): `apps/Cutter-Steuerung PN.exe` starten, keine Installation nötig.
  Die Datei ist nicht signiert, SmartScreen kann nachfragen.
- Ohne App: `Cutter-Steuerung.html` in Chrome oder Edge öffnen.

Unter «Maschineneinstellungen» als Ziel «Maschine über RS232» und den Anschluss wählen. Baudrate, Format und Handshake müssen mit Menü 51 der Maschine übereinstimmen.

Einstellungen und Zeichnung liegen hier:
- macOS: `~/Library/Application Support/Cutter-Steuerung PN/daten.json`
- Windows: `%LOCALAPPDATA%\Cutter-Steuerung PN\daten.json`

## Zeichnen im Editor

Links im Editor stehen die Werkzeuge. Ziehen zeichnet frei, ein einfacher Klick fragt nach genauen Massen (Linie, Rechteck, Ellipse, Vieleck, Stern, Sonderformen).

| Taste | Wirkung |
|---|---|
| V, L, P, B, F | Auswählen, Linie, Polylinie/Kurve, Bogen, Freihand |
| R, E, N, S, X | Rechteck, Kreis/Ellipse, Vieleck, Stern, Sonderformen |
| Umschalt beim Zeichnen | gleich breit und hoch, Linien in 45°-Schritten |
| Alt beim Zeichnen | aus der Mitte |
| ⌘/Strg beim Zeichnen | Fangen kurz ausschalten |
| ⌘G / ⇧⌘G (Strg) | Gruppieren / Gruppe auflösen |
| ⌘D (Strg) | Duplizieren |
| Doppelklick oder Alt-Klick | einzelnen Pfad einer Gruppe wählen |

Seitliche Anfasser skalieren nur in X oder Y, die Ecken proportional (Umschalt kehrt das um), der runde Griff dreht (Umschalt: 15°-Schritte). Genaue Werte stehen rechts unter der Auswahl.

## Aufbau
| Ordner | Inhalt |
|---|---|
| `web/` | Oberfläche und Logik: Import, Auftrag (`core.js`), Fräserradiuskorrektur (`offset.js`), Protokoll und Simulation (`link.js`), Brücke zur App (`host.js`), Startwerte (`data.js`), Formen (`formen.js`), Zeichenwerkzeuge und Gruppen (`zeichnen.js`), Bedienung (`app.js`) |
| `mac/` | Mac-App (Swift, AppKit, WebKit) |
| `windows/` | Windows-App (C#, .NET 10, WinForms, WebView2) |
| `tests/` | Nachgebildete Maschine und Übertragungstests |
| `apps/` | Fertige Programme |

`Cutter-Steuerung.html` wird aus `web/` erzeugt, Änderungen immer in `web/` machen.

## Bauen
```sh
sh mac/bauen.sh        # braucht Xcode Command Line Tools
sh windows/bauen.sh    # braucht .NET SDK 10, läuft auch auf dem Mac
bash tests/mac-test.sh # Übertragungstests der Mac-App
```
