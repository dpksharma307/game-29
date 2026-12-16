import type { Card } from '../engine/cards';
import styles from './CardFace.module.css';
import { cardName, faceOf, isRed } from './text';

/** The front of a card. Its name is read aloud instead of the symbols. */
export function CardFace({ card }: { card: Card }) {
  const { rank, suit } = faceOf(card);
  return (
    <span
      role="img"
      aria-label={cardName(card)}
      className={`${styles.card ?? ''} ${isRed(suit) ? (styles.red ?? '') : ''}`}
    >
      <span>{rank}</span>
      <span>{suit}</span>
    </span>
  );
}
