// Intentionally too large for the ATmega328P: A4 expands to 10,000 `x++;`
// statements, so the linker rejects the sketch with a short, real overflow
// message. Used as a parser fixture.
volatile int x = 0;
#define A0 x++;
#define A1 A0 A0 A0 A0 A0 A0 A0 A0 A0 A0
#define A2 A1 A1 A1 A1 A1 A1 A1 A1 A1 A1
#define A3 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2
#define A4 A3 A3 A3 A3 A3 A3 A3 A3 A3 A3
void setup() { A4 }
void loop() { }
