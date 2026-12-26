#!/usr/bin/env python3
"""Packt die übersetzte Bridge für das Aufspielen aus der App: Adresse, Länge, MD5, zlib-Daten."""
import base64, glob, hashlib, json, os, re, sys, zlib
d = sys.argv[1]; q = lambda p: open(glob.glob(os.path.join(d, p))[0], 'rb').read()
v = re.search(r'VERSION = "([^"]+)"', open('bridge/bridge.ino').read()).group(1)
boot_app0 = (b'\x01\0\0\0' + b'\xff' * 24 + b'\x9a\x98\x43\x47').ljust(0x1000, b'\xff') + b'\0\0\0\0'.ljust(0x1000, b'\xff')  # Startauswahl: erste Anwendung
teile = []
for a, b in ((0x1000, q('*.bootloader.bin')), (0x8000, q('*.partitions.bin')), (0xe000, boot_app0), (0x10000, q('bridge.ino.bin'))):
    b += b'\xff' * (-len(b) % 4)
    teile.append(dict(a=a, n=len(b), md5=hashlib.md5(b).hexdigest(), z=base64.b64encode(zlib.compress(b, 9)).decode()))
    print(hex(a), len(b), len(teile[-1]['z']))
open('../web/esp-daten.js', 'w').write('/* erzeugt von esp32/bauen.sh */\nconst ESPFW=' + json.dumps(dict(v=v, teile=teile), separators=(',', ':')) + ';\n')
