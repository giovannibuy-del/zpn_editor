# Cutter-Steuerung PN

Software zum Bedienen eines Cutters der Zünd PN-Serie über RS232 oder eine ESP32-Bridge im WLAN (HP-GL), für macOS und Windows 11.

> Bisher nur mit Simulation und nachgebildeter Maschine getestet, **noch nie an einem echten Cutter**. Beim ersten Mal ohne Werkzeug oder mit Zeichenstift fahren, Hand am Not-Aus.

## Starten
- **macOS 15 oder neuer** (Apple Silicon und Intel): `apps/Cutter-Steuerung-PN-Mac.zip` entpacken, App in «Programme» ziehen.
  Die App ist nicht bei Apple beglaubigt. Meldet macOS das beim ersten Start: Systemeinstellungen, «Datenschutz & Sicherheit», «Dennoch öffnen».
- **Windows 11** (64 Bit): `apps/Cutter-Steuerung PN.exe` starten, keine Installation nötig.
  Die Datei ist nicht signiert, SmartScreen kann nachfragen.
- Ohne App: `Cutter-Steuerung.html` in Chrome oder Edge öffnen.

Unter «Maschineneinstellungen» als Ziel «Maschine», als Kommunikation «RS232» und den Anschluss wählen. Für den Weg über WLAN siehe «ESP32-Bridge». Baudrate, Format und Handshake müssen mit Menü 51 der Maschine übereinstimmen.

Einstellungen und Zeichnung liegen hier:
- macOS: `~/Library/Application Support/Cutter-Steuerung PN/daten.json`
- Windows: `%LOCALAPPDATA%\Cutter-Steuerung PN\daten.json`

## Zeichnen im Editor

Links im Editor stehen die Werkzeuge. Ziehen zeichnet frei, ein einfacher Klick fragt nach genauen Massen (Linie, Rechteck, Ellipse, Vieleck, Stern, Sonderformen).

Ein angeklicktes Objekt zeigt seine offenen Enden orange. Zieht man das Objekt oder nur ein Ende zu einem anderen offenen Ende, rastet es ein und die Pfade werden verbunden (innerhalb derselben Ebene). Ein gezogenes Ende fängt wie beim Zeichnen auch andere Punkte, Linien und das Raster. Auf einer Linie rastet ein gerades Ende in seiner eigenen Richtung ein, es wird also nur gekürzt oder verlängert. «Fangen» lässt sich ausschalten, ⌘ oder Strg schaltet es kurz ab. Grüne Ringe liegen schon aufeinander, sind aber noch nicht verbunden.

«Neu» (⌘N oder Strg+N) beginnt eine leere Zeichnung, die Einstellungen bleiben.

Rechtsklick öffnet das Kontextmenü. «Eigenschaften …» stellt Grösse (mit oder ohne Beibehalten der Form), Position (absolut oder relativ) und Drehung in Grad ein. Alles bezieht sich auf einen von neun Referenzpunkten am Objekt. Die Zeichenfläche zeigt das Ergebnis sofort als Vorschau.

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

## Achsen

Editor und Tischansicht zeigen die Fläche wie an der Maschine: Nullpunkt unten rechts, X zählt nach oben, Y nach links. Importierte Dateien behalten ihre Koordinaten, X der Datei ist X der Maschine.

## Werkzeuge und Messer

Der Reiter «Werkzeuge und Messer» ist die Liste der vorhandenen Werkzeuge, Messer und Fräser. Was dort steht, lässt sich in den Werkzeugeinstellungen und im Editor auswählen. Gebraucht wird er nur, wenn etwas Neues dazukommt, zum Beispiel ein Fräser mit anderem Durchmesser.

## Fräsen in mehreren Durchgängen

Im Reiter «Werkzeugeinstellungen» beim Profil eines Fräsers:

- **Durchgänge:** nach Zustellung (höchstens so viele mm pro Durchgang, zum Beispiel 8 mm in 2-mm-Schritten = 4 Durchgänge), nach Anzahl oder mit eigenen Zustellungen wie `3; 2; 1`. Eine eigene Schnitttiefe der Ebene wird automatisch neu aufgeteilt.
- **Registerkarten:** Jedes Schneidprofil hat eine eigene Registerkarte über den Einstellungen.
- **Schnittbild:** Zu jedem Profil zeigt ein Querschnitt, wie tief das Werkzeug in Material und Unterlage geht. Beim Fräsen stehen rechts daneben die Durchgänge, jeder lässt sich einzeln ändern, entfernen oder teilen.
- **Schlichten:** Beim Schruppen bleibt seitlich und in der Tiefe ein Aufmass stehen. Der Schlichtgang fräst es in einer Runde auf voller Tiefe weg, auf Wunsch im Rücklauf (Gegenrichtung) und mit eigener Geschwindigkeit. Kommt der Fräser mit Aufmass nicht überall hin, wird dort schon beim Schruppen bis zur fertigen Kontur gefräst und die App weist darauf hin.
- **Fräsrichtung:** Gleichlauf oder Gegenlauf für rechtsdrehende Fräser.

## ESP32-Bridge

Statt über ein Kabel am Computer läuft die Verbindung über WLAN: Computer ⇢ WLAN ⇢ ESP32 ⇢ Pegelwandler MAX3232 ⇢ RS232-Buchse der Maschine.

![Anschlussbild](esp32/anschluss.png)

Gebraucht werden ein klassisches ESP32 DevKit (WROOM-32), ein MAX3232-Modul mit vier Kanälen, ein DB25-Stecker (male) und ein USB-Netzteil. Den ESP32 nie direkt an RS232 anschliessen.

1. Unter «Maschineneinstellungen» die Kommunikation «ESP32-Bridge (WLAN)» wählen.
2. ESP32 per USB-Datenkabel anschliessen, USB-Anschluss wählen, WLAN-Namen (2.4 GHz) und Passwort eingeben, «Software aufspielen».
3. Die IP-Adresse wird danach selbst eingetragen. Bei Bedarf eine feste IP-Adresse wählen oder im Router reservieren.
4. ESP32 an die Maschine anschliessen und «Mit Maschine verbinden».

Baudrate, Format und Handshake gelten zwischen ESP32 und Maschine und kommen bei jedem Verbinden von der App (TCP-Port 2323). LED am ESP32: blinkt schnell = sucht WLAN, leuchtet = bereit, blinkt langsam = App verbunden.

Bricht die Verbindung ab, gibt der ESP32 keine angefangenen Befehle weiter und sendet nach spätestens rund 10 Sekunden `PU;ZT0;` (Werkzeug hoch, Fräser aus). Bereits übertragene Blöcke führt die Maschine noch aus. Die Bridge hat keine Anmeldung: Wer im selben WLAN ist, kann sie ansprechen. Deshalb nur in einem eigenen, geschützten WLAN betreiben.

Der Quellcode liegt in `esp32/`, `sh esp32/bauen.sh` übersetzt ihn mit arduino-cli (Core esp32:esp32 4.0.0, LGPL 2.1 / Apache 2.0) nach `web/esp-daten.js`.

## Reiter Online

Hier wird der Auftrag geprüft, gesendet und verfolgt (Fortschritt, Ebene, Laufzeit, Restzeit) und die Maschine von Hand bedient.

1. Verbinden und an der Maschine auf ONLINE schalten. Die App erkennt den Wechsel selbst.
2. «Freigeben» ankreuzen. Die Freigabe fällt weg, sobald die Maschine offline geht oder nicht mehr antwortet.
3. Fahren mit den Knöpfen oder den Pfeiltasten (Umschalt: 10-fache Schrittweite), Esc hält eine Fahrt an.

| Taste an der Maschine | In der App (HP-GL) |
|---|---|
| Fahrtasten | Schritte 0.1 bis 100 mm, gedrückt halten fährt weiter (`PR`) |
| PEN, SHIFT + PEN | PEN auf/ab (`PU`, `PD`), Z hochfahren (`XX95`) |
| REF | Punkt 1 und 2 setzen, anfahren, wechseln, löschen (`RS`, `RC`) |
| VAC | Pumpe, Ventil, Breite (`PB2`, `PS1`, `SV`) |
| Menü | Werkzeug (`SP`), Z-Positionen (`ZP`), Fräser (`ZT`), Testschnitt, Parken (`PK`), Benutzer (`SJ`, `SU`), Vorschub (`FL`, `FF`), offline (`NR`) |

Nur an der Maschine: Not-Aus, ONLINE einschalten, Z-Init (1184, 11851), Speicher löschen (331), Meldungen bestätigen, F1 bis F4 und das übrige Menü.

Eine Fahrt wird in Stücken von rund einer Sekunde gesendet. «Fahrt stoppen» wirkt nach dem laufenden Stück und ersetzt den Not-Aus nicht.

## Aufbau
| Ordner | Inhalt |
|---|---|
| `web/` | Oberfläche und Logik: Import, Auftrag (`core.js`), Fräserradiuskorrektur (`offset.js`), Protokoll und Simulation (`link.js`), Brücke zur App (`host.js`), Startwerte (`data.js`), Formen (`formen.js`), Zeichenwerkzeuge und Gruppen (`zeichnen.js`), Reiter Online (`online.js`), Aufspielen auf den ESP32 (`esp.js`), Schnittbild (`schnitt.js`), Bedienung (`app.js`) |
| `esp32/` | Software der ESP32-Bridge und Anschlussbild |
| `mac/` | Mac-App (Swift, AppKit, WebKit) |
| `windows/` | Windows-App (C#, .NET 10, WinForms, WebView2) |
| `tests/` | Nachgebildete Maschine und Übertragungstests |
| `apps/` | Fertige Programme |

`Cutter-Steuerung.html` wird aus `web/` erzeugt, Änderungen immer in `web/` machen.

## Bauen
```sh
sh mac/bauen.sh        # braucht Xcode Command Line Tools
sh esp32/bauen.sh      # nur nach Änderungen an der Bridge, braucht arduino-cli
sh windows/bauen.sh    # braucht .NET SDK 10, läuft auch auf dem Mac
sh tests/fraesen.sh    # Nachrechnen der Fräsdurchgänge (Mac)
bash tests/mac-test.sh # Übertragungstests der Mac-App
```
