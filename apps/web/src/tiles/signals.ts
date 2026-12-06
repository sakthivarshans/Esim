export const SIGNAL_VARS = [
  'var(--sig-1)',
  'var(--sig-2)',
  'var(--sig-3)',
  'var(--sig-4)',
  'var(--sig-5)',
  'var(--sig-6)',
  'var(--sig-7)',
  'var(--sig-8)',
];

export function signalColor(signal: number): string {
  return SIGNAL_VARS[(signal - 1) % SIGNAL_VARS.length];
}

export function signalInk(signal: number): string {
  return `var(--sig-${((signal - 1) % 8) + 1}-ink)`;
}

export const ANALOG_TYPES = new Set(['pot', 'i2c', 'meter', 'funcgen']);

export interface PinOption {
  label: string;
  target: string;
}

export const DIGITAL_PINS: PinOption[] = Array.from({ length: 14 }, (_, i) => ({
  label: String(i).padStart(2, '0'),
  target: `D${i}`,
}));

export const ANALOG_PINS: PinOption[] = ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'].map((t) => ({
  label: t,
  target: t,
}));

export function pinOptionsFor(type: string): PinOption[] {
  return ANALOG_TYPES.has(type) ? ANALOG_PINS : DIGITAL_PINS;
}
