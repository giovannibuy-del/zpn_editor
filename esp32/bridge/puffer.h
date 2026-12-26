// Sendepuffer zur Maschine. Gibt nur vollständige HP-GL-Befehle frei (bis «;»), damit bei einem
// Verbindungsabbruch nie ein abgeschnittener Befehl mit falschen Koordinaten ausgeführt wird.
#pragma once
#include <stddef.h>
#include <stdint.h>
#include <string.h>

class Puffer {
 public:
  static const size_t N = 8192;
  size_t frei() const { return N - n; }
  size_t bereit() const { return fertig; }  // Bytes, die gesendet werden dürfen
  void rein(uint8_t c) {
    if (n == N) return;
    d[(a + n++) % N] = c;
    if (c == ';' || (c <= ' ' && fertig == n - 1) || n == N) fertig = n;
  }
  uint8_t raus() {
    uint8_t c = d[a];
    a = (a + 1) % N; n--; fertig--;
    if (c == ';') mitten = false; else if (c > ' ') mitten = true;
    return c;
  }
  // Verbindung weg: angefangenen Befehl noch zu Ende senden, alles Weitere verwerfen, dann Werkzeug heben und Fräser aus.
  void abbruch() {
    size_t k = 0;
    if (mitten) {
      while (k < fertig && d[(a + k) % N] != ';') k++;
      if (k < fertig) k++;
    }
    n = fertig = k;
    for (const char* p = "PU;ZT0;"; *p; p++) rein((uint8_t)*p);
  }

 private:
  uint8_t d[N];
  size_t a = 0, n = 0, fertig = 0;
  bool mitten = false;
};
