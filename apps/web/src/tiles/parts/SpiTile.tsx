import Tile from '../Tile';
import p from './parts.module.css';
import type { TileDef } from '../../state/store';

export default function SpiTile({ tile }: { tile: TileDef }) {
  return (
    <Tile tile={tile}>
      <div
        className={p.chip}
        style={{ width: '100%', height: 18, letterSpacing: '0.1em', justifyContent: 'flex-start', paddingLeft: 6 }}
      >
        00000000
      </div>
      <div className={p.waveRow} aria-hidden="true">
        <span style={{ width: 10, height: 2, background: 'var(--sig-5)' }} />
        <span style={{ width: 10, height: 2, background: 'var(--sig-6)' }} />
        <span style={{ width: 10, height: 2, background: 'var(--sig-7)' }} />
        <span style={{ width: 10, height: 2, background: 'var(--sig-8)' }} />
      </div>
    </Tile>
  );
}
