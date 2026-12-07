// Motor + quadrature encoder: count pulses in an interrupt and print them.
const int encPin = 2;
const int dirPin = 3;
const int pwmPin = 9;

volatile int count = 0;

void wheelIsr() {
  count += 1;
}

void setup() {
  pinMode(encPin, INPUT_PULLUP);
  pinMode(dirPin, OUTPUT);
  pinMode(pwmPin, OUTPUT);
  digitalWrite(dirPin, HIGH);
  attachInterrupt(digitalPinToInterrupt(encPin), wheelIsr, CHANGE);
  Serial.begin(9600);
  analogWrite(pwmPin, 170);
}

void loop() {
  Serial.print("count=");
  Serial.println(count);
  delay(1000);
}
