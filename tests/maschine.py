#!/usr/bin/env python3
"""Nachgebildete Maschine auf einer virtuellen seriellen Schnittstelle.
Aufruf: maschine.py PROTOKOLL [trennen_nach_bloecken] [halt]
Gibt den Namen des Anschlusses aus, beantwortet Abfragen und quittiert JB-Blöcke."""
import os, pty, re, sys, time, tty, select
prot = open(sys.argv[1], 'w'); trennen = int(sys.argv[2]) if len(sys.argv) > 2 else 0; halt = len(sys.argv) > 3
m, s = pty.openpty(); tty.setraw(s); print(os.ttyname(s), flush=True); os.close(s)
buf, n = '', 0
def sag(t): os.write(m, (t + '\r').encode())
ende = time.time() + 90
while time.time() < ende:
    if not select.select([m], [], [], .2)[0]: continue
    try: d = os.read(m, 4096)
    except OSError: time.sleep(.05); continue
    if not d: time.sleep(.05); continue
    buf += d.decode('latin1')
    while ';' in buf:
        c, buf = buf.split(';', 1); c = c.strip(); prot.write(c.replace('\x1b', 'ESC') + '\n'); prot.flush()
        k = c.replace('\x1b.[', '')
        if k.startswith('XX16'): sag('ST+1;')
        elif k == 'OI': sag('PN M-1200')
        elif k == 'OP35': sag('411,411')
        elif k == 'OP6': sag('PN ,+0 ,+0')
        elif k == 'OH': sag('+0 ,+0 ,+120000 ,+130000')
        elif k == 'OR': sag('+0 ,+0')
        elif k.startswith('JB'):
            n += 1; time.sleep(.03)
            if trennen and n >= trennen:
                if halt: # Maschine nimmt nichts mehr an und quittiert nicht
                    time.sleep(12); sys.exit()
                os.close(m); sys.exit()
            sag(k)
