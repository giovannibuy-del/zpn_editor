#!/bin/sh
# Baut apps/Cutter-Steuerung PN.exe. Benötigt das .NET SDK 10 (Mac, Linux oder Windows mit Git Bash).
set -e
cd "$(dirname "$0")"; sh ../web/bauen.sh
"${DOTNET:-dotnet}" publish Cutter-Steuerung.csproj -c Release -o publish --nologo
mkdir -p ../apps; cp "publish/Cutter-Steuerung PN.exe" ../apps/; ls -l "../apps/Cutter-Steuerung PN.exe"
