import { rankOf, suitOf, type Card, type Rank } from '../engine/cards';
import type { DoublingView } from '../engine/view';

// Measured in 600,000 deals between our bots, which make 62% of their bids. A double
// gains when the bid fails, and loses when it is made. Taking less than half of the
// bid costs 2 points with or without it (DOUBLE-5).

const count = (hand: readonly Card[], rank: Rank) =>
  hand.filter((card) => rankOf(card) === rank).length;

/** Whether a defender has a reason to double. */
export function shouldDouble(hand: readonly Card[], { bid }: DoublingView): boolean {
  const jacks = count(hand, 'J');
  // Against two Js in one hand, only 35% of bids are made.
  if (jacks >= 2) return true;
  // Our bots do not bid this high. Even with their best hands they would take 22 points
  // in 37% of deals if a defender has a J, and 23 points in 30%.
  return bid >= (jacks === 1 ? 22 : 23);
}

/** Whether the bidder, or their partner, has a reason to redouble. */
export function shouldRedouble(hand: readonly Card[], { trump }: DoublingView): boolean {
  // The partner does not know trump. Two Js leave the defenders little to double with.
  if (trump === null) return count(hand, 'J') >= 2;
  // With only trumps, and the two best of them, 56% of doubled bids are made.
  return (
    trump !== 'joker' &&
    hand.every((card) => suitOf(card) === trump) &&
    hand.includes(`J${trump}`) &&
    hand.includes(`9${trump}`)
  );
}
