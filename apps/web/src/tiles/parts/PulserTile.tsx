import Tile from '../Tile';
import p from './parts.module.css';
import { useTilesStore, type TileDef } from '../../state/store';
import { WaveSquare, WaveTriangle } from './partIcons';

export default function PulserTile({ tile }: { tile: TileDef }) {
  const setSetting = useTilesStore((s) => s.setTileSetting);
  const pulse = Number(tile.settings.pulse ?? 1500);
  const period = Number(tile.settings.period ?? 20000);
  const wave = String(tile.settings.wave ?? 'square');

  return (
    <Tile tile={tile}>
      <div className={p.fieldRow}>
        <span className={p.fieldLabel}>Pulse</span>
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 3 }}>
          <input
            className={p.fieldInput}
            type="number"
            value={pulse}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => setSetting(tile.id, 'pulse', Number(e.target.value))}
            aria-label="Pulse width"
          />
          <span className={p.fieldUnit}>µs</span>
        </span>
      </div>
      <div className={p.fieldRow}>
        <span className={p.fieldLabel}>Period</span>
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 3 }}>
          <input
            className={p.fieldInput}
            type="number"
            value={period}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => setSetting(tile.id, 'period', Number(e.target.value))}
            aria-label="Pulse period"
          />
          <span className={p.fieldUnit}>µs</span>
        </span>
      </div>
      <div className={p.waveRow}>
        <button
          type="button"
          className={`${p.waveBtn} ${wave === 'square' ? p.waveActive : ''}`}
          title="Square pulse"
          aria-label="Square pulse"
          aria-pressed={wave === 'square'}
          onClick={(e) => {
            e.stopPropagation();
            setSetting(tile.id, 'wave', 'square');
          }}
        >
          <WaveSquare />
        </button>
        <button
          type="button"
          className={`${p.waveBtn} ${wave === 'triangle' ? p.waveActive : ''}`}
          title="Linear ramp"
          aria-label="Linear ramp"
          aria-pressed={wave === 'triangle'}
          onClick={(e) => {
            e.stopPropagation();
            setSetting(tile.id, 'wave', 'triangle');
          }}
        >
          <WaveTriangle />
        </button>
      </div>
    </Tile>
  );
}
