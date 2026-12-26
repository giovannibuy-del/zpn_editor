// c++ -std=c++17 puffer_test.cpp && ./a.out
#include <cassert>
#include <cstdio>
#include <string>
#include "bridge/puffer.h"
static void rein(Puffer& p, const std::string& s) { for (char c : s) p.rein((uint8_t)c); }
static std::string raus(Puffer& p, size_t k = 99999) { std::string s; while (k-- && p.bereit()) s += (char)p.raus(); return s; }
int main() {
  { static Puffer p; rein(p, "PD100,200;PU30"); assert(raus(p) == "PD100,200;"); rein(p, "0,5;\r\n"); assert(raus(p) == "PU300,5;\r\n"); }
  { static Puffer p; rein(p, "PD100,2000;PD1,1;PD5"); assert(raus(p, 6) == "PD100,"); p.abbruch(); assert(raus(p) == "2000;PU;ZT0;"); }   // mitten im Befehl
  { static Puffer p; rein(p, "PD1,1;PD2,2;"); raus(p, 6); p.abbruch(); assert(raus(p) == "PU;ZT0;"); }
  { static Puffer p; rein(p, "PD123,4"); assert(raus(p) == ""); p.abbruch(); assert(raus(p) == "PU;ZT0;"); rein(p, "OI;"); assert(raus(p) == "OI;"); }  // Rest ist weg
  { static Puffer p; std::string a, b; for (int i = 0; i < 9000; i++) { std::string s = "PD" + std::to_string(i) + ",7;\r\n"; while (p.frei() < s.size()) b += raus(p, 100); rein(p, s); a += s; } b += raus(p); assert(a == b); }
  puts("Puffer ok");
}
