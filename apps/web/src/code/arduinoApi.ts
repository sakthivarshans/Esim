/**
 * The subset of the Arduino API the editor knows about: signatures, one-line
 * descriptions, completions, hover text and signature help all come from here.
 */

export type ApiKind = 'function' | 'constant' | 'method';

export interface ApiEntry {
  /** Symbol as the student types it, e.g. `digitalWrite` or `Serial.begin`. */
  label: string;
  /** Full signature shown in hover and signature help. */
  signature: string;
  /** One line. No trailing period needed; the UI adds spacing. */
  description: string;
  kind: ApiKind;
  /** Overrides `label` when inserting (defaults to the label). */
  insertText?: string;
}

export const CORE_FUNCTIONS: ApiEntry[] = [
  { label: 'pinMode', signature: 'void pinMode(uint8_t pin, uint8_t mode)', description: 'Configures a pin as INPUT, OUTPUT or INPUT_PULLUP.', kind: 'function' },
  { label: 'digitalWrite', signature: 'void digitalWrite(uint8_t pin, uint8_t value)', description: 'Drives a digital pin HIGH or LOW.', kind: 'function' },
  { label: 'digitalRead', signature: 'int digitalRead(uint8_t pin)', description: 'Reads HIGH or LOW from a digital pin.', kind: 'function' },
  { label: 'analogRead', signature: 'int analogRead(uint8_t pin)', description: 'Reads 0–1023 from an analog pin (A0–A5).', kind: 'function' },
  { label: 'analogWrite', signature: 'void analogWrite(uint8_t pin, int value)', description: 'Outputs a PWM duty of 0–255 on a PWM-capable pin.', kind: 'function' },
  { label: 'delay', signature: 'void delay(unsigned long ms)', description: 'Pauses the sketch for a number of milliseconds.', kind: 'function' },
  { label: 'delayMicroseconds', signature: 'void delayMicroseconds(unsigned int us)', description: 'Pauses the sketch for a number of microseconds.', kind: 'function' },
  { label: 'millis', signature: 'unsigned long millis()', description: 'Milliseconds since the board started running.', kind: 'function' },
  { label: 'micros', signature: 'unsigned long micros()', description: 'Microseconds since the board started running.', kind: 'function' },
  { label: 'tone', signature: 'void tone(uint8_t pin, unsigned int frequency, unsigned long duration = 0)', description: 'Plays a square wave on a pin, optionally for a limited time.', kind: 'function' },
  { label: 'noTone', signature: 'void noTone(uint8_t pin)', description: 'Stops the square wave started by tone().', kind: 'function' },
  { label: 'attachInterrupt', signature: 'void attachInterrupt(uint8_t interrupt, void (*isr)(void), int mode)', description: 'Runs a function when a pin interrupt fires.', kind: 'function' },
  { label: 'detachInterrupt', signature: 'void detachInterrupt(uint8_t interrupt)', description: 'Stops calling the function attached to an interrupt.', kind: 'function' },
  { label: 'digitalPinToInterrupt', signature: 'int digitalPinToInterrupt(uint8_t pin)', description: 'Turns a pin number into its interrupt number.', kind: 'function' },
  { label: 'map', signature: 'long map(long value, long fromLow, long fromHigh, long toLow, long toHigh)', description: 'Rescales a number from one range to another.', kind: 'function' },
  { label: 'constrain', signature: 'T constrain(T value, T low, T high)', description: 'Clamps a value between a low and a high limit.', kind: 'function' },
  { label: 'min', signature: 'T min(T a, T b)', description: 'Returns the smaller of two values.', kind: 'function' },
  { label: 'max', signature: 'T max(T a, T b)', description: 'Returns the larger of two values.', kind: 'function' },
  { label: 'abs', signature: 'T abs(T value)', description: 'Returns the absolute value.', kind: 'function' },
  { label: 'random', signature: 'long random(long howbig)', description: 'Returns a pseudo-random number.', kind: 'function' },
  { label: 'randomSeed', signature: 'void randomSeed(unsigned long seed)', description: 'Seeds the random number generator.', kind: 'function' },
  { label: 'sin', signature: 'double sin(double radians)', description: 'Sine of an angle in radians.', kind: 'function' },
  { label: 'cos', signature: 'double cos(double radians)', description: 'Cosine of an angle in radians.', kind: 'function' },
  { label: 'sqrt', signature: 'double sqrt(double value)', description: 'Square root.', kind: 'function' },
  { label: 'pow', signature: 'double pow(double base, double exponent)', description: 'Raises a number to a power.', kind: 'function' },
  { label: 'interrupts', signature: 'void interrupts()', description: 'Re-enables interrupts.', kind: 'function' },
  { label: 'noInterrupts', signature: 'void noInterrupts()', description: 'Disables interrupts until interrupts() is called.', kind: 'function' },
  { label: 'shiftOut', signature: 'void shiftOut(uint8_t dataPin, uint8_t clockPin, uint8_t bitOrder, uint8_t value)', description: 'Shifts a byte out one bit at a time.', kind: 'function' },
  { label: 'shiftIn', signature: 'uint8_t shiftIn(uint8_t dataPin, uint8_t clockPin, uint8_t bitOrder)', description: 'Shifts a byte in one bit at a time.', kind: 'function' },
  { label: 'pulseIn', signature: 'unsigned long pulseIn(uint8_t pin, uint8_t state, unsigned long timeout = 1000000)', description: 'Measures how long a pin stays HIGH or LOW.', kind: 'function' },
  { label: 'bitRead', signature: 'uint8_t bitRead(uint32_t value, uint8_t bit)', description: 'Reads one bit of a number.', kind: 'function' },
  { label: 'bitWrite', signature: 'void bitWrite(uint32_t &value, uint8_t bit, uint8_t bitValue)', description: 'Writes one bit of a number.', kind: 'function' },
  { label: 'bitSet', signature: 'void bitSet(uint32_t &value, uint8_t bit)', description: 'Sets one bit of a number to 1.', kind: 'function' },
  { label: 'bitClear', signature: 'void bitClear(uint32_t &value, uint8_t bit)', description: 'Sets one bit of a number to 0.', kind: 'function' },
];

export const CONSTANTS: ApiEntry[] = [
  { label: 'HIGH', signature: 'const uint8_t HIGH = 0x1', description: 'Logic level 1, 5 volts.', kind: 'constant' },
  { label: 'LOW', signature: 'const uint8_t LOW = 0x0', description: 'Logic level 0, 0 volts.', kind: 'constant' },
  { label: 'INPUT', signature: 'const uint8_t INPUT = 0x0', description: 'Pin mode for a high-impedance input.', kind: 'constant' },
  { label: 'OUTPUT', signature: 'const uint8_t OUTPUT = 0x1', description: 'Pin mode for a driven output.', kind: 'constant' },
  { label: 'INPUT_PULLUP', signature: 'const uint8_t INPUT_PULLUP = 0x2', description: 'Input with the internal pull-up resistor enabled.', kind: 'constant' },
  { label: 'LED_BUILTIN', signature: 'const uint8_t LED_BUILTIN = 13', description: 'The on-board LED, wired to D13.', kind: 'constant' },
  { label: 'A0', signature: 'const uint8_t A0 = 14', description: 'Analog input channel 0.', kind: 'constant' },
  { label: 'A1', signature: 'const uint8_t A1 = 15', description: 'Analog input channel 1.', kind: 'constant' },
  { label: 'A2', signature: 'const uint8_t A2 = 16', description: 'Analog input channel 2.', kind: 'constant' },
  { label: 'A3', signature: 'const uint8_t A3 = 17', description: 'Analog input channel 3.', kind: 'constant' },
  { label: 'A4', signature: 'const uint8_t A4 = 18', description: 'Analog input channel 4, also SDA.', kind: 'constant' },
  { label: 'A5', signature: 'const uint8_t A5 = 19', description: 'Analog input channel 5, also SCL.', kind: 'constant' },
  { label: 'CHANGE', signature: 'const int CHANGE = 1', description: 'Interrupt on any change of level.', kind: 'constant' },
  { label: 'RISING', signature: 'const int RISING = 3', description: 'Interrupt when the pin goes from LOW to HIGH.', kind: 'constant' },
  { label: 'FALLING', signature: 'const int FALLING = 2', description: 'Interrupt when the pin goes from HIGH to LOW.', kind: 'constant' },
];

export const SERIAL_METHODS: ApiEntry[] = [
  { label: 'Serial.begin', signature: 'void Serial.begin(unsigned long baud)', description: 'Starts the serial port at the given baud rate.', kind: 'method' },
  { label: 'Serial.print', signature: 'size_t Serial.print(value)', description: 'Writes a value without a newline.', kind: 'method' },
  { label: 'Serial.println', signature: 'size_t Serial.println(value)', description: 'Writes a value followed by a newline.', kind: 'method' },
  { label: 'Serial.write', signature: 'size_t Serial.write(uint8_t value)', description: 'Writes a raw byte.', kind: 'method' },
  { label: 'Serial.read', signature: 'int Serial.read()', description: 'Reads the next incoming byte, or -1.', kind: 'method' },
  { label: 'Serial.available', signature: 'int Serial.available()', description: 'Bytes waiting to be read.', kind: 'method' },
  { label: 'Serial.readString', signature: 'String Serial.readString()', description: 'Reads everything received so far into a String.', kind: 'method' },
  { label: 'Serial.readStringUntil', signature: 'String Serial.readStringUntil(char terminator)', description: 'Reads until a terminator character arrives.', kind: 'method' },
  { label: 'Serial.parseInt', signature: 'long Serial.parseInt()', description: 'Reads the next integer from the stream.', kind: 'method' },
  { label: 'Serial.flush', signature: 'void Serial.flush()', description: 'Waits for outgoing data to be sent.', kind: 'method' },
  { label: 'Serial.end', signature: 'void Serial.end()', description: 'Releases the serial port.', kind: 'method' },
];

export const SERVO_METHODS: ApiEntry[] = [
  { label: 'Servo.attach', signature: 'uint8_t Servo::attach(int pin)', description: 'Binds a servo object to a pin.', kind: 'method' },
  { label: 'Servo.detach', signature: 'void Servo::detach()', description: 'Releases the servo pin.', kind: 'method' },
  { label: 'Servo.write', signature: 'void Servo::write(int degrees)', description: 'Moves the arm to an angle from 0 to 180.', kind: 'method' },
  { label: 'Servo.writeMicroseconds', signature: 'void Servo::writeMicroseconds(int us)', description: 'Sets the pulse width directly, in microseconds.', kind: 'method' },
  { label: 'Servo.read', signature: 'int Servo::read()', description: 'Returns the last angle written.', kind: 'method' },
];

export const WIRE_METHODS: ApiEntry[] = [
  { label: 'Wire.begin', signature: 'void Wire.begin()', description: 'Joins the I2C bus, optionally as a slave address.', kind: 'method' },
  { label: 'Wire.beginTransmission', signature: 'void Wire.beginTransmission(uint8_t address)', description: 'Starts a write to a slave address.', kind: 'method' },
  { label: 'Wire.write', signature: 'size_t Wire.write(uint8_t value)', description: 'Queues a byte for the current transfer.', kind: 'method' },
  { label: 'Wire.endTransmission', signature: 'uint8_t Wire.endTransmission()', description: 'Sends the queued bytes and returns the status.', kind: 'method' },
  { label: 'Wire.requestFrom', signature: 'uint8_t Wire.requestFrom(uint8_t address, uint8_t quantity)', description: 'Reads bytes from a slave address.', kind: 'method' },
  { label: 'Wire.read', signature: 'int Wire.read()', description: 'Reads the next received byte.', kind: 'method' },
  { label: 'Wire.available', signature: 'int Wire.available()', description: 'Bytes waiting to be read.', kind: 'method' },
];

export const SPI_METHODS: ApiEntry[] = [
  { label: 'SPI.begin', signature: 'void SPI.begin()', description: 'Initialises the SPI bus.', kind: 'method' },
  { label: 'SPI.end', signature: 'void SPI.end()', description: 'Releases the SPI bus.', kind: 'method' },
  { label: 'SPI.transfer', signature: 'uint8_t SPI.transfer(uint8_t data)', description: 'Sends a byte and returns the byte received.', kind: 'method' },
  { label: 'SPI.beginTransaction', signature: 'void SPI.beginTransaction(SPISettings settings)', description: 'Starts a transfer with explicit bus settings.', kind: 'method' },
  { label: 'SPI.endTransaction', signature: 'void SPI.endTransaction()', description: 'Ends a transaction started with beginTransaction.', kind: 'method' },
];

export const ALL_ENTRIES: ApiEntry[] = [
  ...CORE_FUNCTIONS,
  ...CONSTANTS,
  ...SERIAL_METHODS,
  ...SERVO_METHODS,
  ...WIRE_METHODS,
  ...SPI_METHODS,
];

/** Look up by exact label, used by hover and signature help. */
export function findEntry(label: string): ApiEntry | undefined {
  return ALL_ENTRIES.find((entry) => entry.label === label);
}

/** Look up by the short function name at the end of a label. */
export function findByName(name: string): ApiEntry | undefined {
  return ALL_ENTRIES.find((entry) => entry.label === name || entry.label.endsWith(`.${name}`));
}
