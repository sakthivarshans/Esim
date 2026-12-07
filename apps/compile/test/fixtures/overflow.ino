void setup() {
  pinMode(13, OUTPUT);
}

void loop() {
  int total = 30000 * 30000;
  digitalWrite(13, total > 0 ? HIGH : LOW);
}
