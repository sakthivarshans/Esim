import Tile from '../Tile';
import p from './parts.module.css';
import type { TileDef } from '../../state/store';

export default function I2cTile({ tile }: { tile: TileDef }) {
  return (
    <Tile tile={tile}>
      <div className={p.chipRow}>
        <span className={p.chipLabel}>Clock</span>
        <span className={p.chip}>100kHz</span>
      </div>
      <div className={p.chipRow}>
        <span className={p.chipLabel}>Addr</span>
        <span className={p.chip}>FF</span>
      </div>
      <div className={p.chipRow}>
        <span className={p.chipLabel}>Data</span>
        <span style={{ display: 'flex', gap: 4 }}>
          <span className={p.chip}>00</span>
          <span className={p.chip}>00</span>
        </span>
      </div>
    </Tile>
  );
}
