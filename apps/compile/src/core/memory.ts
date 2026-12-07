import type { MemoryStats } from '../types.js';

const FLASH = /Sketch uses (\d+) bytes \((\d+)%\) of program storage space\. Maximum is (\d+) bytes\./;
const RAM = /Global variables use (\d+) bytes \((\d+)%\) of dynamic memory.*Maximum is (\d+) bytes\./;

/**
 * Read the usage summary arduino-cli prints after a successful link.
 *
 * Returns null when the summary is absent, which happens when the build failed
 * before linking. Callers treat that as "no stats", never as zero usage.
 */
export function parseMemoryStats(output: string): MemoryStats | null {
  const flash = FLASH.exec(output);
  const ram = RAM.exec(output);
  if (!flash || !ram) return null;

  return {
    flashBytes: Number(flash[1]),
    flashMax: Number(flash[3]),
    flashPct: Number(flash[2]),
    ramBytes: Number(ram[1]),
    ramMax: Number(ram[3]),
    ramPct: Number(ram[2]),
  };
}

const SIZE_SECTION = /^\.(\S+)\s+(\d+)\s+(\d+)/;

/**
 * Fallback: derive usage from `avr-size -A` when the summary is missing.
 * Flash is .text + .data, RAM is .data + .bss, matching what Arduino reports.
 */
export function parseAvrSize(output: string, flashMax = 32256, ramMax = 2048): MemoryStats | null {
  let text = 0;
  let data = 0;
  let bss = 0;
  let found = false;

  for (const line of output.split('\n')) {
    const match = SIZE_SECTION.exec(line.trim());
    if (!match) continue;
    const name = match[1];
    const size = Number(match[2]);
    if (!Number.isFinite(size)) continue;
    if (name === 'text') {
      text = size;
      found = true;
    } else if (name === 'data') {
      data = size;
    } else if (name === 'bss') {
      bss = size;
    }
  }

  if (!found) return null;

  const flashBytes = text + data;
  const ramBytes = data + bss;
  return {
    flashBytes,
    flashMax,
    flashPct: Math.floor((flashBytes / flashMax) * 100),
    ramBytes,
    ramMax,
    ramPct: Math.floor((ramBytes / ramMax) * 100),
  };
}
