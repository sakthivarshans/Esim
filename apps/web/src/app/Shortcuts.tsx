import { useEffect } from 'react';
import { startCompile } from '../build/compileAction';
import { gotoAdjacentDiagnostic, resetDiagnosticCursor } from '../code/errorNav';
import { useBuildStore } from '../state/buildStore';
import { useUIStore } from '../state/store';
import { useDialogStore } from '../state/dialogStore';

function isInEditor(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('.monaco-editor') !== null;
}

/**
 * Global shortcuts. They are registered once and stay out of the editor's way:
 * F8 and Ctrl+B are ours, Esc only collapses the drawer when the editor does
 * not need it.
 */
export default function Shortcuts() {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const key = event.key;

      if ((event.ctrlKey || event.metaKey) && !event.altKey && key.toLowerCase() === 'b') {
        event.preventDefault();
        event.stopPropagation();
        startCompile();
        return;
      }

      if (key === 'F8') {
        event.preventDefault();
        event.stopPropagation();
        gotoAdjacentDiagnostic(event.shiftKey ? -1 : 1);
        return;
      }

      if (key === 'Escape') {
        if (useDialogStore.getState().resetOpen) return;
        if (useUIStore.getState().menuOpen) {
          useUIStore.getState().setMenuOpen(null);
          return;
        }
        if (useBuildStore.getState().drawerOpen && !isInEditor(event.target)) {
          useBuildStore.getState().setDrawerOpen(false);
        }
      }
    };

    const unsubscribe = useBuildStore.subscribe((state, previous) => {
      if (state.status === 'compiling' && previous.status !== 'compiling') {
        resetDiagnosticCursor();
      }
    });

    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      unsubscribe();
    };
  }, []);

  return null;
}
