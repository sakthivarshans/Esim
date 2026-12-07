#include <Servo.h>

Servo arm;

void setup() {
  arm.attach(8);
}

void loop() {
  arm.writeTo(90);
  delay(20);
}
