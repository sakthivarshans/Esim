import { useState } from 'react';
import styles from './PinBadge.module.css';
import type { TilePin } from '../state/store';
import { signalColor, signalInk } from './signals';
import PinPicker from './PinPicker';

interface PinBadgeProps {
  tileId: string;
  tileType: string;
  pin: TilePin;
  pinIndex: number;
}

export default function PinBadge({ tileId, tileType, pin, pinIndex }: PinBadgeProps) {
  const [open, setOpen] = useState(false);
  const color = signalColor(pin.signal);
  const ink = signalInk(pin.signal);
  const connected = Boolean(pin.connected);

  return (
    <span className={styles.wrap}>
      <button
        type="button"
        className={styles.badge}
        style={{ color: ink, borderColor: color }}
        title={`Pin ${pin.label}${pin.target ? ` → ${pin.target}` : ''}`}
        aria-label={`Change pin for ${tileType}, currently ${pin.label}`}
        data-badge-id={`${tileId}-${pinIndex}`}
        data-target={connected ? pin.target : undefined}
        data-signal={pin.signal}
        onClick={() => setOpen((v) => !v)}
      >
        {pin.label}
      </button>
      {open ? (
        <PinPicker
          tileId={tileId}
          tileType={tileType}
          pinIndex={pinIndex}
          current={pin.target ?? ''}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </span>
  );
}
