// Error sits inside a function in the middle of the file, after two functions
// that compile cleanly. Used to prove line numbers are not offset by the
// prototypes the Arduino builder inserts at the top.
void firstHelper() {
  pinMode(4, OUTPUT);
}

void secondHelper() {
  pinMode(5, OUTPUT);
}

void middle() {
  digitalWrite(undefinedPin, HIGH);
}

void setup() {
  firstHelper();
  secondHelper();
  middle();
}

void loop() {
  delay(100);
}
