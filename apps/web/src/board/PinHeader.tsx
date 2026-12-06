import styles from './PinHeader.module.css';

export interface PinSpec {
  id: string;
  label: string;
  x: number;
  pwm?: boolean;
}

interface PinHeaderProps {
  pins: PinSpec[];
  y: number;
  orientation: 'top' | 'bottom';
}

export default function PinHeader({ pins, y, orientation }: PinHeaderProps) {
  if (pins.length === 0) return null;
  const pad = 12;
  const minX = Math.min(...pins.map((p) => p.x)) - pad;
  const maxX = Math.max(...pins.map((p) => p.x)) + pad;
  const labelY = orientation === 'top' ? y - 12 : y + 20;

  return (
    <g>
      <rect x={minX} y={y - 8} width={maxX - minX} height={16} rx={2.5} fill="#DADEE4" />
      {pins.map((pin) => (
        <g key={`${pin.id}-${pin.x}`}>
          <rect
            x={pin.x - 4}
            y={y - 6}
            width={8}
            height={12}
            rx={1}
            fill="#3B424B"
            stroke="#2B3138"
            strokeWidth={0.6}
          />
          <rect x={pin.x - 4} y={y - 6} width={8} height={3} rx={1} fill="#5A626C" opacity={0.7} />
          <text
            x={pin.x}
            y={labelY}
            textAnchor="middle"
            fontSize={8}
            fontFamily="'JetBrains Mono', monospace"
            fill="#7C8590"
          >
            {pin.label}
          </text>
          {pin.pwm ? (
            <text
              x={pin.x + 8}
              y={labelY - 1}
              textAnchor="middle"
              fontSize={6}
              fontFamily="'JetBrains Mono', monospace"
              fill="#A9B0BA"
            >
              ~
            </text>
          ) : null}
          <circle
            cx={pin.x}
            cy={y}
            r={11}
            fill="transparent"
            className={styles.hit}
            data-pin-id={pin.id}
            data-pin-label={pin.label}
          />
        </g>
      ))}
    </g>
  );
}
