import { useId, useRef, type ReactNode, type RefObject } from 'react';
import styles from './Panel.module.css';

interface PanelProps {
  title: string;
  /** Which corner of the table the button is in, or none if it is not on a table. */
  corner: 'left' | 'right' | 'bottom' | 'bottomLeft' | 'none';
  /** What the button says, if that is more than the title. */
  buttonText?: ReactNode;
  /** What the button does instead of opening the panel. */
  onPress?: (() => void) | undefined;
  /** Whether the button tells of a problem. */
  isWarning?: boolean;
  /** For opening the panel from elsewhere. */
  dialogRef?: RefObject<HTMLDialogElement | null>;
  onOpen?: () => void;
  onClose?: () => void;
  children: ReactNode;
}

/** A button on the table that opens a panel over it. */
export function Panel({
  title,
  corner,
  buttonText = title,
  onPress,
  isWarning = false,
  dialogRef,
  onOpen,
  onClose,
  children,
}: PanelProps) {
  const ownRef = useRef<HTMLDialogElement>(null);
  const dialog = dialogRef ?? ownRef;
  const titleId = useId();
  return (
    <>
      <button
        type="button"
        className={corner === 'none' ? undefined : `${styles.open ?? ''} ${styles[corner] ?? ''}`}
        aria-haspopup={onPress ? undefined : 'dialog'}
        data-warning={isWarning}
        onClick={() => {
          if (onPress) {
            onPress();
            return;
          }
          dialog.current?.showModal();
          onOpen?.();
        }}
      >
        {buttonText}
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
