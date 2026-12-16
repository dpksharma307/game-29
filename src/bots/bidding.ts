import { rankOf, suitOf, TRUMPS, type Card, type Rank, type Suit, type Trump } from '../engine/cards';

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

/**
 * The fit gave 12.8, but bots that bid on that lost to bots that never chose
 * Joker. With this value they are equal, and choose it only with several Js.
 */
const JOKER_BASE = 11.2;
const JOKER_WORTH: Readonly<Partial<Record<Rank, number>>> = { J: 2.8, '9': 1.2, A: 0.2 };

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

/** The same for Joker, where every suit is equal and a J is nearly sure to win (TRUMP-5). */
const jokerWorth = (hand: readonly Card[]): number =>
  hand.reduce((points, card) => points + (JOKER_WORTH[rankOf(card)] ?? 0), JOKER_BASE + BOLDNESS);

/** The best choice of trump for this hand, and the highest sensible bid with it. */
export function bestTrump(hand: readonly Card[]): { trump: Trump; points: number } {
  const choices = TRUMPS.map((trump) => ({
    trump,
    points: trump === 'joker' ? jokerWorth(hand) : bidWorth(hand, trump),
  }));
  return choices.reduce((best, choice) => (choice.points > best.points ? choice : best));
}
