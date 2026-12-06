import { create } from 'zustand';

export type TileType =
  | 'push'
  | 'led'
  | 'pot'
  | 'piezo'
  | 'serial'
  | 'softserial'
  | 'spi'
  | 'i2c'
  | 'servo'
  | 'motor'
  | 'pulser'
  | 'funcgen'
  | 'meter';

export interface TilePin {
  label: string;
  target?: string; // header pin id, e.g. "D4", "A4"
  signal: number; // 1..8 signal index
  connected?: boolean; // draw a demo connection line for this pin
}

export interface TileDef {
  id: string;
  type: TileType;
  label: string;
  pins: TilePin[];
  settings: Record<string, unknown>;
}

const p = (label: string, target?: string, signal = 1, connected = false): TilePin => ({
  label,
  target,
  signal,
  connected,
});

const baseTiles: TileDef[] = [
  // Top strip
  { id: 'push01', type: 'push', label: 'PUSH', pins: [p('01', 'D4', 1, true)], settings: { on: false, mode: 'momentary' } },
  { id: 'serial', type: 'serial', label: 'SERIAL', pins: [p('01', 'D1', 2, true), p('00', 'D0', 3, true)], settings: { tx: 0, rx: 0, baud: 9600 } },
  { id: 'softserial', type: 'softserial', label: 'SFTSER', pins: [p('TX', 'D7', 4), p('RX', 'D8', 5)], settings: { tx: 0, rx: 0, baud: 9600 } },
  { id: 'spi', type: 'spi', label: 'SPISLV', pins: [p('M', 'D11', 5), p('I', 'D12', 6), p('S', 'D13', 7), p('SS', 'D10', 8)], settings: { value: 0 } },
  { id: 'i2c', type: 'i2c', label: 'I2CSLV', pins: [p('A4', 'A4', 6, true), p('A5', 'A5', 7, true)], settings: { address: 'FF', clock: '100kHz', data: [0, 0] } },
  { id: 'led03top', type: 'led', label: 'LED', pins: [p('03', 'D3', 2, true)], settings: { on: false, color: 'red' } },

  // Left stack (row 2)
  { id: 'push07', type: 'push', label: 'PUSH', pins: [p('07', 'D7', 3)], settings: { on: false, mode: 'latch' } },
  { id: 'pot1', type: 'pot', label: 'R=1K', pins: [p('A0', 'A0', 4)], settings: { value: 0 } },
  { id: 'pot2', type: 'pot', label: 'R=1K', pins: [p('A1', 'A1', 5)], settings: { value: 0 } },
  { id: 'pot3', type: 'pot', label: 'R=1K', pins: [p('A2', 'A2', 6)], settings: { value: 0 } },
  { id: 'piezo1', type: 'piezo', label: 'PIEZO', pins: [p('05', 'D5', 7)], settings: { on: false, freq: 0 } },
  { id: 'piezo2', type: 'piezo', label: 'PIEZO', pins: [p('04', 'D4', 8)], settings: { on: false, freq: 0 } },

  // Right stack (row 2)
  { id: 'led04a', type: 'led', label: 'LED', pins: [p('04', 'D5', 4, true)], settings: { on: false, color: 'red' } },
  { id: 'led03b', type: 'led', label: 'LED', pins: [p('03', 'D3', 5)], settings: { on: true, color: 'yellow' } },
  { id: 'led04b', type: 'led', label: 'LED', pins: [p('04', 'D5', 6)], settings: { on: false, color: 'blue' } },
  { id: 'led04c', type: 'led', label: 'LED', pins: [p('04', 'D5', 7)], settings: { on: false, color: 'green' } },
  { id: 'led04d', type: 'led', label: 'LED', pins: [p('04', 'D5', 8)], settings: { on: true, color: 'red' } },
  { id: 'led03c', type: 'led', label: 'LED', pins: [p('03', 'D3', 1)], settings: { on: false, color: 'white' } },

  // Bottom strip
  { id: 'piezo06', type: 'piezo', label: 'PIEZO', pins: [p('06', 'D6', 2)], settings: { on: false, freq: 0 } },
  { id: 'servo08', type: 'servo', label: 'SERVO', pins: [p('08', 'D8', 3, true)], settings: { angle: 0 } },
  { id: 'motor02', type: 'motor', label: 'MOTOR', pins: [p('09', 'D9', 4, true), p('02', 'D2', 5, true), p('03', 'D3', 6, true)], settings: { rpm: 0 } },
  { id: 'pulser08', type: 'pulser', label: 'PULSER', pins: [p('08', 'D8', 7)], settings: { pulse: 1500, period: 20000 } },
  { id: 'funcgenA2', type: 'funcgen', label: 'FUNCGEN', pins: [p('A2', 'A2', 8)], settings: { period: 10000, wave: 'square' } },
  { id: 'meterA1', type: 'meter', label: 'A1', pins: [p('A1', 'A1', 5)], settings: { level: 3.2 } },
  { id: 'meterA4', type: 'meter', label: 'A4', pins: [p('A4', 'A4', 4)], settings: { level: 1.6 } },
];

interface UIState {
  menuOpen: string | null;
  serialExpanded: boolean;
  serialLine: string;
  selectedTile: string | null;
  setMenuOpen: (name: string | null) => void;
  toggleSerialExpanded: () => void;
  setSerialLine: (line: string) => void;
  selectTile: (id: string | null) => void;
}

interface TilesState {
  tiles: TileDef[];
  setTileSetting: (id: string, key: string, value: unknown) => void;
  setTilePin: (id: string, pinIndex: number, target: string) => void;
}

export const useUIStore = create<UIState>((set) => ({
  menuOpen: null,
  serialExpanded: false,
  serialLine: 'count= 18',
  selectedTile: null,
  setMenuOpen: (name) => set({ menuOpen: name }),
  toggleSerialExpanded: () => set((s) => ({ serialExpanded: !s.serialExpanded })),
  setSerialLine: (line) => set({ serialLine: line }),
  selectTile: (id) => set({ selectedTile: id }),
}));

export const useTilesStore = create<TilesState>((set) => ({
  tiles: baseTiles,
  setTileSetting: (id, key, value) =>
    set((state) => ({
      tiles: state.tiles.map((t) =>
        t.id === id ? { ...t, settings: { ...t.settings, [key]: value } } : t
      ),
    })),
  setTilePin: (id, pinIndex, target) =>
    set((state) => ({
      tiles: state.tiles.map((t) =>
        t.id === id
          ? {
              ...t,
              pins: t.pins.map((pin, i) => (i === pinIndex ? { ...pin, target } : pin)),
            }
          : t
      ),
    })),
}));
