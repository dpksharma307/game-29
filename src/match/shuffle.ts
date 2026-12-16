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

/** DEAL-1 */
export function chooseFirstDealer(random: RandomSource): Seat {
  const seat = SEATS[randomBelow(SEATS.length, random)];
  if (!seat) throw new Error('The random number does not match a seat.');
  return seat;
}
