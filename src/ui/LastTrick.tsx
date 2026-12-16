import type { Trick } from '../engine/state';
import { CardFace } from './CardFace';
import styles from './LastTrick.module.css';
import { SEAT_NAMES } from './text';

/** The last finished trick: who played what, and who won (LOOK-1). */
export function LastTrick({ trick }: { trick: Trick }) {
  return (
    <div className={styles.lastTrick}>
      <ul role="list" className={styles.cards}>
        {trick.cards.map(({ seat, card }) => (
          <li key={seat} data-winner={seat === trick.winner} style={{ gridArea: seat }}>
            <CardFace card={card} />
            <span>{SEAT_NAMES[seat]}</span>
          </li>
        ))}
      </ul>
      <p>{SEAT_NAMES[trick.winner]} won it.</p>
    </div>
  );
}
