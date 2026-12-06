import styles from './MenuBar.module.css';
import Menu, { MENUS } from './Menu';
import ToolbarPill, { IconButton } from './ToolbarPill';
import { useUIStore } from '../state/store';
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
} from './icons';

export default function MenuBar() {
  const menuOpen = useUIStore((s) => s.menuOpen);
  const setMenuOpen = useUIStore((s) => s.setMenuOpen);
  const toggleSerialExpanded = useUIStore((s) => s.toggleSerialExpanded);

  const onAction = (action: string) => {
    if (action === 'toggle-serial') toggleSerialExpanded();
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

        <ToolbarPill label="Execution controls">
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
