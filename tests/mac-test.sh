#!/bin/bash
# Baut eine Testvariante der Mac-App und lässt sie gegen nachgebildete Maschinen laufen (rund 1 Minute).
cd "$(dirname "$0")/.."; D=$(mktemp -d); trap 'rm -rf "$D"' EXIT
ZIEL=$D FLAGS="-D TEST" sh mac/bauen.sh | grep -E "error|Fertig" || exit 1
lauf(){ n=$1; shift; ${GEGEN:-python3 tests/maschine.py} $D/$n.log "$@" > $D/$n.port & M=$!; for i in {1..20}; do [ -s $D/$n.port ] && break; sleep .2; done
 mkdir $D/daten-$n; CUTTER_DATEN=$D/daten-$n CUTTER_SKRIPT=tests/${SKRIPT:-$n}.js CUTTER_BILD=${BILDER:-$D}/$n.png CUTTER_PORT="$(cat $D/$n.port)$TCP" "$D/Cutter-Steuerung PN.app/Contents/MacOS/Cutter-Steuerung" > $D/$n.out 2>&1 & P=$!
 (sleep 60; kill $P 2>/dev/null) & K=$!; wait $P; pkill -P $K 2>/dev/null; kill $K $M 2>/dev/null; }
for b in bridge bridge2; do NETZ=1 python3 tests/maschine.py $D/$b-tcp.log > $D/$b.tcp & N="$N $!"; done; sleep .5
GEGEN="python3 tests/esprom.py" TCP="|$(cat $D/bridge.tcp)" lauf bridge & U=$!; STOERUNG=1 SKRIPT=bridge GEGEN="python3 tests/esprom.py" TCP="|$(cat $D/bridge2.tcp)" lauf bridge2 & V=$!
lauf bedienung & G=$!; lauf zeichnen & Z=$!; lauf online & O=$!; lauf auftrag & A=$!; lauf stopp & B=$!; CUTTER_DUNKEL=1 lauf kabel-ab 5 & C=$!; lauf blockiert 5 halt & E=$!; CUTTER_MINI=1 lauf verdeckt & H=$!; wait $H $U $V $O $Z $G $A $B $C $E 2>/dev/null
kill $N 2>/dev/null; python3 tests/auswerten.py $D
