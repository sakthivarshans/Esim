import Tile from '../Tile';
import p from './parts.module.css';
import { useTilesStore, type TileDef } from '../../state/store';

export default function PiezoTile({ tile }: { tile: TileDef }) {
  const setSetting = useTilesStore((s) => s.setTileSetting);
  const on = Boolean(tile.settings.on);
  const freq = Number(tile.settings.freq ?? 0);

  return (
    <Tile tile={tile}>
      <button
        type="button"
        aria-label="Toggle piezo"
        aria-pressed={on}
        style={{ background: 'transparent' }}
        onClick={(e) => {
          e.stopPropagation();
          setSetting(tile.id, 'on', !on);
        }}
      >
        <svg className={p.graphic} width="32" height="28" viewBox="0 0 40 34" aria-hidden="true">
          <circle cx="20" cy="17" r="14" fill="none" stroke={on ? '#2F6BFF' : '#8A929C'} strokeWidth="1.5" />
          <circle cx="20" cy="17" r="8" fill="none" stroke={on ? '#2F6BFF' : '#B9BFC7'} strokeWidth="1.5" />
          <circle cx="20" cy="17" r="2.5" fill={on ? '#2F6BFF' : '#B9BFC7'} />
        </svg>
      </button>
      <div className={p.freq}>{on ? `${freq || 440} Hz` : '— Hz'}</div>
    </Tile>
  );
}
