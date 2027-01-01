import json, re, sys
D = sys.argv[1] + '/'; gut = True
ende = {'auftrag': 'Auftrag abgeschlossen.', 'stopp': 'Gestoppt.', 'kabel-ab': 'Abgebrochen', 'blockiert': 'Übertragung gestoppt.'}
for n, e in ende.items():
    t = open(D + n + '.out').read(); m = re.search(r'ERGEBNIS (.*)', t); r = json.loads(m[1]) if m else {}
    ok = r.get('verbunden') and r.get('gestartet') and r.get('fertig') and r.get('getrennt') and r.get('ende', '').startswith(e)
    L = open(D + n + '.log').read().split('\n')[:-1]
    if n == 'auftrag' and ok:
        i = max(k for k, x in enumerate(L) if x == 'OR')
        ok = [x for x in L[i + 1:] if not x.startswith('JB')] == [x.strip().replace('\x1b', 'ESC') for x in r['soll'].split(';') if x.strip()]
    if n == 'stopp' and ok: ok = r['stoppMs'] < 2000 and L[-3:-1] == ['PU', 'ZT0']
    if n == 'blockiert' and ok: ok = r['knopf'] and r['abbruchMs'] < 3000
    print(n, 'ok' if ok else 'FEHLER ' + t[-400:]); gut = gut and ok
    if n == 'auftrag': print('\n'.join(re.findall(r'(?:KLICK|KNOPF).*', t)))
L = open(D + 'online.log').read().split('\n')
fehlt = [x for x in ('PR1000,0', 'RS5000,3000,1', 'RC1', 'RS', 'SP3', 'ZP800,150', 'ZT1', 'ZT0', 'PB2,1', 'PS1,0', 'SV40000', 'XX95', 'BP', 'PD', 'NR', 'SU4', 'FL25000', 'FF') if x not in L]
if fehlt: print('online FEHLER nicht gesendet', fehlt); gut = False
for n in ('bridge', 'bridge2'):
    R = open(D + n + '.log').read(); T = open(D + n + '-tcp.log').read().split('\n')
    ok = 'WLAN Werkstatt Ü laenge=13 - - -' in R and 'falsch' not in R and 'KAPUTT' not in R and 'UNBEKANNT' not in R and ('STOERUNG' in R) == (n == 'bridge2')
    ok = ok and T[0] == 'ZPN1 19200 8N1 hardware' and 'PR1000,0' in T and sum(x.startswith('JB') for x in T) > 9
    if not ok: print(n, 'FEHLER Protokoll', R[-300:], T[:3]); gut = False
for n in ('bedienung', 'zeichnen', 'online', 'bridge', 'bridge2', 'verdeckt'):
    t = open(D + n + '.out').read(); m = re.search(r'ERGEBNIS (.*)', t); f = json.loads(m[1])['fehler'] if m else [t[-600:]]
    print(n, 'ok' if not f else 'FEHLER ' + str(f)); gut = gut and not f
sys.exit(0 if gut else 1)
