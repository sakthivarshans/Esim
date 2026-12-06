import React, { useRef } from 'react';
import styles from './BoardPanel.module.css';
import UnoBoard from './UnoBoard';
import ConnectionLayer from './ConnectionLayer';
import { useTilesStore, type TileDef, type TileType } from '../state/store';
import PushTile from '../tiles/parts/PushTile';
import LedTile from '../tiles/parts/LedTile';
import PotTile from '../tiles/parts/PotTile';
import PiezoTile from '../tiles/parts/PiezoTile';
import SerialTile from '../tiles/parts/SerialTile';
import SoftSerialTile from '../tiles/parts/SoftSerialTile';
import SpiTile from '../tiles/parts/SpiTile';
import I2cTile from '../tiles/parts/I2cTile';
import ServoTile from '../tiles/parts/ServoTile';
import MotorTile from '../tiles/parts/MotorTile';
import PulserTile from '../tiles/parts/PulserTile';
import FuncGenTile from '../tiles/parts/FuncGenTile';
import MeterTile from '../tiles/parts/MeterTile';

const REGISTRY: Record<TileType, React.FC<{ tile: TileDef }>> = {
  push: PushTile,
  led: LedTile,
  pot: PotTile,
  piezo: PiezoTile,
  serial: SerialTile,
  softserial: SoftSerialTile,
  spi: SpiTile,
  i2c: I2cTile,
  servo: ServoTile,
  motor: MotorTile,
  pulser: PulserTile,
  funcgen: FuncGenTile,
  meter: MeterTile,
};

function TileByType({ tile }: { tile: TileDef }) {
  const Comp = REGISTRY[tile.type];
  return <Comp tile={tile} />;
}

export default function BoardPanel() {
  const panelRef = useRef<HTMLDivElement>(null);
  const tiles = useTilesStore((s) => s.tiles);
  const byId = (id: string) => {
    const t = tiles.find((x) => x.id === id);
    if (!t) throw new Error(`Unknown tile: ${id}`);
    return t;
  };

  return (
    <section className={styles.boardPanel} ref={panelRef}>
      {/* Row 1 — top strip */}
      <div className={styles.topStrip}>
        <div className={styles.topSide}>
          <TileByType tile={byId('push01')} />
        </div>
        <div className={styles.topCenter}>
          <div className={styles.busCell}><TileByType tile={byId('serial')} /></div>
          <div className={styles.busCell}><TileByType tile={byId('softserial')} /></div>
          <div className={styles.busCell}><TileByType tile={byId('spi')} /></div>
          <div className={styles.busCell}><TileByType tile={byId('i2c')} /></div>
        </div>
        <div className={styles.topSide}>
          <TileByType tile={byId('led03top')} />
        </div>
      </div>

      {/* Row 2 — board with side stacks */}
      <div className={styles.middle}>
        <div className={styles.leftCol}>
          <TileByType tile={byId('push07')} />
          <TileByType tile={byId('pot1')} />
          <TileByType tile={byId('pot2')} />
          <TileByType tile={byId('pot3')} />
          <TileByType tile={byId('piezo1')} />
          <TileByType tile={byId('piezo2')} />
        </div>
        <div className={styles.centerCell}>
          <UnoBoard />
        </div>
        <div className={styles.rightCol}>
          <TileByType tile={byId('led04a')} />
          <TileByType tile={byId('led03b')} />
          <TileByType tile={byId('led04b')} />
          <TileByType tile={byId('led04c')} />
          <TileByType tile={byId('led04d')} />
          <TileByType tile={byId('led03c')} />
        </div>
      </div>

      {/* Row 3 — bottom strip */}
      <div className={styles.bottomStrip}>
        <div className={styles.bottomSide}>
          <TileByType tile={byId('piezo06')} />
        </div>
        <div className={styles.bottomCenter}>
          <div className={styles.bottomCell}><TileByType tile={byId('servo08')} /></div>
          <div className={styles.bottomCell}><TileByType tile={byId('motor02')} /></div>
          <div className={styles.bottomCell}><TileByType tile={byId('pulser08')} /></div>
          <div className={styles.bottomCell}><TileByType tile={byId('funcgenA2')} /></div>
        </div>
        <div className={styles.bottomRight}>
          <div className={styles.meterCell}><TileByType tile={byId('meterA1')} /></div>
          <div className={styles.meterCell}><TileByType tile={byId('meterA4')} /></div>
        </div>
      </div>

      <ConnectionLayer panelRef={panelRef} />
    </section>
  );
}
