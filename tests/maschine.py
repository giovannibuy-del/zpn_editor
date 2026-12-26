#!/usr/bin/env python3
"""Nachgebildete Maschine auf einer virtuellen seriellen Schnittstelle.
Aufruf: maschine.py PROTOKOLL [trennen_nach_bloecken] [halt]
Gibt den Namen des Anschlusses aus, beantwortet Abfragen und quittiert JB-Blöcke."""
import os, pty, re, sys, time, tty, select
prot = open(sys.argv[1], 'w'); trennen = int(sys.argv[2]) if len(sys.argv) > 2 else 0; halt = len(sys.argv) > 3
if os.environ.get('NETZ'): # als ESP32-Bridge: TCP mit Begrüssung, danach dieselbe Maschine
    import socket
    srv = socket.create_server(('127.0.0.1', 0)); print(srv.getsockname()[1], flush=True)
    def annehmen():
        while True:
            c, _ = srv.accept(); z = b''
            while not z.endswith(b'\n') and len(z) < 60: z += c.recv(1) or b'\n'
            prot.write(z.decode()); prot.flush()
            if z.startswith(b'ZPN1 19200 8N1 hardware'): c.sendall(b'ZPN1 OK 1.0.0\n'); return c.detach()
            c.close()
    m = annehmen()
else:
    m, s = pty.openpty(); tty.setraw(s); print(os.ttyname(s), flush=True); os.close(s)
buf, n = '', 0
pos, ref, akt, unten, rel, slot, aus = [0, 0], {1: [0, 0], 2: [0, 0]}, 1, 0, False, 1, 0
zp = {}
def sag(t): os.write(m, (t + '\r').encode())
ende = time.time() + 90
while time.time() < ende:
    if not select.select([m], [], [], .2)[0]: continue
    try: d = os.read(m, 4096)
    except OSError: time.sleep(.05); continue
    if not d:
        if os.environ.get('NETZ'): os.close(m); m = annehmen(); buf = ''; continue
        time.sleep(.05); continue
    buf += d.decode('latin1')
    while ';' in buf:
        c, buf = buf.split(';', 1); c = c.strip(); prot.write(c.replace('\x1b', 'ESC') + '\n'); prot.flush()
        k = c.replace('\x1b.[', '')
        if k.startswith('XX16'): sag('ST+2;' if time.time() < aus else 'ST+1;')
        elif k == 'NR': aus = time.time() + 3
        elif k == 'OA': sag('%+d ,%+d ,%d' % (*pos, unten))
        elif k == 'OP7': sag('%+d' % (slot - 1))
        elif k == 'OP12': sag('%+d, %+d' % tuple(zp.get(slot, [500, 0])))
        elif k[:2] in ('PU', 'PD', 'PA', 'PR'):
            if k[:2] == 'PA': rel = False
            if k[:2] == 'PR': rel = True
            if k[:2] == 'PU': unten = 0
            if k[:2] == 'PD': unten = 1
            z = [int(v) for v in k[2:].split(',') if v]
            for i in range(0, len(z), 2):
                pos = [(pos if rel else ref[akt])[j] + z[i + j] for j in (0, 1)]
            if rel and z: time.sleep(.05)
        elif k[:2] == 'SP': slot = int(k[2:])
        elif k[:2] == 'ZP': zp[slot] = [int(v) for v in k[2:].split(',')]
        elif k == 'RS': ref = {1: [0, 0], 2: [0, 0]}
        elif k[:2] == 'RS':
            z = [int(v) for v in k[2:].split(',')]; akt = z[2] if len(z) > 2 and z[2] else akt; ref[akt] = z[:2]
        elif k[:2] == 'RC': akt = int(k[2:] or 3 - akt)
        elif k == 'OI': sag('PN M-1200')
        elif k == 'OP35': sag('411,411')
        elif k == 'OP6': sag('PN ,+0 ,+0')
        elif k == 'OH': sag('+0 ,+0 ,+120000 ,+130000')
        elif k == 'OR': sag('%+d ,%+d' % tuple(ref[akt]))
        elif k.startswith('JB'):
            n += 1; time.sleep(.03)
            if trennen and n >= trennen:
                if halt: # Maschine nimmt nichts mehr an und quittiert nicht
                    time.sleep(12); sys.exit()
                os.close(m); sys.exit()
            sag(k)
