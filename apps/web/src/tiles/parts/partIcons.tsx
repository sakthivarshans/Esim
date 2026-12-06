
const S = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

export function MomentaryIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" {...S} aria-hidden="true">
      <circle cx="8" cy="8" r="4.5" />
      <path d="M8 1.5v2" />
    </svg>
  );
}

export function LatchIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" {...S} aria-hidden="true">
      <rect x="3.5" y="3.5" width="9" height="9" rx="2" />
      <path d="M6 8h4" />
    </svg>
  );
}

export function WaveSquare() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" {...S} aria-hidden="true">
      <path d="M2 11V5h4v6h4V5h4" />
    </svg>
  );
}

export function WaveTriangle() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" {...S} aria-hidden="true">
      <path d="M2 11l3-6 3 6 3-6 3 6" />
    </svg>
  );
}

export function WaveSine() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" {...S} aria-hidden="true">
      <path d="M2 8c1.5-4 3-4 4.5 0S9.5 12 11 8s1.5-4 3 0" />
    </svg>
  );
}

export function CollapseIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 16 16"
      {...S}
      aria-hidden="true"
      style={{ transform: open ? 'rotate(180deg)' : undefined }}
    >
      <path d="M4 6l4 4 4-4" />
    </svg>
  );
}
