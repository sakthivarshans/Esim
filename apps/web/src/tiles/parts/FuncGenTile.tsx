import React from 'react';
import Tile from '../Tile';
import p from './parts.module.css';
import { useTilesStore, type TileDef } from '../../state/store';
import { WaveSquare, WaveTriangle, WaveSine } from './partIcons';

export default function FuncGenTile({ tile }: { tile: TileDef }) {
  const setSetting = useTilesStore((s) => s.setTileSetting);
  const period = Number(tile.settings.period ?? 10000);
  const wave = String(tile.settings.wave ?? 'square');

  const waves: Array<{ id: string; icon: React.ReactNode; label: string }> = [
    { id: 'square', icon: <WaveSquare />, label: 'Square' },
    { id: 'triangle', icon: <WaveTriangle />, label: 'Triangle' },
    { id: 'sine', icon: <WaveSine />, label: 'Sine' },
  ];

  return (
    <Tile tile={tile}>
      <div className={p.fieldRow}>
        <span className={p.fieldLabel}>Period</span>
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 3 }}>
          <input
            className={p.fieldInput}
            type="number"
            value={period}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => setSetting(tile.id, 'period', Number(e.target.value))}
            aria-label="Waveform period"
          />
          <span className={p.fieldUnit}>µs</span>
        </span>
      </div>
      <div className={p.waveRow}>
        {waves.map((w) => (
          <button
            key={w.id}
            type="button"
            className={`${p.waveBtn} ${wave === w.id ? p.waveActive : ''}`}
            title={w.label}
            aria-label={`${w.label} wave`}
            aria-pressed={wave === w.id}
            onClick={(e) => {
              e.stopPropagation();
              setSetting(tile.id, 'wave', w.id);
            }}
          >
            {w.icon}
          </button>
        ))}
      </div>
    </Tile>
  );
}
