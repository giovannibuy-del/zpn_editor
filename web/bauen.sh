#!/bin/sh
# Setzt die Oberfläche zu einer einzelnen HTML-Datei zusammen: Cutter-Steuerung.html
cd "$(dirname "$0")" || exit 1
{ cat kopf.html; echo '<template id="tbild">'; cat anschluss.svg; echo '</template><script>'; cat core.js offset.js link.js host.js esp-daten.js esp.js data.js formen.js zeichnen.js enden.js eigenschaften.js online.js schnitt.js app.js; echo '</script></body></html>'; } > ../Cutter-Steuerung.html
