#!/bin/sh
# Baut apps/Cutter-Steuerung PN.app (Apple Silicon und Intel). Benötigt nur die Xcode Command Line Tools.
set -e
cd "$(dirname "$0")"; sh ../web/bauen.sh
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
Z="${ZIEL:-../apps}/Cutter-Steuerung PN.app"
mkdir -p "$T/a/Contents/MacOS" "$T/a/Contents/Resources"
for a in arm64 x86_64; do swiftc -O -swift-version 5 $FLAGS -target $a-apple-macosx15.0 Seriell.swift main.swift -o "$T/$a"; done
lipo -create "$T/arm64" "$T/x86_64" -o "$T/a/Contents/MacOS/Cutter-Steuerung"
swift icon.swift "$T/i.iconset"; iconutil -c icns "$T/i.iconset" -o "$T/a/Contents/Resources/Symbol.icns"
cp ../Cutter-Steuerung.html "$T/a/Contents/Resources/"; cp Info.plist "$T/a/Contents/"
codesign --force --sign - "$T/a"
rm -rf "$Z"; mkdir -p "$(dirname "$Z")"; mv "$T/a" "$Z"; echo "Fertig: $Z"
