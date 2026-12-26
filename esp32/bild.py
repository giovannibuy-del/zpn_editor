#!/usr/bin/env python3
"""Zeichnet web/anschluss.svg: RS232 der Maschine über einen MAX3232 an den ESP32."""
o = []; a = o.append
def t(x, y, s, g=17, f='#12292e', w=400, an='start'): a(f'<text x="{x}" y="{y}" font-size="{g}" fill="{f}" font-weight="{w}" text-anchor="{an}">{s}</text>')
def r(x, y, w, h, f, rx=10, st='none', sw=1): a(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{f}" stroke="{st}" stroke-width="{sw}"/>')
a('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 940" font-family="-apple-system,\'Segoe UI\',Helvetica,Arial,sans-serif" role="img" aria-label="Anschlussbild: RS232-Buchse der Maschine über Pegelwandler MAX3232 an den ESP32">')
r(0, 0, 1200, 940, '#fbfdfd', 24)
t(40, 52, 'ESP32-Bridge an die RS232-Buchse der Zünd PN anschliessen', 27, w=700)
t(40, 82, 'Hardware-Handshake (RTS/CTS), Belegung der Buchse nach Service-Handbuch, Seite 47', 16, '#54696e')
r(40, 112, 270, 440, '#17343b', 16); t(175, 146, 'ESP32 DevKit', 21, '#fff', 700, 'middle'); t(175, 169, 'WROOM-32, Strom über USB', 14, '#a9c4c9', 400, 'middle')
r(470, 112, 270, 440, '#1d4f8c', 16); t(605, 146, 'Pegelwandler MAX3232', 21, '#fff', 700, 'middle'); t(605, 169, 'Modul mit 4 Kanälen, an 3.3 V', 14, '#bcd4f0', 400, 'middle')
r(900, 112, 260, 440, '#e7eeef', 16, '#8fa5aa', 2); t(1030, 146, 'Stecker DB25 (male)', 21, w=700, an='middle'); t(1030, 169, 'in die RS232-Buchse der E-Box', 14, '#54696e', 400, 'middle')
Z = [(215, '3V3', '', 'VCC', '16', '', '', None, '', '#d5281f', 0),
     (272, 'GPIO 25', 'TX', 'T1IN', '11', 'T1OUT', '14', 3, 'RxD', '#e07b00', 1),
     (329, 'GPIO 26', 'RX', 'R1OUT', '12', 'R1IN', '13', 2, 'TxD', '#1b8a4b', -1),
     (386, 'GPIO 27', 'RTS', 'T2IN', '10', 'T2OUT', '7', 5, 'CTS', '#7a3fc4', 1),
     (443, 'GPIO 33', 'CTS', 'R2OUT', '9', 'R2IN', '8', 4, 'RTS', '#0a7fb8', -1),
     (500, 'GND', '', 'GND', '15', 'GND', '15', 7, 'SGND', '#222', 0)]
def pfeil(x, y, d, f): a(f'<path d="M{x-9*d} {y-9}L{x+9*d} {y}L{x-9*d} {y+9}Z" fill="{f}"/>')
for y, e, ef, m, mp, n, np, d, df, f, ri in Z:
    a(f'<path d="M310 {y}H470" stroke="{f}" stroke-width="5"/>')
    if d: a(f'<path d="M740 {y}H900" stroke="{f}" stroke-width="5"/>')
    if ri: pfeil(390, y, ri, f); pfeil(820, y, ri, f)
    for x in (310, 470) + ((740, 900) if d else ()): a(f'<circle cx="{x}" cy="{y}" r="8" fill="#f4c542" stroke="#7c6210" stroke-width="1.5"/>')
    t(292, y + 6, e, 18, '#fff', 700, 'end')
    if ef: t(62, y + 6, ef, 15, '#a9c4c9')
    t(488, y + 6, m, 17, '#fff', 700); t(488, y + 23, 'Chip-Pin ' + mp, 11.5, '#bcd4f0')
    if d:
        t(722, y + 6, n, 17, '#fff', 700, 'end'); t(722, y + 23, 'Chip-Pin ' + np, 11.5, '#bcd4f0', 400, 'end')
        t(918, y + 6, f'Pin {d}', 18, w=700); t(1142, y + 6, df, 15, '#54696e', an='end')
t(390, 588, '3.3 V Pegel', 14, '#54696e', an='middle'); t(820, 588, 'RS232, bis ±12 V', 14, '#b3231b', 700, 'middle')
# Buchse
t(40, 636, 'Pinlage: Buchse an der Maschine von vorne = Stecker von der Lötseite', 18, w=700)
a('<path d="M70 662H610Q628 662 624 680L606 752Q602 768 586 768H94Q78 768 74 752L56 680Q52 662 70 662Z" fill="#dbe4e6" stroke="#8fa5aa" stroke-width="2"/>')
farbe = {z[7]: z[9] for z in Z if z[7]}
for p in range(1, 26):
    x, y = (592 - (p - 1) * 42, 694) if p < 14 else (571 - (p - 14) * 42, 736)
    c = farbe.get(p); a(f'<circle cx="{x}" cy="{y}" r="15" fill="{c or "#fff"}" stroke="{c or "#9db0b4"}" stroke-width="1.5"/>'); t(x, y + 5, p, 13, '#fff' if c else '#7b8f94', 700 if c else 400, 'middle')
# Hinweise
r(684, 616, 476, 284, '#fff3da', 16, '#e3b34c', 1.5); t(704, 648, 'Unbedingt beachten', 18, '#5a3b00', 700)
for i, s in enumerate(['Nie direkt verbinden: RS232 zerstört den ESP32.', 'MAX3232 mit 3V3 versorgen, nicht mit 5 V (VIN).', 'Alle Teile brauchen gemeinsames GND.', 'Maschine beim Anstecken ausschalten.', 'Kleine Module mit DB9-Buchse haben oft nur 2 Kanäle', '(TX, RX). Dann GPIO 27/33 und Pin 4/5 weglassen und', 'in App und Maschine Handshake «Software» wählen.', 'Abschirmung des Kabels an Pin 1, nur auf dieser Seite.']):
    if i != 5 and i != 6: a(f'<circle cx="711" cy="{674+i*28}" r="3.5" fill="#5a3b00"/>')
    t(722, 680 + i * 28, s, 16, '#5a3b00')
t(40, 806, 'Nur mit dem nackten Chip MAX3232 (DIP-16) nötig, Module haben sie schon:', 16, w=700)
t(40, 832, '5 Kondensatoren 100 nF: Pin 1 zu 3, Pin 4 zu 5, Pin 2 zu 15, Pin 6 zu 15, Pin 16 zu 15.', 15.5)
t(40, 858, 'Unbenutzte Stifte frei lassen. Reihenfolge der Stifte am ESP32 hier schematisch:', 16)
t(40, 884, 'massgebend ist der Aufdruck auf dem Board (25 oder D25, 26 oder D26 …).', 16)
a('</svg>')
import os
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../web/anschluss.svg'), 'w').write('\n'.join(o) + '\n')
