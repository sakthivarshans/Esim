import { useEffect, useRef } from 'react';
import styles from './ResetSketchDialog.module.css';
import { useDialogStore } from '../state/dialogStore';
import { useCodeStore } from '../state/codeStore';
import { useBuildStore } from '../state/buildStore';

/**
 * File → Reset sketch. Replaces the editor text with the shipped example and
 * throws away the previous build, after an explicit confirmation.
 */
export default function ResetSketchDialog() {
  const open = useDialogStore((state) => state.resetOpen);
  const close = useDialogStore((state) => state.closeReset);
  const resetCode = useCodeStore((state) => state.resetCode);
  const resetBuild = useBuildStore((state) => state.reset);
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    confirmRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        close();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [open, close]);

  if (!open) return null;

  const confirm = () => {
    resetCode();
    resetBuild();
    close();
  };

  return (
    <div className={styles.backdrop} onMouseDown={close} role="presentation">
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="reset-title"
        aria-describedby="reset-body"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 className={styles.title} id="reset-title">
          Reset sketch?
        </h2>
        <p className={styles.body} id="reset-body">
          This replaces the editor with the example sketch and clears the last build. Your current
          code cannot be recovered.
        </p>
        <div className={styles.actions}>
          <button type="button" className={styles.cancel} onClick={close}>
            Cancel
          </button>
          <button type="button" className={styles.confirm} ref={confirmRef} onClick={confirm}>
            Reset sketch
          </button>
        </div>
      </div>
    </div>
  );
}
