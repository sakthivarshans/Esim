// Echo everything received on software serial back to the hardware port.
#include <SoftwareSerial.h>

SoftwareSerial soft(10, 11);

void setup() {
  Serial.begin(9600);
  soft.begin(9600);
}

void loop() {
  if (soft.available()) {
    const char c = soft.read();
    Serial.write(c);
    soft.write(c);
  }
}
