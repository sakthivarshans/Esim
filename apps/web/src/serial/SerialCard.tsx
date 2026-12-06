import { useState } from 'react';
import styles from './SerialCard.module.css';
import { useUIStore } from '../state/store';
import { IconChevron } from '../menu/icons';

export default function SerialCard() {
  const expanded = useUIStore((s) => s.serialExpanded);
  const toggleExpanded = useUIStore((s) => s.toggleSerialExpanded);
  const serialLine = useUIStore((s) => s.serialLine);
  const setSerialLine = useUIStore((s) => s.setSerialLine);
  const [input, setInput] = useState('');
  const [log, setLog] = useState<string[]>(['count= 18']);

  const send = () => {
    if (!input.trim()) return;
    setLog((prev) => [...prev.slice(-199), input]);
    setSerialLine(input);
    setInput('');
  };

  return (
    <div className={`${styles.wrap} ${expanded ? styles.expanded : ''}`}>
      {expanded ? (
        <div className={styles.log}>
          {log.map((line, i) => (
            <div key={i} className={styles.logLine}>
              {line}
            </div>
          ))}
        </div>
      ) : null}
      <div className={styles.card} onClick={toggleExpanded}>
        <button
          type="button"
          className={styles.line}
          title="Serial Monitor"
          onClick={(e) => {
            e.stopPropagation();
            toggleExpanded();
          }}
        >
          {serialLine}
        </button>
        <div className={styles.controls} onClick={(e) => e.stopPropagation()}>
          <input
            className={styles.input}
            value={input}
            placeholder="Message"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') send();
            }}
            aria-label="Serial input"
          />
          <button type="button" className={styles.send} onClick={send}>
            Send
          </button>
          <span className={styles.baud}>9600</span>
          <button
            type="button"
            className={styles.chevron}
            title={expanded ? 'Collapse' : 'Expand'}
            aria-label={expanded ? 'Collapse serial monitor' : 'Expand serial monitor'}
            onClick={toggleExpanded}
          >
            <IconChevron dir={expanded ? 'down' : 'up'} />
          </button>
        </div>
      </div>
    </div>
  );
}
