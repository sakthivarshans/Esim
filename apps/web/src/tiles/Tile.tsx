import React from 'react';
import styles from './Tile.module.css';
import type { TileDef } from '../state/store';
import PinBadge from './PinBadge';
import { useUIStore } from '../state/store';

interface TileProps {
  tile: TileDef;
  children?: React.ReactNode;
  className?: string;
  dot?: string;
  splitBadges?: boolean;
  hidePins?: boolean;
}

export default function Tile({ tile, children, className, dot, splitBadges, hidePins }: TileProps) {
  const selected = useUIStore((s) => s.selectedTile);
  const selectTile = useUIStore((s) => s.selectTile);
  const isSelected = selected === tile.id;

  const renderBadge = (pinIndex: number) => {
    const pin = tile.pins[pinIndex];
    if (!pin) return null;
    return (
      <PinBadge
        key={`${pin.label}-${pinIndex}`}
        tileId={tile.id}
        tileType={tile.type}
        pin={pin}
        pinIndex={pinIndex}
      />
    );
  };

  return (
    <div
      className={`${styles.tile} ${isSelected ? styles.selected : ''} ${className ?? ''}`}
      data-tile-id={tile.id}
      onClick={() => selectTile(isSelected ? null : tile.id)}
    >
      <div className={styles.header}>
        {splitBadges && !hidePins ? <div className={styles.badges}>{renderBadge(0)}</div> : null}
        <span className={styles.labelGroup}>
          {!splitBadges && dot ? <span className={styles.dot} style={{ background: dot }} /> : null}
          <span className={styles.label} title={tile.label}>{tile.label}</span>
        </span>
        {hidePins ? null : (
          <div className={styles.badges}>
            {splitBadges
              ? tile.pins.slice(1).map((_, i) => renderBadge(i + 1))
              : tile.pins.map((_, i) => renderBadge(i))}
          </div>
        )}
      </div>
      <div className={styles.body}>{children}</div>
    </div>
  );
}
