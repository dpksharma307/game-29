import type { Trump } from '../engine/cards';
import type { Seat } from '../engine/seats';
import styles from './Reveal.module.css';
import { isRed, revealText, seatName, trumpText, type Viewer } from './text';

interface RevealProps {
  trump: Trump;
  /** Who asked. */
  seat: Seat;
  /** Who is looking. */
  you: Viewer;
}

/**
 * Flips a coin that lands on trump. Screen readers hear the result from the
 * announcements, so this is hidden from them.
 */
export function Reveal({ trump, seat, you }: RevealProps) {
  const red = trump !== 'joker' && isRed(trump);
  return (
    <div className={styles.reveal} data-reveal={trump} aria-hidden="true">
      <div className={styles.toss}>
        <div className={styles.coin}>
          <span className={styles.side}>?</span>
          <span
            className={`${styles.side ?? ''} ${styles.result ?? ''}`}
            data-red={red}
            data-joker={trump === 'joker'}
          >
            {trumpText(trump)}
          </span>
        </div>
      </div>
      <p className={styles.message}>
        <strong>{revealText(trump)}</strong>
        <span>{seatName(seat, you)} asked</span>
      </p>
    </div>
  );
}
