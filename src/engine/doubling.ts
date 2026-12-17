import type { Action, GameEvent } from './actions';
import type { Trump } from './cards';
import { nextSeat, teamOf } from './seats';
import type { Settings } from './settings';
import type { ChoosingTrump, Doubling, Stakes } from './state';

/** DOUBLE-1, DOUBLE-2 */
export const openDoubling = (
  { bidder, bid }: ChoosingTrump,
  trump: Trump,
  settings: Settings,
): Doubling => ({
  name: 'doubling',
  bidder,
  bid,
  trump,
  stakes: 1,
  turn: nextSeat(bidder, settings.direction),
});

export const legalDoublingActions = ({ stakes }: Doubling): Action[] => [
  { type: stakes === 1 ? 'double' : 'redouble' },
  { type: 'decline-double' },
];

interface DoublingStep {
  /** The next question, or what the deal is worth once nobody else is asked. */
  readonly next: Doubling | { readonly stakes: Stakes };
  readonly event: GameEvent;
}

/** Raises the stakes for the player whose turn it is. */
export function raise(stage: Doubling): DoublingStep {
  const { bidder, stakes, turn: seat } = stage;
  // DOUBLE-3: the answer to a double is the bidder's first.
  if (stakes === 1) {
    return { next: { ...stage, stakes: 2, turn: bidder }, event: { type: 'doubled', seat } };
  }
  return { next: { stakes: 4 }, event: { type: 'redoubled', seat } };
}

/** Takes a "no". The player's partner is then asked, unless they were already. */
export function decline(stage: Doubling, settings: Settings): DoublingStep {
  const { bidder, stakes, turn: seat } = stage;
  const event: GameEvent = {
    type: stakes === 1 ? 'double-declined' : 'redouble-declined',
    seat,
  };
  const first = stakes === 1 ? nextSeat(bidder, settings.direction) : bidder;
  if (seat !== first) return { next: { stakes }, event };
  let partner = nextSeat(seat, settings.direction);
  while (teamOf(partner) !== teamOf(seat)) partner = nextSeat(partner, settings.direction);
  return { next: { ...stage, turn: partner }, event };
}
