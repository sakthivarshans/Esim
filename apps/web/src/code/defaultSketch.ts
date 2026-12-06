export const DEFAULT_SKETCH = `const int encPin = 2; // Encoder pin
const int dirPin = 3; // Direction pin
const int pwmPin = 9; // PWM pin for motor speed control

volatile int count = 0; // Count variable for encoder pulses

void setup() {
  pinMode(encPin, INPUT);
  pinMode(dirPin, OUTPUT);
  pinMode(pwmPin, OUTPUT);

  digitalWrite(dirPin, HIGH); // Set initial direction

  attachInterrupt(digitalPinToInterrupt(encPin), wheelIsr, CHANGE);

  interrupts();
  analogWrite(pwmPin, 170); // Set motor speed
}

void wheelIsr() {
  count++;
}

void loop() {
  delay(2000); // Wait for 2 seconds
  count = 0;  // Reset count

  digitalWrite(dirPin, LOW); // Reverse direction
  delay(2000);
  count = 0;
}
`;
