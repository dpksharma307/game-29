import { useId, useRef, type ReactNode } from 'react';
import styles from './Panel.module.css';

interface PanelProps {
  title: string;
  /** Which corner of the table the button is in. */
  corner: 'left' | 'right' | 'bottom';
  onOpen?: () => void;
  onClose?: () => void;
  children: ReactNode;
}

/** A button on the table that opens a panel over it. */
export function Panel({ title, corner, onOpen, onClose, children }: PanelProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  return (
    <>
      <button
        type="button"
        className={`${styles.open ?? ''} ${styles[corner] ?? ''}`}
        aria-haspopup="dialog"
        onClick={() => {
          dialog.current?.showModal();
          onOpen?.();
        }}
      >
        {title}
      </button>
      {/* The browser also closes it with Escape, so closing is handled by its event. */}
      <dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId} onClose={onClose}>
        <div className={styles.head}>
          <h2 id={titleId}>{title}</h2>
          <button type="button" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </div>
        {children}
      </dialog>
    </>
  );
}
