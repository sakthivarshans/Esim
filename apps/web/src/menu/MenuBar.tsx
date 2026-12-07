import styles from './MenuBar.module.css';
import Menu, { MENUS } from './Menu';
import ToolbarPill, { IconButton } from './ToolbarPill';
import { useUIStore } from '../state/store';
import { useBuildStore, type BuildStatus } from '../state/buildStore';
import { useDialogStore } from '../state/dialogStore';
import { startCompile } from '../build/compileAction';
import {
  IconUndo,
  IconRedo,
  IconStepIn,
  IconStepOver,
  IconStepOut,
  IconStepBack,
  IconStepForward,
  IconStop,
  IconDownload,
  IconUp,
  IconDown,
  IconCompile,
} from './icons';

function dotClass(status: BuildStatus): string {
  switch (status) {
    case 'compiling':
      return styles.dotCompiling;
    case 'success':
      return styles.dotSuccess;
    case 'stale':
      return styles.dotStale;
    case 'failed':
    case 'error':
      return styles.dotFailed;
    default:
      return styles.dotIdle;
  }
}

/** Compile lives at the head of the run-group pill, with a build-state dot. */
function CompileButton() {
  const status = useBuildStore((state) => state.status);
  const compiling = status === 'compiling';

  return (
    <div className={styles.compileWrap}>
      <IconButton title="Compile  Ctrl+B" onClick={startCompile} aria-busy={compiling}>
        {compiling ? <span className={styles.spinner} aria-hidden="true" /> : <IconCompile />}
      </IconButton>
      <span
        className={`${styles.statusDot} ${dotClass(status)}`}
        data-testid="build-status-dot"
        title={`Build status: ${status}`}
        aria-hidden="true"
      />
    </div>
  );
}

export default function MenuBar() {
  const menuOpen = useUIStore((s) => s.menuOpen);
  const setMenuOpen = useUIStore((s) => s.setMenuOpen);
  const toggleSerialExpanded = useUIStore((s) => s.toggleSerialExpanded);
  const openReset = useDialogStore((s) => s.openReset);

  const onAction = (action: string) => {
    if (action === 'toggle-serial') toggleSerialExpanded();
    if (action === 'compile') startCompile();
    if (action === 'reset-sketch') openReset();
    setMenuOpen(null);
  };

  return (
    <div className={styles.menuBar}>
      <nav className={styles.menuPill} aria-label="Main menu">
        {MENUS.map((menu) => (
          <Menu
            key={menu.name}
            menu={menu}
            open={menuOpen === menu.name}
            onOpen={() => setMenuOpen(menu.name)}
            onClose={() => setMenuOpen(null)}
            onAction={onAction}
          />
        ))}
      </nav>

      <div className={styles.toolbars}>
        <ToolbarPill label="Undo and redo">
          <IconButton title="Undo (Ctrl+Z)" disabled>
            <IconUndo />
          </IconButton>
          <IconButton title="Redo (Ctrl+Y)" disabled>
            <IconRedo />
          </IconButton>
        </ToolbarPill>

        <ToolbarPill label="Run controls">
          <CompileButton />
          <IconButton title="Step in (F11)" disabled>
            <IconStepIn />
          </IconButton>
          <IconButton title="Step over (F10)" disabled>
            <IconStepOver />
          </IconButton>
          <IconButton title="Step out (Shift+F11)" disabled>
            <IconStepOut />
          </IconButton>
          <IconButton title="Step back" disabled>
            <IconStepBack />
          </IconButton>
          <IconButton title="Step forward" disabled>
            <IconStepForward />
          </IconButton>
          <IconButton title="Stop (Ctrl+.)" disabled>
            <IconStop />
          </IconButton>
          <IconButton title="Export (Ctrl+E)" disabled>
            <IconDownload />
          </IconButton>
        </ToolbarPill>

        <ToolbarPill label="Sort">
          <IconButton title="Sort up" disabled>
            <IconUp />
          </IconButton>
          <IconButton title="Sort down" disabled>
            <IconDown />
          </IconButton>
        </ToolbarPill>
      </div>
    </div>
  );
}
