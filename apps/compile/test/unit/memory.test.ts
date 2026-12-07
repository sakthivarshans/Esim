import { describe, expect, it } from 'vitest';
import { parseAvrSize, parseMemoryStats } from '../../src/core/memory.js';

// Verbatim tail of a successful `arduino-cli compile` for Blink on the pinned
// arduino:avr@1.8.6 core.
const REAL_BLINK_SUMMARY = [
  'Sketch uses 924 bytes (2%) of program storage space. Maximum is 32256 bytes.',
  'Global variables use 9 bytes (0%) of dynamic memory, leaving 2039 bytes for local variables. Maximum is 2048 bytes.',
  '',
  'Used platform Version Path',
  'arduino:avr   1.8.6   /var/lib/arduino/data/packages/arduino/hardware/avr/1.8.6',
].join('\n');

describe('parseMemoryStats', () => {
  it('reads the real arduino-cli summary', () => {
    expect(parseMemoryStats(REAL_BLINK_SUMMARY)).toEqual({
      flashBytes: 924,
      flashMax: 32256,
      flashPct: 2,
      ramBytes: 9,
      ramMax: 2048,
      ramPct: 0,
    });
  });

  it('returns null when the summary is missing rather than inventing zeros', () => {
    expect(parseMemoryStats('error: expected ; before } token')).toBeNull();
  });

  it('returns null when only the flash line is present', () => {
    const half = 'Sketch uses 100 bytes (1%) of program storage space. Maximum is 32256 bytes.';
    expect(parseMemoryStats(half)).toBeNull();
  });

  it('handles a sketch that fills most of the board', () => {
    const full = [
      'Sketch uses 31000 bytes (96%) of program storage space. Maximum is 32256 bytes.',
      'Global variables use 1900 bytes (92%) of dynamic memory, leaving 148 bytes for local variables. Maximum is 2048 bytes.',
    ].join('\n');
    const stats = parseMemoryStats(full);
    expect(stats?.flashPct).toBe(96);
    expect(stats?.ramPct).toBe(92);
  });
});

describe('parseAvrSize', () => {
  // Verbatim `avr-size -A` layout.
  const AVR_SIZE = [
    'sketch.ino.elf  :',
    'section               size      addr',
    '.data                    9   8388864',
    '.text                  915         0',
    '.bss                     0   8388873',
    '.comment                17         0',
    '.debug_info            123         0',
    'Total                 1064',
  ].join('\n');

  it('derives flash from .text + .data and RAM from .data + .bss', () => {
    expect(parseAvrSize(AVR_SIZE)).toEqual({
      flashBytes: 924,
      flashMax: 32256,
      flashPct: 2,
      ramBytes: 9,
      ramMax: 2048,
      ramPct: 0,
    });
  });

  it('returns null when there is no .text section', () => {
    expect(parseAvrSize('Total 0')).toBeNull();
  });
});
