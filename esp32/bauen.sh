#!/bin/sh
# Übersetzt die Bridge und legt sie als web/esp-daten.js ab (für das Aufspielen aus der App).
# Benötigt arduino-cli mit dem Core esp32:esp32 (geprüft mit 4.0.0). ARDUINO kann den Aufruf samt Optionen enthalten.
set -e
cd "$(dirname "$0")"; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
${ARDUINO:-arduino-cli} compile --warnings default --fqbn esp32:esp32:esp32 --output-dir "$T" bridge
python3 packen.py "$T"
