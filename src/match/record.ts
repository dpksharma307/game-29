import type { Action } from '../engine/actions';
import { DECK, type Card } from '../engine/cards';
import { SEATS, type Seat } from '../engine/seats';
import type { Settings } from '../engine/settings';
import type { MatchState } from '../engine/state';

/** One thing that moved the match on: a shuffled deck, or a player's action. */
export type RecordedStep =
  | { readonly deck: readonly Card[] }
  | { readonly seat: Seat; readonly action: Action };

/** Everything needed to play a match again exactly. It holds hidden cards. */
export interface MatchRecord {
  readonly settings: Settings;
  readonly firstDealer: Seat;
  readonly steps: readonly RecordedStep[];
  /** The score after the last step, to notice a save that no longer fits the rules. */
  readonly gamePoints: MatchState['gamePoints'];
}

/** Raise this when a change to the rules or to the record makes older saves wrong. */
export const VERSION = 2;

export const recordToText = (record: MatchRecord): string =>
  JSON.stringify({ version: VERSION, ...record });

/**
 * Reads a record, or throws. This checks only its form. Whether its actions are
 * legal comes out when they are played again.
 */
export function recordFromText(text: string): MatchRecord {
  const data = objectFrom(JSON.parse(text));
  if (data.version !== VERSION) throw new Error('The save has another version.');
  if (!Array.isArray(data.steps)) throw new Error('The save has no steps.');
  const score = objectFrom(data.gamePoints);
  return {
    settings: settingsFrom(data.settings),
    firstDealer: seatFrom(data.firstDealer),
    steps: data.steps.map(stepFrom),
    gamePoints: {
      'south-north': numberFrom(score['south-north']),
      'east-west': numberFrom(score['east-west']),
    },
  };
}

export function settingsFrom(value: unknown): Settings {
  // Saves from before SET-5 have no match length. Their matches were to 6.
  // From before SET-6 they have no time for a turn either, and from before SET-7 no doubling.
  const {
    minimumBid,
    direction,
    lastTrickPoint,
    matchLength = 6,
    doubling = false,
    turnTime = 30,
  } = objectFrom(value);
  if (minimumBid !== 16 && minimumBid !== 17) throw new Error('Unknown minimum bid.');
  if (direction !== 'clockwise' && direction !== 'counter-clockwise') {
    throw new Error('Unknown direction.');
  }
  if (typeof lastTrickPoint !== 'boolean') throw new Error('Unknown last-trick point.');
  if (matchLength !== 3 && matchLength !== 6) throw new Error('Unknown match length.');
  if (typeof doubling !== 'boolean') throw new Error('Unknown choice for doubling.');
  if (turnTime !== 30 && turnTime !== 60) throw new Error('Unknown time for a turn.');
  return { minimumBid, direction, lastTrickPoint, matchLength, doubling, turnTime };
}

function stepFrom(value: unknown): RecordedStep {
  const step = objectFrom(value);
  if (Array.isArray(step.deck)) return { deck: step.deck.map(cardFrom) };
  // The runner accepts this only if it equals a legal action.
  return { seat: seatFrom(step.seat), action: objectFrom(step.action) as unknown as Action };
}

export function cardFrom(value: unknown): Card {
  const card = DECK.find((other) => other === value);
  if (!card) throw new Error('Unknown card.');
  return card;
}

export function seatFrom(value: unknown): Seat {
  const seat = SEATS.find((other) => other === value);
  if (!seat) throw new Error('Unknown seat.');
  return seat;
}

function numberFrom(value: unknown): number {
  if (typeof value !== 'number') throw new Error('Not a number.');
  return value;
}

export function objectFrom(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null) throw new Error('Not an object.');
  return value as Record<string, unknown>;
}
