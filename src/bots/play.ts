import { pointsOf, suitOf, TRUMPS, type Card, type Trump } from '../engine/cards';
import type { PlayedCard } from '../engine/state';
import {
  ALL_SEATS,
  chanceToBeat,
  countIn,
  higherOut,
  strengthOf,
  winning,
  type Knowledge,
} from './knowledge';

/** The points a player adds to a trick on average. */
const AVERAGE_CARD = 0.9;

/**
 * How good it is to play this card now: the points the team can expect to gain
 * or lose in this trick, less what the card would be worth later.
 */
export function valueOfPlaying(known: Knowledge, card: Card): number {
  const { me, partner, trick, trump, trumpRevealed } = known;
  const played: PlayedCard = {
    seat: me,
    card,
    trumpPower: trumpRevealed && suitOf(card) === trump,
  };
  const cards = [...trick, played];
  const led = suitOf((trick[0] ?? played).card);
  const best = winning(cards) ?? played;
  const toCome = ALL_SEATS.filter((seat) => !cards.some((other) => other.seat === seat));

  const partnerToCome = toCome.includes(partner);
  const partnerBeats = partnerToCome ? chanceToBeat(known, partner, best, led) : 0;
  let chance: number;
  if (best.seat === me || best.seat === partner) {
    const safe = toCome
      .filter((seat) => seat !== partner)
      .reduce((product, seat) => product * (1 - chanceToBeat(known, seat, best, led)), 1);
    // Even if an opponent beats this card, the partner may beat theirs.
    chance = safe + (1 - safe) * partnerBeats * PARTNER_RESCUE;
  } else {
    chance = partnerBeats * PARTNER_OVER_OPPONENT;
  }

  const points =
    cards.reduce((total, other) => total + pointsOf(other.card), 0) + toCome.length * AVERAGE_CARD;
  return points * (2 * chance - 1) - futureWorth(known, card);
}

const PARTNER_RESCUE = 0.4;
const PARTNER_OVER_OPPONENT = 0.8;

/**
 * What each trump is worth later, from the 7 up to the J. These numbers and the
 * ones below were chosen by playing variants of the bot against each other.
 */
const TRUMP_FUTURE = [2.5, 2.6, 2.7, 2.9, 4.7, 5, 8.5, 11.5];

/** What holding on to the card is worth, in points. */
function futureWorth(known: Knowledge, card: Card): number {
  const strength = strengthOf(card);
  let worth: number;
  if (suitOf(card) === known.trump) {
    worth = TRUMP_FUTURE[strength] ?? 1;
  } else if (higherOut(known, card).length === 0) {
    worth = 0.5 + pointsOf(card) * 0.85; // It wins its suit, unless someone trumps.
  } else {
    worth = pointsOf(card) * 0.45;
  }
  // Nothing is worth keeping for long near the end.
  const later = Math.min(1, (known.hand.length - 1) / 2);
  return worth * later + strength * 0.02;
}

export function bestCard(
  known: Knowledge,
  cards: readonly Card[],
): { card: Card; value: number } {
  const [first, ...rest] = cards.map((card) => ({ card, value: valueOfPlaying(known, card) }));
  if (!first) throw new Error('There is no card to choose from.');
  return rest.reduce((best, choice) => (choice.value > best.value ? choice : best), first);
}

/** How good it is to ask for trump now, and then play the best card allowed. */
export function valueOfAsking(known: Knowledge): number {
  const choices: readonly Trump[] = known.trump ? [known.trump] : TRUMPS;
  // A suit is more likely to be trump if fewer of its cards are in this hand.
  const weights = choices.map((trump) =>
    trump === 'joker' ? JOKER_WEIGHT : 8 - countIn(known.hand, trump),
  );
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return choices.reduce(
    (sum, trump, index) => sum + (valueWithTrump(known, trump) * (weights[index] ?? 0)) / total,
    0,
  );
}

/** How likely Joker is, next to 8 for a suit of which this hand holds no card. */
const JOKER_WEIGHT = 1;

function valueWithTrump(known: Knowledge, trump: Trump): number {
  const after = { ...known, trump, trumpRevealed: true };
  const trumps = known.hand.filter((card) => suitOf(card) === trump);
  return bestCard(after, trumps.length > 0 ? trumps : known.hand).value;
}
