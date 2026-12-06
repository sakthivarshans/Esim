import Tile from '../Tile';
import p from './parts.module.css';
import type { TileDef } from '../../state/store';

export default function MeterTile({ tile }: { tile: TileDef }) {
  const level = Math.max(0, Math.min(5, Number(tile.settings.level ?? 0)));
  const pct = (level / 5) * 100;

  return (
    <Tile tile={tile} hidePins>
      <div className={p.meterWrap}>
        <span className={p.meterTop}>+5V</span>
        <div className={p.meterTrack}>
          <div className={p.meterFill} style={{ height: `${pct}%` }} />
        </div>
        <span className={p.meterBottom}>0V</span>
      </div>
    </Tile>
  );
}
