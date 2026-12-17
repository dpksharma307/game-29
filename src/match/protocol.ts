import type { Action, Refusal } from '../engine/actions';
import { TRUMPS } from '../engine/cards';
import type { Seat } from '../engine/seats';
import type { Settings } from '../engine/settings';
import type { Snapshot } from './live';
import { cardFrom, objectFrom, seatFrom, settingsFrom } from './record';

/** What a player sends to an online table. It never names a seat: the connection decides that. */
export type ClientMessage =
  | { readonly type: 'act'; readonly action: Action }
  /** The player has read the result, and wants the next deal. */
  | { readonly type: 'ready' };

/** What an online table sends to one player. */
export type ServerMessage =
  | {
      readonly type: 'state';
      readonly snapshot: Snapshot;
      /** Who is ready for the next deal. */
      readonly ready: readonly Seat[];
    }
  | { readonly type: 'refused'; readonly refusal: Refusal };

/** What creating a table needs. */
export interface TableRequest {
  readonly settings: Settings;
  /** The seats of people. Bots play the others. */
  readonly people: readonly Seat[];
}

/** Why the server closed a connection. */
export const CLOSE = {
  /** The same player has connected again, for example in another window. */
  replaced: 4001,
  /** The table has been deleted, or can no longer be read. */
  gone: 4002,
  /** Far more messages than playing needs. */
  tooMany: 4003,
} as const;

/** Longer than any real message. */
const MAX_LENGTH = 200;

/** Reads a player's message, or returns null if it is anything else than one. */
export function clientMessageFrom(text: string): ClientMessage | null {
  if (text.length > MAX_LENGTH) return null;
  try {
    const message = objectFrom(JSON.parse(text));
    if (message.type === 'ready') return { type: 'ready' };
    if (message.type === 'act') return { type: 'act', action: actionFrom(message.action) };
  } catch {
    // Not a message.
  }
  return null;
}

/** Reads a request for a table, or throws. */
export function tableRequestFrom(value: unknown): TableRequest {
  const { settings, people } = objectFrom(value);
  if (!Array.isArray(people)) throw new Error('No seats for people.');
  const seats = people.map(seatFrom);
  if (seats.length === 0 || new Set(seats).size < seats.length) {
    throw new Error('A table needs one to four different seats for people.');
  }
  return { settings: settingsFrom(settings), people: seats };
}

/** Builds the action anew, so that nothing else in the message gets through. */
function actionFrom(value: unknown): Action {
  const action = objectFrom(value);
  switch (action.type) {
    case 'pass':
    case 'ask-for-trump':
    case 'declare-pair':
    case 'decline-pair':
      return { type: action.type };
    case 'bid':
      if (!Number.isInteger(action.bid)) throw new Error('A bid must be a whole number.');
      return { type: 'bid', bid: Number(action.bid) };
    case 'choose-trump': {
      const trump = TRUMPS.find((other) => other === action.trump);
      if (!trump) throw new Error('Unknown trump.');
      return { type: 'choose-trump', trump };
    }
    case 'play':
      return { type: 'play', card: cardFrom(action.card) };
    default:
      throw new Error('Unknown action.');
  }
}
