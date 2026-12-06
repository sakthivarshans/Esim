import Tile from '../Tile';
import p from './parts.module.css';
import type { TileDef } from '../../state/store';

export default function MotorTile({ tile }: { tile: TileDef }) {
  const rpm = Number(tile.settings.rpm ?? 0);

  return (
    <Tile tile={tile}>
      <svg className={p.graphic} width="32" height="32" viewBox="0 0 42 42" aria-hidden="true">
        <circle cx="21" cy="21" r="17" fill="#EEF0F3" stroke="#B9BFC7" strokeWidth="1.5" />
        <circle cx="21" cy="21" r="12" fill="none" stroke="#D8DCE1" strokeWidth="1.5" />
        <g className={p.spin}>
          <path d="M21 21 L21 9 M21 21 L31.5 15.75 M21 21 L31.5 26.25 M21 21 L10.5 26.25 M21 21 L10.5 15.75" stroke="#8A929C" strokeWidth="1.5" strokeLinecap="round" />
        </g>
        <circle cx="21" cy="21" r="3" fill="#8A929C" />
      </svg>
      <div className={p.angle}>{rpm} RPM</div>
    </Tile>
  );
}
