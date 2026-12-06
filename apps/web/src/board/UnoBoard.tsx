import styles from './UnoBoard.module.css';
import PinHeader, { type PinSpec } from './PinHeader';

const PITCH = 25.4;
const TOP_Y = 52;
const BOTTOM_Y = 482;

function topPins(): { a: PinSpec[]; b: PinSpec[] } {
  const aLabels = ['SCL', 'SDA', 'AREF', 'GND', '13', '12', '11', '10', '9', '8'];
  const bLabels = ['7', '6', '5', '4', '3', '2', '1', '0'];
  const pwm = new Set(['3', '5', '6', '9', '10', '11']);
  const a: PinSpec[] = aLabels.map((label, i) => ({
    id: /^\d+$/.test(label) ? `D${label}` : label,
    label,
    x: 150 + i * PITCH,
    pwm: pwm.has(label),
  }));
  const bStart = 620 - (bLabels.length - 1) * PITCH;
  const b: PinSpec[] = bLabels.map((label, i) => ({
    id: `D${label}`,
    label,
    x: bStart + i * PITCH,
    pwm: pwm.has(label),
  }));
  return { a, b };
}

function bottomPins(): { power: PinSpec[]; analog: PinSpec[] } {
  const powerLabels = ['IOREF', 'RESET', '3V3', '5V', 'GND', 'GND', 'VIN'];
  const power: PinSpec[] = powerLabels.map((label, i) => ({
    id: label,
    label,
    x: 270 + i * PITCH,
  }));
  const analogLabels = ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'];
  const analog: PinSpec[] = analogLabels.map((label, i) => ({
    id: label,
    label,
    x: 483.2 + i * PITCH,
  }));
  return { power, analog };
}

const MOUNTING_HOLES = [
  { x: 140, y: 70 },
  { x: 150, y: 455 },
  { x: 578, y: 400 },
  { x: 578, y: 100 },
];

function Icsp({ x, y }: { x: number; y: number }) {
  const cells = [0, 1, 2];
  return (
    <g data-part="icsp">
      <rect x={x - 6} y={y - 6} width={26} height={26} rx={2} fill="#2B3036" opacity={0.9} />
      {cells.map((c) =>
        [0, 1].map((r) => (
          <rect
            key={`${c}-${r}`}
            x={x + c * 7}
            y={y + r * 7}
            width={5}
            height={5}
            rx={1}
            fill="#B9BFC7"
          />
        ))
      )}
    </g>
  );
}

function Cap({ x, y }: { x: number; y: number }) {
  return (
    <g data-part="capacitor">
      <circle cx={x} cy={y} r={22} fill="url(#capGrad)" stroke="#B9BFC7" strokeWidth={1.5} />
      <circle cx={x} cy={y} r={22} fill="none" stroke="#FFFFFF" strokeWidth={1.2} strokeDasharray="8 22" opacity={0.6} />
      <circle cx={x} cy={y} r={15} fill="none" stroke="#C8CCD2" strokeWidth={1} />
    </g>
  );
}

export default function UnoBoard() {
  const top = topPins();
  const bottom = bottomPins();

  return (
    <svg
      className={styles.svg}
      viewBox="0 0 686 534"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Arduino Uno board"
    >
      <defs>
        <filter id="boardShadow" x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx={0} dy={7} stdDeviation={12} floodColor="#1E2A3A" floodOpacity={0.18} />
        </filter>
        <linearGradient id="usbGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E3E7EB" />
          <stop offset="100%" stopColor="#B9BFC7" />
        </linearGradient>
        <linearGradient id="brassGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#B88A5A" />
          <stop offset="100%" stopColor="#8F6A43" />
        </linearGradient>
        <radialGradient id="capGrad" cx="0.35" cy="0.3" r="0.85">
          <stop offset="0%" stopColor="#E7EAEE" />
          <stop offset="100%" stopColor="#C4C8CE" />
        </radialGradient>
      </defs>

      {/* Board body */}
      <rect x={0} y={0} width={686} height={534} rx={14} fill="#FAFBFC" stroke="#C2C8D0" strokeWidth={1.5} filter="url(#boardShadow)" />
      <rect x={6} y={6} width={674} height={522} rx={10} fill="none" stroke="#EDEFF2" strokeWidth={1} />

      {/* Mounting holes */}
      {MOUNTING_HOLES.map((h, i) => (
        <circle key={i} cx={h.x} cy={h.y} r={16} fill="#E5E8EC" stroke="#CBD0D7" strokeWidth={1.5} />
      ))}

      {/* Headers */}
      <PinHeader pins={top.a} y={TOP_Y} orientation="top" />
      <PinHeader pins={top.b} y={TOP_Y} orientation="top" />
      <PinHeader pins={bottom.power} y={BOTTOM_Y} orientation="bottom" />
      <PinHeader pins={bottom.analog} y={BOTTOM_Y} orientation="bottom" />

      {/* USB-B connector (left edge) */}
      <g data-part="usb">
        <rect x={0} y={155} width={122} height={100} rx={6} fill="url(#usbGrad)" stroke="#AAB0B8" strokeWidth={1.2} />
        <rect x={0} y={155} width={122} height={12} rx={6} fill="#EDF0F3" />
        <rect x={0} y={176} width={30} height={58} rx={3} fill="#8C939C" />
        <rect x={5} y={182} width={20} height={46} rx={2} fill="#6F7681" />
        <rect x={92} y={166} width={20} height={78} rx={2} fill="#CBD0D7" opacity={0.5} />
      </g>

      {/* DC barrel jack (lower-left) */}
      <g data-part="dc-jack">
        <rect x={0} y={425} width={74} height={58} rx={4} fill="#2B3036" />
        <rect x={26} y={434} width={44} height={40} rx={4} fill="url(#brassGrad)" />
        <rect x={42} y={446} width={14} height={16} rx={2} fill="#1A1D20" />
      </g>

      {/* 16 MHz crystal */}
      <g data-part="crystal">
        <ellipse cx={255} cy={128} rx={30} ry={13} fill="#D9C5B2" stroke="#C4B09D" strokeWidth={1} />
        <text x={255} y={131} textAnchor="middle" fontSize={6} fontFamily="'JetBrains Mono', monospace" fill="#6B5A4A">
          16.000
        </text>
      </g>

      {/* Ceramic resonator */}
      <g data-part="resonator">
        <rect x={185} y={152} width={44} height={16} rx={3} fill="#C9A88E" stroke="#B89A7E" strokeWidth={1} />
        <path d="M196 168v6M207 168v6M218 168v6" stroke="#9AA3AF" strokeWidth={1.5} strokeLinecap="round" />
      </g>

      {/* ATmega328P */}
      <g data-part="atmega328p">
        <rect x={255} y={225} width={90} height={90} rx={3} fill="#EDEFF2" stroke="#C6CBD2" strokeWidth={1.2} />
        {Array.from({ length: 8 }, (_, i) => (
          <g key={i}>
            <rect x={262 + i * 10.5} y={220} width={5} height={6} rx={1} fill="#C6CBD2" />
            <rect x={262 + i * 10.5} y={314} width={5} height={6} rx={1} fill="#C6CBD2" />
            <rect x={250} y={232 + i * 10.5} width={6} height={5} rx={1} fill="#C6CBD2" />
            <rect x={344} y={232 + i * 10.5} width={6} height={5} rx={1} fill="#C6CBD2" />
          </g>
        ))}
        <circle cx={264} cy={234} r={2.5} fill="#9AA3AF" />
        <text x={300} y={272} textAnchor="middle" fontSize={8} fontFamily="'JetBrains Mono', monospace" fill="#5F6874">
          ATmega328P
        </text>
      </g>

      {/* ATmega16U2 */}
      <g data-part="atmega16u2">
        <rect x={150} y={300} width={52} height={52} rx={2} fill="#EDEFF2" stroke="#C6CBD2" strokeWidth={1.2} />
        {Array.from({ length: 5 }, (_, i) => (
          <g key={i}>
            <rect x={156 + i * 9} y={295} width={4} height={5} rx={1} fill="#C6CBD2" />
            <rect x={156 + i * 9} y={352} width={4} height={5} rx={1} fill="#C6CBD2" />
          </g>
        ))}
        <text x={176} y={329} textAnchor="middle" fontSize={7} fontFamily="'JetBrains Mono', monospace" fill="#5F6874">
          16U2
        </text>
      </g>

      {/* ICSP headers */}
      <Icsp x={362} y={205} />
      <Icsp x={206} y={300} />

      {/* Voltage regulator */}
      <g data-part="regulator">
        <rect x={430} y={352} width={16} height={10} rx={1} fill="#4A5058" />
        <rect x={428} y={360} width={26} height={44} rx={2} fill="#3A4048" />
      </g>

      {/* Certification silkscreen */}
      <g data-part="marks">
        <rect x={462} y={316} width={20} height={13} rx={2} fill="none" stroke="#C9CED5" strokeWidth={1} />
        <text x={472} y={326} textAnchor="middle" fontSize={7} fontFamily="'JetBrains Mono', monospace" fill="#6B7280">
          CE
        </text>
        <text x={497} y={326} textAnchor="middle" fontSize={7} fontFamily="'JetBrains Mono', monospace" fill="#6B7280">
          FCC
        </text>
        <path d="M455 336h56" stroke="#E1E4E9" strokeWidth={1} strokeLinecap="round" />
      </g>

      {/* Arduino infinity mark */}
      <g data-part="logo" opacity={0.5}>
        <path
          d="M545 250c-8-11-21-11-21 0s13 11 21 0 21-11 21 0-13 11-21 0z"
          fill="none"
          stroke="#9AA3AF"
          strokeWidth={2}
          strokeLinecap="round"
        />
        <text x={565} y={272} textAnchor="middle" fontSize={6} fontFamily="'JetBrains Mono', monospace" fill="#6B7280" letterSpacing="0.5">
          MADE IN ITALY
        </text>
      </g>

      {/* Electrolytic capacitors */}
      <Cap x={200} y={415} />
      <Cap x={248} y={415} />

      {/* Reset button */}
      <g data-part="reset">
        <circle cx={95} cy={85} r={15} fill="#E9EBEE" stroke="#C6CBD2" strokeWidth={1.2} />
        <circle cx={95} cy={85} r={9} fill="#C6CBD2" />
        <circle cx={95} cy={85} r={4} fill="#6B7280" />
      </g>

      {/* Status LEDs */}
      <g data-part="leds">
        {[
          { x: 380, label: 'L', lit: false },
          { x: 400, label: 'TX', lit: false },
          { x: 420, label: 'RX', lit: false },
          { x: 440, label: 'ON', lit: true },
        ].map((led) => (
          <g key={led.label}>
            <rect x={led.x} y={110} width={10} height={6} rx={1} fill={led.lit ? '#8FE3B0' : '#C6CBD2'} />
            <text x={led.x + 5} y={126} textAnchor="middle" fontSize={6} fontFamily="'JetBrains Mono', monospace" fill="#6B7280">
              {led.label}
            </text>
          </g>
        ))}
      </g>

      {/* Silkscreen */}
      <text x={385} y={18} textAnchor="middle" fontSize={8} fontFamily="'JetBrains Mono', monospace" fill="#6B7280" letterSpacing="0.5">
        DIGITAL (PWM~)
      </text>
      <text x={359} y={466} textAnchor="middle" fontSize={8} fontFamily="'JetBrains Mono', monospace" fill="#6B7280" letterSpacing="0.5">
        POWER
      </text>
      <text x={546} y={466} textAnchor="middle" fontSize={8} fontFamily="'JetBrains Mono', monospace" fill="#6B7280" letterSpacing="0.5">
        ANALOG IN
      </text>
      <text x={405} y={198} fontSize={9} fontFamily="'JetBrains Mono', monospace" fill="#6B7280" letterSpacing="1">
        ARDUINO
      </text>
      <text x={405} y={216} fontSize={13} fontWeight={600} fontFamily="'JetBrains Mono', monospace" fill="#6B7280" letterSpacing="1">
        UNO
      </text>
    </svg>
  );
}
