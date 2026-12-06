import Tile from '../Tile';
import p from './parts.module.css';
import s from './slider.module.css';
import { useTilesStore, type TileDef } from '../../state/store';

export default function ServoTile({ tile }: { tile: TileDef }) {
  const setSetting = useTilesStore((s) => s.setTileSetting);
  const angle = Number(tile.settings.angle ?? 0);

  return (
    <Tile tile={tile}>
      <div className={p.rowSplit}>
        <svg width="40" height="34" viewBox="0 0 46 40" aria-hidden="true">
          <rect x="9" y="14" width="28" height="20" rx="3" fill="#E9EBEE" stroke="#B9BFC7" strokeWidth="1.5" />
          <rect x="15" y="8" width="16" height="8" rx="2" fill="#D8DCE1" stroke="#B9BFC7" strokeWidth="1.5" />
          <g transform={`rotate(${angle - 90} 23 18)`}>
            <line x1="23" y1="18" x2="23" y2="4" stroke="#2F6BFF" strokeWidth="2" strokeLinecap="round" />
            <circle cx="23" cy="4" r="2" fill="#2F6BFF" />
          </g>
          <circle cx="23" cy="18" r="3" fill="#8A929C" />
        </svg>
        <div className={p.rowSplitMain}>
          <span className={p.angle}>{angle}°</span>
          <input
            type="range"
            min={0}
            max={180}
            value={angle}
            className={s.slider}
            aria-label="Servo angle"
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => setSetting(tile.id, 'angle', Number(e.target.value))}
          />
        </div>
      </div>
    </Tile>
  );
}
