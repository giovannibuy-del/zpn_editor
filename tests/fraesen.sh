#!/bin/sh
# Rechnet die Fräsdurchgänge nach (nur auf dem Mac, dauert wenige Sekunden).
cd "$(dirname "$0")/.."
/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc web/core.js web/offset.js web/data.js tests/fraesen.js
