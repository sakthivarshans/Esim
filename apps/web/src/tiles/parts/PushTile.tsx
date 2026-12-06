import Tile from '../Tile';
import p from './parts.module.css';
import { useTilesStore, type TileDef } from '../../state/store';
import { MomentaryIcon, LatchIcon } from './partIcons';

export default function PushTile({ tile }: { tile: TileDef }) {
  const setSetting = useTilesStore((s) => s.setTileSetting);
  const on = Boolean(tile.settings.on);
  const mode = String(tile.settings.mode ?? 'momentary');

  return (
    <Tile tile={tile}>
      <button
        type="button"
        className={`${p.indicator} ${on ? p.indicatorOn : p.indicatorOff}`}
        aria-pressed={on}
        onClick={(e) => {
          e.stopPropagation();
          setSetting(tile.id, 'on', !on);
        }}
      >
        {on ? 'ON' : 'OFF'}
      </button>
      <div className={p.modeRow}>
        <button
          type="button"
          className={`${p.modeBtn} ${mode === 'momentary' ? p.modeActive : ''}`}
          title="Momentary"
          aria-label="Momentary mode"
          onClick={(e) => {
            e.stopPropagation();
            setSetting(tile.id, 'mode', 'momentary');
          }}
        >
          <MomentaryIcon />
        </button>
        <button
          type="button"
          className={`${p.modeBtn} ${mode === 'latch' ? p.modeActive : ''}`}
          title="Latching"
          aria-label="Latching mode"
          onClick={(e) => {
            e.stopPropagation();
            setSetting(tile.id, 'mode', 'latch');
          }}
        >
          <LatchIcon />
        </button>
      </div>
    </Tile>
  );
}
