// Pathological but valid sketch: macro expansion produces 2^17 statements.
// A real compile of this takes far longer than the 15 s budget, which is what
// the timeout integration test needs. It is never compiled in a passing run.
#define L0(x) x
#define L1(x) L0(x) L0(x)
#define L2(x) L1(x) L1(x)
#define L3(x) L2(x) L2(x)
#define L4(x) L3(x) L3(x)
#define L5(x) L4(x) L4(x)
#define L6(x) L5(x) L5(x)
#define L7(x) L6(x) L6(x)
#define L8(x) L7(x) L7(x)
#define L9(x) L8(x) L8(x)
#define L10(x) L9(x) L9(x)
#define L11(x) L10(x) L10(x)
#define L12(x) L11(x) L11(x)
#define L13(x) L12(x) L12(x)
#define L14(x) L13(x) L13(x)
#define L15(x) L14(x) L14(x)
#define L16(x) L15(x) L15(x)
#define L17(x) L16(x) L16(x)

void setup() {
  pinMode(13, OUTPUT);
}

void loop() {
  L17(digitalWrite(13, HIGH);)
}
