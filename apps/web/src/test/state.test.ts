import { describe, it, expect } from 'vitest';
import { useTilesStore, useUIStore } from '../state/store';

describe('tiles store', () => {
  it('starts with the 25 demo tiles', () => {
    const { tiles } = useTilesStore.getState();
    expect(tiles.length).toBe(25);
  });

  it('updates a tile setting', () => {
    useTilesStore.getState().setTileSetting('push01', 'on', true);
    const tile = useTilesStore.getState().tiles.find((t) => t.id === 'push01');
    expect(tile?.settings.on).toBe(true);
  });

  it('updates a tile pin binding', () => {
    useTilesStore.getState().setTilePin('led03top', 0, 'D9');
    const tile = useTilesStore.getState().tiles.find((t) => t.id === 'led03top');
    expect(tile?.pins[0].target).toBe('D9');
  });
});

describe('UI store', () => {
  it('toggles serial expansion', () => {
    expect(useUIStore.getState().serialExpanded).toBe(false);
    useUIStore.getState().toggleSerialExpanded();
    expect(useUIStore.getState().serialExpanded).toBe(true);
  });

  it('opens and closes menus', () => {
    useUIStore.getState().setMenuOpen('File');
    expect(useUIStore.getState().menuOpen).toBe('File');
    useUIStore.getState().setMenuOpen(null);
    expect(useUIStore.getState().menuOpen).toBeNull();
  });
});
