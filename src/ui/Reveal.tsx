import type { Trump } from '../engine/cards';
import type { Seat } from '../engine/seats';
import styles from './Reveal.module.css';
import { isRed, revealText, SEAT_NAMES, trumpText } from './text';

interface RevealProps {
  trump: Trump;
  /** Who asked. */
  seat: Seat;
}

/**
 * Flips a coin that lands on trump. Screen readers hear the result from the
 * announcements, so this is hidden from them.
 */
export function Reveal({ trump, seat }: RevealProps) {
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
        <span>{seat === 'south' ? 'You asked' : `${SEAT_NAMES[seat]} asked`}</span>
      </p>
    </div>
  );
}
