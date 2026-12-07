// analogWrite(9, 170) is 170/255 = 66.7% duty cycle.
const int pwmPin = 9;

void setup() {
  pinMode(pwmPin, OUTPUT);
}

void loop() {
  analogWrite(pwmPin, 170);
}
