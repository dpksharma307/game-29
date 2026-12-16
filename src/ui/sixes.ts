import type { Suit } from '../engine/cards';
import type { Team } from '../engine/seats';

/** The suits of each team's sixes: red for plus, black for minus (MATCH-6). */
const SIXES: Readonly<Record<Team, readonly [plus: Suit, minus: Suit]>> = {
  'south-north': ['♥', '♠'],
  'east-west': ['♦', '♣'],
};

/** How many of the six symbols are uncovered on each of a team's sixes (MATCH-5). */
export function sixesFor(team: Team, gamePoints: number) {
  const [plus, minus] = SIXES[team];
  return [
    { suit: plus, uncovered: Math.max(gamePoints, 0) },
    { suit: minus, uncovered: Math.max(-gamePoints, 0) },
  ];
}
