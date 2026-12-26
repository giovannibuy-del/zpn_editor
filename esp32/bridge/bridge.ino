// Cutter-Steuerung PN: Brücke zwischen WLAN (TCP) und der RS232-Schnittstelle der Maschine.
// Board: ESP32 DevKit. Zwischen ESP32 und Maschine gehört ein Pegelwandler MAX3232, siehe web/anschluss.svg.
#include <WiFi.h>
#include <Preferences.h>
#include <lwip/sockets.h>
#include "puffer.h"

static const char* VERSION = "1.0.0";
static const uint16_t TCP_PORT = 2323;
static const int PIN_TX = 25, PIN_RX = 26, PIN_RTS = 27, PIN_CTS = 33, PIN_LED = 2;

HardwareSerial& maschine = Serial2;
WiFiServer server(TCP_PORT);
WiFiClient kunde;
Preferences speicher;
Puffer puffer;
String ssid, pass, ip, gw, maske, zeile, eingestellt;
bool verbunden = false, software = false, angehalten = false, gesendet = false;
uint32_t gewechselt = 0, versucht = 0;
volatile int grund = 0;

String ausHex(const String& h) {
  String r;
  for (unsigned i = 0; i + 1 < h.length(); i += 2) r += (char)strtol(h.substring(i, i + 2).c_str(), nullptr, 16);
  return r;
}
String teil(const String& s, int nr) {  // durch Leerzeichen getrennt, «-» bedeutet leer
  int a = 0;
  while (nr-- > 0) { a = s.indexOf(' ', a); if (a < 0) return ""; a++; }
  int b = s.indexOf(' ', a);
  String r = b < 0 ? s.substring(a) : s.substring(a, b);
  return r == "-" ? "" : r;
}

void wlanStart() {
  WiFi.disconnect();
  if (!ssid.length()) return;
  IPAddress i, g, m;
  if (ip.length() && i.fromString(ip) && g.fromString(gw) && m.fromString(maske)) WiFi.config(i, g, m, g);
  else WiFi.config(IPAddress(), IPAddress(), IPAddress());
  WiFi.begin(ssid.c_str(), pass.length() ? pass.c_str() : nullptr);
  versucht = millis();
}

void melden() {
  Serial.printf("ZPN VERSION %s\n", VERSION);
  if (!ssid.length()) Serial.println("ZPN OHNE-WLAN");
  else if (WiFi.status() == WL_CONNECTED) Serial.printf("ZPN IP %s\n", WiFi.localIP().toString().c_str());
  else Serial.printf("ZPN SUCHT %d\n", (int)grund);
}

void usbBefehl(const String& z) {
  if (z == "INFO") return melden();
  if (z.startsWith("WLAN ")) {
    ssid = ausHex(teil(z, 1)); pass = ausHex(teil(z, 2)); ip = teil(z, 3); gw = teil(z, 4); maske = teil(z, 5);
    speicher.putString("ssid", ssid); speicher.putString("pass", pass);
    speicher.putString("ip", ip); speicher.putString("gw", gw); speicher.putString("maske", maske);
    grund = 0;
    Serial.println("ZPN GESPEICHERT");
    wlanStart();
  }
}

// Begrüssung der App: «ZPN1 19200 8N1 hardware». Alles andere wird abgewiesen.
bool begruessung(WiFiClient& k) {
  String z;
  uint32_t t = millis();
  while (millis() - t < 3000 && k.connected()) {
    if (!k.available()) { delay(2); continue; }
    char c = k.read();
    if (c == '\n') break;
    z += c;
    if (z.length() > 40) return false;
  }
  long baud = teil(z, 1).toInt();
  String f = teil(z, 2), h = teil(z, 3);
  if (teil(z, 0) != "ZPN1" || baud < 300 || baud > 115200 || f.length() != 3 || (h != "hardware" && h != "software")) {
    k.print("ZPN1 FEHLER\n");
    return false;
  }
  String neu = z;
  if (neu != eingestellt) {
    if (eingestellt.length()) maschine.end();
    uint32_t c = f == "8N2" ? SERIAL_8N2 : f == "7E1" ? SERIAL_7E1 : f == "7O1" ? SERIAL_7O1 : SERIAL_8N1;
    software = h == "software"; angehalten = false;
    maschine.setRxBufferSize(2048);
    maschine.setTxBufferSize(256);
    maschine.begin(baud, c, PIN_RX, PIN_TX);
    if (software) {
      maschine.setHwFlowCtrlMode(UART_HW_FLOWCTRL_DISABLE);
      pinMode(PIN_RTS, OUTPUT); digitalWrite(PIN_RTS, LOW);  // dauernd «bereit»
    } else {
      maschine.setPins(PIN_RX, PIN_TX, PIN_CTS, PIN_RTS);
      maschine.setHwFlowCtrlMode(UART_HW_FLOWCTRL_CTS_RTS, 100);
    }
    eingestellt = neu;
  }
  while (maschine.available()) maschine.read();
  k.printf("ZPN1 OK %s\n", VERSION);
  return true;
}

void annehmen() {
  WiFiClient k = server.accept();
  if (!k) return;
  if (verbunden) { k.print("ZPN1 BELEGT\n"); k.stop(); return; }  // nie zwei Programme gleichzeitig an der Maschine
  k.setNoDelay(true);
  if (!begruessung(k)) { k.stop(); return; }
  int an = 1, ruhe = 4, abstand = 2, zahl = 3;  // Funkabbruch nach rund 10 s erkennen
  k.setSocketOption(SOL_SOCKET, SO_KEEPALIVE, &an, sizeof(an));
  k.setSocketOption(IPPROTO_TCP, TCP_KEEPIDLE, &ruhe, sizeof(ruhe));
  k.setSocketOption(IPPROTO_TCP, TCP_KEEPINTVL, &abstand, sizeof(abstand));
  k.setSocketOption(IPPROTO_TCP, TCP_KEEPCNT, &zahl, sizeof(zahl));
  kunde = k; verbunden = true; gesendet = false;
}

void uebertragen() {
  uint8_t b[512];
  if (verbunden && !kunde.connected() && !kunde.available()) {
    kunde.stop(); verbunden = false;
    if (gesendet) puffer.abbruch();
  }
  if (verbunden) {
    size_t n = min((size_t)kunde.available(), min(puffer.frei(), sizeof(b)));
    if (n) {
      int m = kunde.read(b, n);
      for (int i = 0; i < m; i++) puffer.rein(b[i]);
      if (m > 0) gesendet = true;
    }
  }
  if (eingestellt.length()) {
    int n = 0;
    while (n < (int)sizeof(b) && maschine.available()) {
      uint8_t c = maschine.read();
      if (software && (c & 127) == 19) angehalten = true;
      else if (software && (c & 127) == 17) angehalten = false;
      else b[n++] = c;
    }
    if (n && verbunden) kunde.write(b, n);
    int platz = angehalten ? 0 : maschine.availableForWrite();
    while (platz-- > 0 && puffer.bereit()) maschine.write(puffer.raus());
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_LED, OUTPUT);
  digitalWrite(PIN_TX, HIGH); pinMode(PIN_TX, OUTPUT);    // Ruhepegel, sonst empfängt die Maschine Störungen
  digitalWrite(PIN_RTS, HIGH); pinMode(PIN_RTS, OUTPUT);  // noch nicht empfangsbereit
  speicher.begin("bridge");
  ssid = speicher.getString("ssid", ""); pass = speicher.getString("pass", "");
  ip = speicher.getString("ip", ""); gw = speicher.getString("gw", ""); maske = speicher.getString("maske", "");
  WiFi.persistent(false);
  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false);  // sonst bis 100 ms Verzögerung je Befehl
  WiFi.setHostname("cutter-bridge");
  WiFi.setAutoReconnect(true);
  WiFi.onEvent([](WiFiEvent_t, WiFiEventInfo_t i) { grund = i.wifi_sta_disconnected.reason; }, ARDUINO_EVENT_WIFI_STA_DISCONNECTED);
  server.begin();
  server.setNoDelay(true);
  Serial.println();
  melden();
  wlanStart();
}

void loop() {
  static bool war = false;
  bool da = WiFi.status() == WL_CONNECTED;
  if (da != war) { war = da; if (da) { grund = 0; melden(); } }
  if (!da && ssid.length() && millis() - versucht > 20000) wlanStart();
  if (da && !verbunden) digitalWrite(PIN_LED, HIGH);
  else if (millis() - gewechselt > (da ? 1000 : 150)) { gewechselt = millis(); digitalWrite(PIN_LED, !digitalRead(PIN_LED)); }
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\n') { zeile.trim(); usbBefehl(zeile); zeile = ""; }
    else if (zeile.length() < 400) zeile += c;
  }
  annehmen();
  uebertragen();
  delay(1);
}
