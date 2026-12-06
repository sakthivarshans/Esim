import { useCallback, useEffect, useState } from 'react';
import styles from './ConnectionLayer.module.css';
import { useTilesStore } from '../state/store';

interface Wire {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  mode: 'hv' | 'vh';
}

type Point = [number, number];

function roundedPath(points: Point[], radius = 8): string {
  const pts = points.filter((p, i) => i === 0 || p[0] !== points[i - 1][0] || p[1] !== points[i - 1][1]);
  if (pts.length < 2) return '';
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1];
    const [cx, cy] = pts[i];
    const [nx, ny] = pts[i + 1];
    const lenIn = Math.hypot(cx - px, cy - py);
    const lenOut = Math.hypot(nx - cx, ny - cy);
    const r = Math.max(0, Math.min(radius, lenIn / 2, lenOut / 2));
    if (r === 0) {
      d += ` L ${cx} ${cy}`;
      continue;
    }
    const inX = cx + ((px - cx) / lenIn) * r;
    const inY = cy + ((py - cy) / lenIn) * r;
    const outX = cx + ((nx - cx) / lenOut) * r;
    const outY = cy + ((ny - cy) / lenOut) * r;
    d += ` L ${inX} ${inY} Q ${cx} ${cy} ${outX} ${outY}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last[0]} ${last[1]}`;
  return d;
}

function wirePath(w: Wire): string {
  if (w.mode === 'vh') {
    const midY = (w.y1 + w.y2) / 2;
    return roundedPath([
      [w.x1, w.y1],
      [w.x1, midY],
      [w.x2, midY],
      [w.x2, w.y2],
    ]);
  }
  const midX = (w.x1 + w.x2) / 2;
  return roundedPath([
    [w.x1, w.y1],
    [midX, w.y1],
    [midX, w.y2],
    [w.x2, w.y2],
  ]);
}

interface ConnectionLayerProps {
  panelRef: React.RefObject<HTMLDivElement | null>;
}

export default function ConnectionLayer({ panelRef }: ConnectionLayerProps) {
  const tiles = useTilesStore((s) => s.tiles);
  const [wires, setWires] = useState<Wire[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });

  const recompute = useCallback(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const pr = panel.getBoundingClientRect();
    setSize({ w: panel.clientWidth, h: panel.clientHeight });

    const nodes = panel.querySelectorAll<HTMLElement>('[data-target]');
    const result: Wire[] = [];
    nodes.forEach((el) => {
      const target = el.dataset.target;
      if (!target) return;
      const pin = panel.querySelector<SVGElement>(`[data-pin-id="${target}"]`);
      if (!pin) return;
      const br = el.getBoundingClientRect();
      const phr = pin.getBoundingClientRect();
      const x1 = br.right - pr.left;
      const y1 = br.top + br.height / 2 - pr.top;
      const x2 = phr.left + phr.width / 2 - pr.left;
      const y2 = phr.top + phr.height / 2 - pr.top;
      const signal = Number(el.dataset.signal ?? 1);
      const mode: Wire['mode'] = y2 > y1 && y2 - y1 < 170 ? 'vh' : 'hv';
      result.push({
        id: `${el.dataset.badgeId}-${target}`,
        x1,
        y1,
        x2,
        y2,
        color: `var(--sig-${signal})`,
        mode,
      });
    });
    setWires(result);
  }, [panelRef]);

  useEffect(() => {
    let raf = 0;
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(recompute);
    };
    schedule();
    const ro = new ResizeObserver(schedule);
    if (panelRef.current) ro.observe(panelRef.current);
    window.addEventListener('resize', schedule);
    void document.fonts?.ready.then(schedule);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [recompute, panelRef]);

  useEffect(() => {
    const t = window.setTimeout(recompute, 0);
    return () => window.clearTimeout(t);
  }, [tiles, recompute]);

  return (
    <svg
      className={styles.layer}
      viewBox={`0 0 ${Math.max(size.w, 1)} ${Math.max(size.h, 1)}`}
      width="100%"
      height="100%"
      aria-hidden="true"
    >
      {wires.map((w) => (
        <g key={w.id}>
          <path
            d={wirePath(w)}
            fill="none"
            stroke={w.color}
            strokeWidth={1.1}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.55}
          />
          <circle cx={w.x2} cy={w.y2} r={2.2} fill={w.color} opacity={0.8} />
        </g>
      ))}
    </svg>
  );
}
