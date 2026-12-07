import React, { useEffect, useRef } from 'react';
import styles from './Menu.module.css';

export interface MenuItemDef {
  label: string;
  shortcut?: string;
  disabled?: boolean;
  comingSoon?: boolean;
  action?: string;
  children?: MenuItemDef[];
}

export interface MenuDef {
  name: string;
  items: MenuItemDef[];
}

export const MENUS: MenuDef[] = [
  {
    name: 'File',
    items: [
      { label: 'New', shortcut: 'Ctrl+N', comingSoon: true },
      { label: 'Open…', shortcut: 'Ctrl+O', comingSoon: true },
      { label: 'Save', shortcut: 'Ctrl+S', comingSoon: true },
      { label: 'Reset sketch', action: 'reset-sketch' },
      {
        label: 'Export',
        children: [
          { label: 'Circuit image', comingSoon: true },
          { label: 'Code', comingSoon: true },
          { label: 'Report', comingSoon: true },
          { label: 'Export all', comingSoon: true },
        ],
      },
      { label: 'Exit', comingSoon: true },
    ],
  },
  {
    name: 'Find',
    items: [
      { label: 'Find part…', shortcut: '/', comingSoon: true },
      { label: 'Find in code', shortcut: 'Ctrl+F', comingSoon: true },
    ],
  },
  {
    name: 'Execute',
    items: [
      { label: 'Compile', shortcut: 'Ctrl+B', action: 'compile' },
      { label: 'Run', shortcut: 'Ctrl+R', comingSoon: true },
      { label: 'Pause', shortcut: 'Ctrl+P', comingSoon: true },
      { label: 'Stop', shortcut: 'Ctrl+.', comingSoon: true },
      { label: 'Reset', comingSoon: true },
      { label: 'Step', shortcut: 'F10', comingSoon: true },
      { label: 'Step over', shortcut: 'F11', comingSoon: true },
    ],
  },
  {
    name: 'Options',
    items: [
      { label: 'Theme (light)', comingSoon: true },
      {
        label: 'Simulation speed',
        children: [
          { label: '0.25x', comingSoon: true },
          { label: '1x', comingSoon: true },
          { label: '4x', comingSoon: true },
          { label: 'Max', comingSoon: true },
        ],
      },
    ],
  },
  {
    name: 'Configure',
    items: [
      {
        label: 'Add part',
        children: [
          { label: 'Push button', comingSoon: true },
          { label: 'LED', comingSoon: true },
          { label: 'Potentiometer', comingSoon: true },
          { label: 'Piezo buzzer', comingSoon: true },
          { label: 'Servo', comingSoon: true },
          { label: 'DC motor', comingSoon: true },
          { label: 'Serial', comingSoon: true },
          { label: 'SoftSerial', comingSoon: true },
          { label: 'SPI slave', comingSoon: true },
          { label: 'I2C slave', comingSoon: true },
          { label: 'Pulser', comingSoon: true },
          { label: 'Function generator', comingSoon: true },
        ],
      },
      { label: 'Board settings', comingSoon: true },
    ],
  },
  {
    name: 'Updates',
    items: [{ label: 'Check for updates', comingSoon: true }],
  },
  {
    name: 'Windows',
    items: [
      { label: 'Toggle scope', comingSoon: true },
      { label: 'Toggle dashboard', comingSoon: true },
      { label: 'Toggle serial monitor', action: 'toggle-serial' },
    ],
  },
  {
    name: 'Help',
    items: [
      { label: 'Keyboard shortcuts', comingSoon: true },
      { label: 'About', comingSoon: true },
    ],
  },
];

interface MenuProps {
  menu: MenuDef;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onAction: (action: string) => void;
}

function MenuItemRow({
  item,
  depth = 0,
  onAction,
}: {
  item: MenuItemDef;
  depth?: number;
  onAction: (action: string) => void;
}) {
  const [subOpen, setSubOpen] = React.useState(false);
  const hasChildren = !!item.children?.length;
  const disabled = Boolean((item.disabled || item.comingSoon) && !item.action);

  return (
    <div
      className={styles.itemWrap}
      onMouseEnter={() => hasChildren && setSubOpen(true)}
      onMouseLeave={() => hasChildren && setSubOpen(false)}
    >
      <button
        type="button"
        className={`${styles.item} ${disabled ? styles.disabled : ''}`}
        disabled={disabled}
        title={item.comingSoon ? 'Coming in a later phase' : undefined}
        style={{ paddingLeft: 12 + depth * 8 }}
        onClick={() => {
          if (hasChildren) setSubOpen((v) => !v);
          else if (item.action) onAction(item.action);
        }}
      >
        <span>{item.label}</span>
        <span className={styles.itemRight}>
          {item.shortcut ? <span className={styles.shortcut}>{item.shortcut}</span> : null}
          {hasChildren ? <span className={styles.chevron}>▸</span> : null}
        </span>
      </button>
      {hasChildren && subOpen ? (
        <div className={styles.submenu} role="menu">
          {item.children!.map((child) => (
            <MenuItemRow key={child.label} item={child} depth={depth + 1} onAction={onAction} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default function Menu({ menu, open, onOpen, onClose, onAction }: MenuProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  return (
    <div className={styles.menuRoot} ref={ref}>
      <button
        type="button"
        className={`${styles.trigger} ${open ? styles.triggerOpen : ''}`}
        onClick={() => (open ? onClose() : onOpen())}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        {menu.name}
      </button>
      {open ? (
        <div className={styles.dropdown} role="menu" aria-label={`${menu.name} menu`}>
          {menu.items.map((item) => (
            <MenuItemRow key={item.label} item={item} onAction={onAction} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
