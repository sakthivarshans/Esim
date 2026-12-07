int value = 1;
int value = 2;

void setup() {
  pinMode(13, OUTPUT);
}

void loop() {
  digitalWrite(13, value > 0 ? HIGH : LOW);
}
