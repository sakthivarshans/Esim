import { useState } from 'react';
import Tile from '../Tile';
import p from './parts.module.css';
import s from './slider.module.css';
import { useTilesStore, type TileDef } from '../../state/store';
import { CollapseIcon } from './partIcons';

export default function PotTile({ tile }: { tile: TileDef }) {
  const setSetting = useTilesStore((s) => s.setTileSetting);
  const value = Number(tile.settings.value ?? 0);
  const [open, setOpen] = useState(true);
  const angle = (value / 1023) * 270 - 135;

  return (
    <Tile tile={tile}>
      <div className={p.fieldRow}>
        <button
          type="button"
          className={p.waveBtn}
          title={open ? 'Collapse' : 'Expand'}
          aria-label="Toggle potentiometer graphic"
          onClick={(e) => {
            e.stopPropagation();
            setOpen((v) => !v);
          }}
        >
          <CollapseIcon open={open} />
        </button>
        <span className={p.fieldUnit}>{value}</span>
      </div>
      {open ? (
        <svg className={p.graphic} width="58" height="22" viewBox="0 0 58 22" aria-hidden="true">
          <rect x="8" y="3" width="30" height="15" rx="2" fill="#E7EDF8" stroke="#8FA0BC" strokeWidth="1.2" />
          <circle cx="23" cy="10.5" r="5.2" fill="#F7F9FD" stroke="#7E90AE" strokeWidth="1.2" />
          <line
            x1="23"
            y1="10.5"
            x2={23 + 3.6 * Math.cos(((angle - 90) * Math.PI) / 180)}
            y2={10.5 + 3.6 * Math.sin(((angle - 90) * Math.PI) / 180)}
            stroke="#2F6BFF"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path d="M12 15.5v3M23 15.5v3M34 15.5v3" stroke="#9AA6B8" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M45 7v8M43 12h4" stroke="#9AA6B8" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      ) : null}
      <input
        type="range"
        min={0}
        max={1023}
        value={value}
        className={s.slider}
        aria-label="Potentiometer value"
        onChange={(e) => setSetting(tile.id, 'value', Number(e.target.value))}
        onClick={(e) => e.stopPropagation()}
      />
    </Tile>
  );
}
