import type { Action } from '../../src/engine/actions';
import { DECK } from '../../src/engine/cards';
import { applyAction, legalActions } from '../../src/engine/match';
import { SEATS, type Seat } from '../../src/engine/seats';
import type { Settings } from '../../src/engine/settings';
import type { MatchState } from '../../src/engine/state';
import { randomBelow, type RandomSource } from '../../src/match/random';

const choices = (doubling: boolean): Settings[] => ([16, 17] as const).flatMap((minimumBid) =>
  (['counter-clockwise', 'clockwise'] as const).flatMap((direction) =>
    [false, true].flatMap((lastTrickPoint) =>
      ([6, 3] as const).map((matchLength) => ({
        minimumBid,
        direction,
        lastTrickPoint,
        matchLength,
        doubling,
        turnTime: 30 as const,
      })),
    ),
  ),
);

/** Every set of house rules, first without and then with doubling. */
export const ALL_SETTINGS: readonly Settings[] = [...choices(false), ...choices(true)];

export function pick<T>(items: readonly T[], random: RandomSource): T {
  const item = items[randomBelow(items.length, random)];
  if (item === undefined) throw new Error('Nothing to pick from');
  return item;
}

const CANDIDATES: readonly Action[] = [
  { type: 'pass' },
  ...Array.from({ length: 32 }, (_, bid): Action => ({ type: 'bid', bid })),
  ...(['♠', '♥', '♦', '♣', 'joker'] as const).map((trump): Action => ({ type: 'choose-trump', trump })),
  { type: 'double' },
  { type: 'redouble' },
  { type: 'decline-double' },
  { type: 'ask-for-trump' },
  { type: 'declare-pair' },
  { type: 'decline-pair' },
  ...DECK.map((card): Action => ({ type: 'play', card })),
];

function accepts(state: MatchState, seat: Seat, action: Action): boolean {
  try {
    return applyAction(state, seat, action).ok;
  } catch {
    return false;
  }
}

/** Throws unless, for every seat, the listed actions are exactly the ones accepted. */
export function checkActionsAgree(state: MatchState): void {
  for (const seat of SEATS) {
    const listed = legalActions(state, seat).map((action) => JSON.stringify(action));
    const accepted = CANDIDATES.filter((action) => accepts(state, seat, action)).map((action) =>
      JSON.stringify(action),
    );
    if (listed.sort().join() !== accepted.sort().join()) {
      throw new Error(`${seat}: listed ${listed.join()} but accepted ${accepted.join()}`);
    }
  }
}
