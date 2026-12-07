import { useEffect, useRef, useState } from 'react';
import styles from './BuildOutput.module.css';
import { useBuildStore, type BuildState } from '../state/buildStore';
import { revealLine } from '../code/editorBridge';
import { IconChevron } from '../menu/icons';
import type { Diagnostic } from './types';

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

/** The one-line summary shown in the collapsed bar. */
export function buildStatusText(
  state: Pick<BuildState, 'status' | 'message' | 'errors' | 'warnings' | 'stats' | 'cached'>
): string {
  switch (state.status) {
    case 'idle':
      return 'Not compiled';
    case 'compiling':
      return 'Compiling…';
    case 'stale':
      return 'Code changed since last build';
    case 'error':
      return state.message ?? 'Compile failed';
    case 'failed':
      if (state.errors.length === 0 && state.warnings.length === 0) return 'Compile failed';
      if (state.errors.length === 0) return plural(state.warnings.length, 'warning');
      return [
        plural(state.errors.length, 'error'),
        state.warnings.length > 0 ? plural(state.warnings.length, 'warning') : null,
      ]
        .filter(Boolean)
        .join(', ');
    case 'success': {
      const stats = state.stats;
      if (!stats) return 'Compiled';
      const cached = state.cached ? ' · cached' : '';
      return `Compiled · ${stats.flashBytes} bytes (${stats.flashPct}%) flash · ${stats.ramBytes} bytes (${stats.ramPct}%) RAM${cached}`;
    }
    default:
      return 'Not compiled';
  }
}

function barTone(pct: number): string {
  if (pct > 95) return styles.barRed;
  if (pct > 80) return styles.barAmber;
  return styles.barOk;
}

function MemoryBar({
  label,
  pct,
  bytes,
  max,
}: {
  label: string;
  pct: number;
  bytes: number;
  max: number;
}) {
  return (
    <span className={styles.barGroup} title={`${label}: ${bytes} of ${max} bytes (${pct}%)`}>
      <span className={styles.barLabel}>{label}</span>
      <span className={styles.barTrack} aria-hidden="true">
        <span
          className={`${styles.barFill} ${barTone(pct)}`}
          style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
        />
      </span>
      <span className={styles.barPct}>{pct}%</span>
    </span>
  );
}

function DiagnosticRow({ diag }: { diag: Diagnostic }) {
  return (
    <button
      type="button"
      className={styles.row}
      onClick={() => revealLine(diag.line, diag.col)}
      title={`Go to line ${diag.line}`}
    >
      <span
        className={`${styles.severityDot} ${
          diag.severity === 'warning' ? styles.severityWarning : styles.severityError
        }`}
        aria-hidden="true"
      />
      <span className={styles.location}>
        {diag.line}:{diag.col}
      </span>
      <span className={styles.message}>
        {diag.message}
        {diag.hint ? <span className={styles.hint}>{diag.hint}</span> : null}
      </span>
    </button>
  );
}

export default function BuildOutput() {
  const open = useBuildStore((state) => state.drawerOpen);
  const toggle = useBuildStore((state) => state.toggleDrawer);
  const status = useBuildStore((state) => state.status);
  const errors = useBuildStore((state) => state.errors);
  const warnings = useBuildStore((state) => state.warnings);
  const stats = useBuildStore((state) => state.stats);
  const message = useBuildStore((state) => state.message);
  const cached = useBuildStore((state) => state.cached);

  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const rows = [...errors, ...warnings].sort((a, b) => a.line - b.line);
  const text = buildStatusText({ status, message, errors, warnings, stats, cached });

  const copy = async () => {
    const body = rows
      .map(
        (diag) =>
          `${diag.file}:${diag.line}:${diag.col} ${diag.severity}: ${diag.message}${
            diag.hint ? `\n  ${diag.hint}` : ''
          }`
      )
      .join('\n');

    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1200);
    } catch {
      // Clipboard permission can be denied; the diagnostics stay on screen.
      setCopied(false);
    }
  };

  return (
    <section
      className={`${styles.drawer} ${open ? styles.open : ''}`}
      aria-label="Build Output"
      data-testid="build-output"
    >
      <div className={styles.bar}>
        <button
          type="button"
          className={styles.status}
          onClick={toggle}
          aria-expanded={open}
          aria-controls="build-output-list"
          title={open ? 'Collapse Build Output' : 'Expand Build Output'}
        >
          <span
            className={`${styles.stateDot} ${
              status === 'compiling'
                ? styles.stateCompiling
                : status === 'success'
                  ? styles.stateSuccess
                  : status === 'stale'
                    ? styles.stateStale
                    : status === 'failed' || status === 'error'
                      ? styles.stateFailed
                      : styles.stateIdle
            }`}
            aria-hidden="true"
          />
          <span
            className={`${styles.statusText} ${
              status === 'failed' && errors.length > 0
                ? styles.statusFailed
                : status === 'failed'
                  ? styles.statusWarningOnly
                  : ''
            }`}
            data-testid="build-status"
          >
            {text}
          </span>
        </button>

        <button
          type="button"
          className={styles.action}
          onClick={copy}
          disabled={rows.length === 0}
          title="Copy diagnostics"
        >
          {copied ? 'Copied' : 'Copy'}
        </button>

        <button
          type="button"
          className={styles.chevron}
          onClick={toggle}
          aria-label={open ? 'Collapse Build Output' : 'Expand Build Output'}
          title={open ? 'Collapse Build Output' : 'Expand Build Output'}
        >
          <IconChevron dir={open ? 'down' : 'up'} />
        </button>
      </div>

      <div className={styles.barsRow} hidden={!open}>
        {stats ? (
          <>
            <MemoryBar
              label="Flash"
              pct={stats.flashPct}
              bytes={stats.flashBytes}
              max={stats.flashMax}
            />
            <MemoryBar label="RAM" pct={stats.ramPct} bytes={stats.ramBytes} max={stats.ramMax} />
          </>
        ) : (
          <span className={styles.barsEmpty}>Memory usage appears after a successful build.</span>
        )}
      </div>

      <div className={styles.list} id="build-output-list" hidden={!open}>
        {rows.length > 0 ? (
          rows.map((diag, index) => (
            <DiagnosticRow key={`${diag.file}:${diag.line}:${diag.col}:${index}`} diag={diag} />
          ))
        ) : (
          <p className={styles.empty}>
            {status === 'success'
              ? 'No problems found.'
              : status === 'idle'
                ? 'Press Compile to check your sketch.'
                : 'Nothing to show yet.'}
          </p>
        )}
      </div>
    </section>
  );
}
