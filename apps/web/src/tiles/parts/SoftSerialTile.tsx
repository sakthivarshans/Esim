import Tile from '../Tile';
import p from './parts.module.css';
import { useTilesStore, type TileDef } from '../../state/store';

export default function SoftSerialTile({ tile }: { tile: TileDef }) {
  const setSetting = useTilesStore((s) => s.setTileSetting);
  const baud = Number(tile.settings.baud ?? 9600);

  return (
    <Tile tile={tile} splitBadges>
      <div className={p.chipRow}>
        <span className={p.chipLabel}>TX Chars</span>
        <span className={p.chip}>0</span>
      </div>
      <div className={p.chipRow}>
        <span className={p.chipLabel}>RX Chars</span>
        <span className={p.chip}>0</span>
      </div>
      <div className={p.chipRow}>
        <span className={p.chipLabel}>BAUD</span>
        <select
          className={p.baudSelect}
          value={baud}
          aria-label="Baud rate"
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => setSetting(tile.id, 'baud', Number(e.target.value))}
        >
          <option value={9600}>9600</option>
          <option value={19200}>19200</option>
          <option value={38400}>38400</option>
          <option value={57600}>57600</option>
          <option value={115200}>115200</option>
        </select>
      </div>
    </Tile>
  );
}
