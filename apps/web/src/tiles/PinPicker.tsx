import { useEffect, useRef } from 'react';
import styles from './PinPicker.module.css';
import { pinOptionsFor } from './signals';
import { useTilesStore } from '../state/store';

interface PinPickerProps {
  tileId: string;
  tileType: string;
  pinIndex: number;
  current: string;
  onClose: () => void;
}

export default function PinPicker({ tileId, tileType, pinIndex, current, onClose }: PinPickerProps) {
  const setTilePin = useTilesStore((s) => s.setTilePin);
  const ref = useRef<HTMLDivElement>(null);
  const options = pinOptionsFor(tileType);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div className={styles.picker} ref={ref} role="listbox" aria-label="Select pin">
      {options.map((opt) => (
        <button
          key={opt.target}
          type="button"
          role="option"
          aria-selected={opt.target === current}
          className={`${styles.option} ${opt.target === current ? styles.selected : ''}`}
          onClick={() => {
            setTilePin(tileId, pinIndex, opt.target);
            onClose();
          }}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
