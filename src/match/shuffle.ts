import { DECK, type Card } from '../engine/cards';
import { isDealable } from '../engine/match';
import { SEATS, type Seat } from '../engine/seats';
import { randomBelow, type RandomSource } from './random';

/** A fair Fisher-Yates shuffle (DEAL-3). It sees only the cards and the random source. */
export function shuffle<T>(cards: readonly T[], random: RandomSource): T[] {
  const rest = [...cards];
  const shuffled: T[] = [];
  while (rest.length > 0) {
    shuffled.push(...rest.splice(randomBelow(rest.length, random), 1));
  }
  return shuffled;
}

/** A shuffled deck for the next deal. Shuffles that DEAL-6 rules out are thrown away (DEAL-3). */
export function dealDeck(random: RandomSource): Card[] {
  for (;;) {
    const deck = shuffle(DECK, random);
    if (isDealable(deck)) return deck;
  }
}

/** DEAL-1 */
export function chooseFirstDealer(random: RandomSource): Seat {
  const seat = SEATS[randomBelow(SEATS.length, random)];
  if (!seat) throw new Error('The random number does not match a seat.');
  return seat;
}
