import { rankOf, suitOf, SUITS, type Card, type Rank, type Suit } from '../engine/cards';
import { countIn } from './knowledge';

// Fitted to 60,000 simulated deals, as the average points the bidding team took.

/** What each trump card in the first four adds to the points the team can expect. */
const TRUMP_WORTH: Readonly<Record<Rank, number>> = {
  J: 3.7,
  '9': 3,
  A: 2.1,
  '10': 2,
  K: 1.7,
  Q: 1.7,
  '8': 1.6,
  '7': 1.5,
};

/** What each card in another suit adds. */
const SIDE_WORTH: Readonly<Record<Rank, number>> = {
  J: 1.9,
  '9': 0.4,
  A: 0,
  '10': 0,
  K: 0,
  Q: 0,
  '8': 0,
  '7': 0,
};

const BASE = 10.9;

/** A pair takes no extra points, but it can lower the target of a higher bid. */
const PAIR_WORTH = 1;

/** Bidding a little too much beats leaving the bid to the other team. */
const BOLDNESS = 1;

/** The highest sensible bid with this trump suit, judged from the first four cards. */
function bidWorth(hand: readonly Card[], trump: Suit): number {
  let points = BASE + BOLDNESS;
  for (const card of hand) {
    points += (suitOf(card) === trump ? TRUMP_WORTH : SIDE_WORTH)[rankOf(card)];
  }
  if (hand.includes(`K${trump}`) && hand.includes(`Q${trump}`)) points += PAIR_WORTH;
  return points;
}

/** The best trump suit for this hand, and the highest sensible bid with it. */
export function bestTrump(hand: readonly Card[]): { suit: Suit; points: number } {
  const choices = SUITS.map((suit) => ({ suit, points: bidWorth(hand, suit) }));
  return choices.reduce((best, choice) => {
    const better = choice.points - best.points || countIn(hand, choice.suit) - countIn(hand, best.suit);
    return better > 0 ? choice : best;
  });
}
