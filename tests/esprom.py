#!/usr/bin/env python3
"""Nachgebildeter ESP32: Bootloader-Protokoll des ROM auf einer virtuellen Schnittstelle, danach die USB-Befehle der Bridge.
Aufruf: esprom.py PROTOKOLL [chipkennung]. Mit STOERUNG=1 fällt der erste Schreibversuch aus."""
import hashlib, json, os, pty, select, struct, sys, time, tty, zlib
prot = open(sys.argv[1], 'w'); chip = int(sys.argv[2], 0) if len(sys.argv) > 2 else 0x00f01d83; stoer = bool(os.environ.get('STOERUNG'))
m, s = pty.openpty(); tty.setraw(s); print(os.ttyname(s), flush=True)
fl = bytearray(b'\xff' * (4 << 20)); st = {}; roh = b''
def sag(x): prot.write(x + '\n'); prot.flush()
def alles(b):
    while b: b = b[os.write(m, b):]
def slip(b): alles(b'\xc0' + b.replace(b'\xdb', b'\xdb\xdd').replace(b'\xc0', b'\xdb\xdc') + b'\xc0')
def antwort(op, val=0, d=b'', err=0): slip(struct.pack('<BBHI', 1, op, len(d) + 4, val) + d + bytes([1 if err else 0, err, 0, 0]))
def befehl(p):
    global stoer
    r, op, n, chk = struct.unpack('<BBHI', p[:8]); d = p[8:]
    if r or len(d) != n: return sag('KAPUTT %r' % p[:20])
    if op == 8:
        if d != b'\x07\x07\x12\x20' + b'\x55' * 32: return sag('SYNC falsch')
        for _ in range(8): antwort(8, 0x20120707)
    elif op == 10: antwort(op, chip if struct.unpack('<I', d)[0] == 0x40001000 else 0)
    elif op in (9, 11, 13, 15): sag('BEFEHL %d %s' % (op, d.hex())); antwort(op)
    elif op == 16:
        g, k, b, a = struct.unpack('<4I', d[:16]); st.update(g=g, k=k, b=b, a=a, i=0, z=zlib.decompressobj(), o=a); fl[a:a + g] = b'\xff' * g; antwort(op); sag('BEGINN %x %d %d' % (a, g, k))
    elif op == 17:
        l, i, _, _ = struct.unpack('<4I', d[:16]); b = d[16:]; c = 0xEF
        for x in b: c ^= x
        if stoer and i == 5: stoer = False; sag('STOERUNG'); return antwort(op, err=7)
        if l != len(b) or l > st['b'] or i != st['i'] or c != chk & 255: sag('BLOCK falsch %d' % i); return antwort(op, err=5)
        st['i'] += 1; o = st['z'].decompress(b); fl[st['o']:st['o'] + len(o)] = o; st['o'] += len(o); antwort(op)
    elif op == 18: antwort(op)
    elif op == 19:
        a, n, _, _ = struct.unpack('<4I', d); h = hashlib.md5(fl[a:a + n]).hexdigest(); sag('MD5 %x %d %s' % (a, n, h)); antwort(op, 0, h.encode())
    else: sag('UNBEKANNT %d' % op); antwort(op, err=5)
def zeile(z):
    if z == 'INFO': return alles(b'ZPN VERSION 1.0.0\nZPN SUCHT 201\n')
    if z.startswith('WLAN '):
        t = z.split(); ssid, pw = [bytes.fromhex(x) if x != '-' else b'' for x in t[1:3]]; sag('WLAN %s laenge=%d %s' % (ssid.decode(), len(pw), ' '.join(t[3:]))); alles(b'ZPN GESPEICHERT\n'); time.sleep(.3)
        if ssid == b'Falsch': return
        alles(b'ZPN IP %s\n' % (t[3].encode() if t[3] != '-' else b'127.0.0.1'))
ende = time.time() + 80; text = b''; war = False
while time.time() < ende:
    if not select.select([m], [], [], .1)[0]:
        # ein pty hat kein DTR/RTS: Neustart gilt als erfolgt, sobald nach dem Schreiben Ruhe ist
        if fl[0x10000] == 0xE9 and not war and st.get('fertig'): war = True; alles(b'ZPN VERSION 1.0.0\nZPN OHNE-WLAN\n')
        st['fertig'] = st.get('a') == 0x10000 and st.get('i') == st.get('k') and st.get('ruhe', 0) > 2; st['ruhe'] = st.get('ruhe', 0) + 1
        continue
    st['ruhe'] = 0; d = os.read(m, 65536)
    if war:
        text += d
        while b'\n' in text: z, text = text.split(b'\n', 1); zeile(z.decode())
        continue
    roh += d
    while roh.count(b'\xc0') >= 2:
        i = roh.index(b'\xc0'); j = roh.index(b'\xc0', i + 1); p = roh[i + 1:j]
        if not p: roh = roh[j:]; continue
        roh = roh[j + 1:]; befehl(p.replace(b'\xdb\xdc', b'\xc0').replace(b'\xdb\xdd', b'\xdb'))
