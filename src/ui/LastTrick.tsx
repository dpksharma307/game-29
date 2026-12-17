import type { Seat } from '../engine/seats';
import type { Trick } from '../engine/state';
import { CardFace } from './CardFace';
import styles from './LastTrick.module.css';
import { positionOf } from './seats';
import { seatName } from './text';

/** The last finished trick: who played what, and who won (LOOK-1). */
export function LastTrick({ trick, you }: { trick: Trick; you: Seat }) {
  return (
    <div className={styles.lastTrick}>
      <ul role="list" className={styles.cards}>
        {trick.cards.map(({ seat, card }) => (
          <li key={seat} data-winner={seat === trick.winner} style={{ gridArea: positionOf(seat, you) }}>
            <CardFace card={card} />
            <span>{seatName(seat, you)}</span>
          </li>
        ))}
      </ul>
      <p>{seatName(trick.winner, you)} won it.</p>
    </div>
  );
}
