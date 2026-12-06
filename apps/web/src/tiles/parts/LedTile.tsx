import Tile from '../Tile';
import p from './parts.module.css';
import { useTilesStore, type TileDef } from '../../state/store';
import { MomentaryIcon, LatchIcon } from './partIcons';

const LED_COLORS: Record<string, string> = {
  red: '#E5484D',
  green: '#2FB67C',
  yellow: '#E3B341',
  blue: '#2F6BFF',
  white: '#D7DBE0',
};

const LED_INK: Record<string, string> = {
  red: '#B32B2F',
  green: '#177A52',
  yellow: '#7A5E0A',
  blue: '#1F4FD8',
  white: '#5F6874',
};

export default function LedTile({ tile }: { tile: TileDef }) {
  const setSetting = useTilesStore((s) => s.setTileSetting);
  const on = Boolean(tile.settings.on);
  const color = String(tile.settings.color ?? 'red');
  const mode = String(tile.settings.mode ?? 'momentary');
  const dot = on ? (LED_COLORS[color] ?? LED_COLORS.red) : '#C9CED5';
  const ink = LED_INK[color] ?? LED_INK.red;

  return (
    <Tile tile={tile} dot={dot}>
      <button
        type="button"
        className={`${p.indicator} ${on ? p.indicatorOn : p.indicatorOff}`}
        style={on ? { background: `${dot}1F`, color: ink, borderColor: `${dot}66` } : undefined}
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
