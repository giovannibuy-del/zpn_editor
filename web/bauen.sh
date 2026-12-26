#!/bin/sh
# Setzt die Oberfläche zu einer einzelnen HTML-Datei zusammen: Cutter-Steuerung.html
cd "$(dirname "$0")" || exit 1
{ cat kopf.html; echo '<script>'; cat core.js offset.js link.js host.js data.js formen.js zeichnen.js online.js app.js; echo '</script></body></html>'; } > ../Cutter-Steuerung.html
