
const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export function IconUndo() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" {...S} aria-hidden="true">
      <path d="M3 6h6a3 3 0 0 1 0 6H6" />
      <path d="M5.5 3.5 3 6l2.5 2.5" />
    </svg>
  );
}

export function IconRedo() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" {...S} aria-hidden="true">
      <path d="M13 6H7a3 3 0 0 0 0 6h3" />
      <path d="M10.5 3.5 13 6l-2.5 2.5" />
    </svg>
  );
}

export function IconStepIn() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" {...S} aria-hidden="true">
      <path d="M3 3v10" />
      <path d="M6 5l4 3-4 3z" />
    </svg>
  );
}

export function IconStepOver() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" {...S} aria-hidden="true">
      <path d="M3 3a6 6 0 0 0 0 10h7" />
      <path d="M7 10l3 3-3 3" transform="translate(0,-3)" />
    </svg>
  );
}

export function IconStepOut() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" {...S} aria-hidden="true">
      <path d="M5 3v10" />
      <path d="M12 5l-4 3 4 3z" />
    </svg>
  );
}

export function IconStepBack() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" {...S} aria-hidden="true">
      <path d="M10 3l-4 5 4 5z" />
    </svg>
  );
}

export function IconStepForward() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" {...S} aria-hidden="true">
      <path d="M6 3l4 5-4 5z" />
    </svg>
  );
}

export function IconStop() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="4" y="4" width="8" height="8" rx="1.5" fill="currentColor" />
    </svg>
  );
}

export function IconDownload() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" {...S} aria-hidden="true">
      <path d="M8 3v7" />
      <path d="M5 7l3 3 3-3" />
      <path d="M3 13h10" />
    </svg>
  );
}

export function IconUp() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" {...S} aria-hidden="true">
      <path d="M8 12V4" />
      <path d="M4.5 7.5 8 4l3.5 3.5" />
    </svg>
  );
}

export function IconDown() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" {...S} aria-hidden="true">
      <path d="M8 4v8" />
      <path d="M4.5 8.5 8 12l3.5-3.5" />
    </svg>
  );
}

export function IconChevron({ dir = 'down' }: { dir?: 'up' | 'down' }) {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" {...S} aria-hidden="true" style={{ transform: dir === 'up' ? 'rotate(180deg)' : undefined }}>
      <path d="M4 6l4 4 4-4" />
    </svg>
  );
}

export function IconCompile() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" {...S} aria-hidden="true">
      <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
    </svg>
  );
}
