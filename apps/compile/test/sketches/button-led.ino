// Button on D4 toggles the LED on D9. Uses the internal pull-up.
const int buttonPin = 4;
const int ledPin = 9;
bool ledOn = false;
bool lastButton = HIGH;

void setup() {
  pinMode(buttonPin, INPUT_PULLUP);
  pinMode(ledPin, OUTPUT);
}

void loop() {
  const bool button = digitalRead(buttonPin);
  if (lastButton == HIGH && button == LOW) {
    ledOn = !ledOn;
    digitalWrite(ledPin, ledOn ? HIGH : LOW);
  }
  lastButton = button;
}
