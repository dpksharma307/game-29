import { useRef } from 'react';
import type { Trick } from '../engine/state';
import { CardFace } from './CardFace';
import styles from './LastTrick.module.css';
import { SEAT_NAMES } from './text';

/** A button that shows the last finished trick. The game goes on while it is open. */
export function LastTrick({ trick }: { trick: Trick }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        className={styles.open}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        Last trick
      </button>
      <dialog ref={dialog} className={styles.dialog} aria-labelledby="last-trick-title">
        <h2 id="last-trick-title">Last trick</h2>
        <ul role="list" className={styles.cards}>
          {trick.cards.map(({ seat, card }) => (
            <li key={seat} data-winner={seat === trick.winner} style={{ gridArea: seat }}>
              <CardFace card={card} />
              <span>{SEAT_NAMES[seat]}</span>
            </li>
          ))}
        </ul>
        <p>{SEAT_NAMES[trick.winner]} won it.</p>
        <button type="button" className={styles.close} onClick={() => dialog.current?.close()}>
          Close
        </button>
      </dialog>
    </>
  );
}
