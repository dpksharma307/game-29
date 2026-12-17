import type { Card } from '../engine/cards';
import styles from './CardFace.module.css';
import { cardName, faceOf, isRed } from './text';

interface CardFaceProps {
  card: Card;
  /** The name of who played it, if the card is on the table. */
  playedBy?: string;
}

/** The front of a card. Its name is read aloud instead of the symbols. */
export function CardFace({ card, playedBy }: CardFaceProps) {
  const { rank, suit } = faceOf(card);
  const name = cardName(card);
  return (
    <span
      role="img"
      aria-label={playedBy ? `${name}, played by ${playedBy}` : name}
      className={`${styles.card ?? ''} ${isRed(suit) ? (styles.red ?? '') : ''}`}
    >
      <span className={styles.face}>
        <span>{rank}</span>
        <span>{suit}</span>
      </span>
    </span>
  );
}
