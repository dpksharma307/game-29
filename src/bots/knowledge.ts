import { DECK, RANKS, rankOf, ranksAbove, suitOf, type Card, type Suit, type Trump } from '../engine/cards';
import type { Seat } from '../engine/seats';
import type { PlayedCard } from '../engine/state';
import type { DealView, PlayingView } from '../engine/view';

export const PARTNER: Readonly<Record<Seat, Seat>> = {
  south: 'north',
  north: 'south',
  east: 'west',
  west: 'east',
};

export const ALL_SEATS = Object.keys(PARTNER) as Seat[];

/** What a careful player can work out from their own view. */
export interface Knowledge {
  readonly me: Seat;
  readonly partner: Seat;
  readonly hand: readonly Card[];
  readonly handSizes: Readonly<Record<Seat, number>>;
  /** Cards that the other players still hold. */
  readonly out: readonly Card[];
  /** Suits that a player has shown they do not have. */
  readonly voids: Readonly<Record<Seat, ReadonlySet<Suit>>>;
  readonly trick: readonly PlayedCard[];
  /** The choice of trump, if this seat knows it. */
  readonly trump: Trump | null;
  readonly trumpRevealed: boolean;
}

export function knowledgeFrom(me: Seat, deal: DealView, stage: PlayingView): Knowledge {
  const voids: Record<Seat, Set<Suit>> = {
    south: new Set(),
    east: new Set(),
    north: new Set(),
    west: new Set(),
  };
  const gone = new Set<Card>(deal.hand);
  for (const cards of [...stage.tricks.map((trick) => trick.cards), stage.trick]) {
    const [led] = cards;
    for (const { seat, card } of cards) {
      gone.add(card);
      if (led && suitOf(card) !== suitOf(led.card)) voids[seat].add(suitOf(led.card));
    }
  }
  return {
    me,
    partner: PARTNER[me],
    hand: deal.hand,
    handSizes: deal.handSizes,
    out: DECK.filter((card) => !gone.has(card)),
    voids,
    trick: stage.trick,
    trump: stage.trump,
    trumpRevealed: stage.trumpRevealed,
  };
}

/** The cards of this suit that others hold and that rank above the card. */
export const higherOut = (known: Knowledge, card: Card) =>
  known.out.filter((other) => suitOf(other) === suitOf(card) && ranksAbove(other, card));

/** From 0 for a 7 to 7 for a J. */
export const strengthOf = (card: Card) =>
  RANKS.length - 1 - RANKS.indexOf(rankOf(card));

/** Which card of the trick is winning at the moment. */
export function winning(trick: readonly PlayedCard[]): PlayedCard | null {
  const [led] = trick;
  if (!led) return null;
  return trick.reduce((best, played) => {
    const sameSuit = suitOf(played.card) === suitOf(best.card);
    // Within a suit only the rank counts, also if trump was led while hidden (TRICK-6).
    if (sameSuit && suitOf(best.card) === suitOf(led.card)) {
      return ranksAbove(played.card, best.card) ? played : best;
    }
    if (played.trumpPower !== best.trumpPower) return played.trumpPower ? played : best;
    return sameSuit && ranksAbove(played.card, best.card) ? played : best;
  }, led);
}

/**
 * How likely the player is to beat the winning card of a trick in this suit,
 * if they want to. Every card still out is as likely to be in one hand as in
 * another, apart from suits a player has shown they do not have.
 */
export function chanceToBeat(known: Knowledge, seat: Seat, best: PlayedCard, led: Suit): number {
  const { out, trump, trumpRevealed } = known;
  const outIn = (suit: Suit) => out.filter((card) => suitOf(card) === suit);
  const holdsOneOf = (cards: readonly Card[], suit: Suit) =>
    1 - (1 - shareOf(known, seat, suit)) ** cards.length;
  const beating = (cards: readonly Card[]) =>
    best.trumpPower ? cards.filter((card) => ranksAbove(card, best.card)) : cards;

  if (trumpRevealed && led === trump) {
    return holdsOneOf(
      outIn(led).filter((card) => ranksAbove(card, best.card)),
      led,
    );
  }

  const follows = best.trumpPower
    ? 0
    : holdsOneOf(
        outIn(led).filter((card) => ranksAbove(card, best.card)),
        led,
      );
  if (trump === 'joker') return follows; // Nobody can trump.
  const isVoid = 1 - holdsOneOf(outIn(led), led);
  // While trump is hidden, a void player must first think of asking for it.
  const trumps = trump ? holdsOneOf(beating(outIn(trump)), trump) : UNKNOWN_TRUMP_CHANCE;
  return follows + isVoid * trumps * (trumpRevealed ? 1 : ASKING_CHANCE);
}

const ASKING_CHANCE = 0.8;
const UNKNOWN_TRUMP_CHANCE = 0.6;

/** The chance that one particular card of the suit is in this player's hand. */
function shareOf({ me, handSizes, voids }: Knowledge, seat: Seat, suit: Suit): number {
  if (voids[seat].has(suit)) return 0;
  const holders = ALL_SEATS.filter((other) => other !== me && !voids[other].has(suit));
  const cards = holders.reduce((total, other) => total + handSizes[other], 0);
  return cards === 0 ? 0 : handSizes[seat] / cards;
}

export const countIn = (hand: readonly Card[], suit: Suit) =>
  hand.filter((card) => suitOf(card) === suit).length;

