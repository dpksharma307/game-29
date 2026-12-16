// Bots may import this file, so it holds only facts that every player knows.

export const SUITS = ['♠', '♥', '♦', '♣'] as const;
export type Suit = (typeof SUITS)[number];

/** What the bidder can choose: a suit, or Joker, which means that no suit is trump (TRUMP-5). */
export const TRUMPS = [...SUITS, 'joker'] as const;
export type Trump = (typeof TRUMPS)[number];

/** From high to low (CARD-2). */
export const RANKS = ['J', '9', 'A', '10', 'K', 'Q', '8', '7'] as const;
export type Rank = (typeof RANKS)[number];

/** A card is written as its rank and suit, such as "10♥", so two cards can be compared with ===. */
export type Card = `${Rank}${Suit}`;

/** All 32 cards, in a fixed order (CARD-1). */
export const DECK: readonly Card[] = SUITS.flatMap((suit) =>
  RANKS.map((rank): Card => `${rank}${suit}`),
);

const POINTS: Readonly<Record<Rank, number>> = {
  J: 3,
  '9': 2,
  A: 1,
  '10': 1,
  K: 0,
  Q: 0,
  '8': 0,
  '7': 0,
};

export const suitOf = (card: Card) => card.slice(-1) as Suit;

export const rankOf = (card: Card) => card.slice(0, -1) as Rank;

/** CARD-3 */
export const pointsOf = (card: Card) => POINTS[rankOf(card)];

/** Whether `a` ranks above `b`, ignoring their suits (CARD-2). */
export const ranksAbove = (a: Card, b: Card) =>
  RANKS.indexOf(rankOf(a)) < RANKS.indexOf(rankOf(b));
