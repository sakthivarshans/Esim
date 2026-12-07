import React from 'react';
import styles from './ToolbarPill.module.css';

interface ToolbarPillProps {
  children: React.ReactNode;
  label: string;
}

export default function ToolbarPill({ children, label }: ToolbarPillProps) {
  return (
    <div className={styles.pill} role="group" aria-label={label}>
      {children}
    </div>
  );
}

interface IconButtonProps {
  children: React.ReactNode;
  title: string;
  disabled?: boolean;
  onClick?: () => void;
  'aria-busy'?: boolean;
}

export function IconButton({ children, title, disabled, onClick, ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      className={styles.iconButton}
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      aria-busy={rest['aria-busy']}
    >
      {children}
    </button>
  );
}
