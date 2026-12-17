import { pointsOf, ranksAbove, suitOf } from './cards';
import { teamOf, type Seat, type Team } from './seats';
import type { Settings } from './settings';
import type { PlayedCard, Trick } from './state';

export const TRICKS_PER_DEAL = 8;

/** Who wins a complete trick (TRICK-2, TRICK-3, TRICK-6). */
export function trickWinner(cards: readonly PlayedCard[]): Seat {
  const [led] = cards;
  if (!led) throw new Error('An empty trick has no winner.');
  const inSuitLed = cards.filter((played) => suitOf(played.card) === suitOf(led.card));
  const powerful = cards.filter((played) => played.trumpPower);
  // If trump itself was led, every card of it counts, also those played before
  // trump was revealed (TRICK-6).
  const trumpWasLed = powerful.some((played) => suitOf(played.card) === suitOf(led.card));
  const contenders = powerful.length > 0 && !trumpWasLed ? powerful : inSuitLed;
  return contenders.reduce((best, played) =>
    ranksAbove(played.card, best.card) ? played : best,
  ).seat;
}

/** The points of the trick at this position, counted from 0 (TRICK-4, TRICK-5). */
export function trickPoints(trick: Trick, index: number, settings: Settings): number {
  const cards = trick.cards.reduce((total, { card }) => total + pointsOf(card), 0);
  const isLast = index === TRICKS_PER_DEAL - 1;
  return cards + (isLast && settings.lastTrickPoint ? 1 : 0);
}

/** The points each team has taken so far. */
export function pointsTaken(tricks: readonly Trick[], settings: Settings): Record<Team, number> {
  const points = { 'south-north': 0, 'east-west': 0 };
  tricks.forEach((trick, index) => {
    points[teamOf(trick.winner)] += trickPoints(trick, index, settings);
  });
  return points;
}
