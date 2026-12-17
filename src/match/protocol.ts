import type { Action, Refusal } from '../engine/actions';
import { TRUMPS } from '../engine/cards';
import type { Seat } from '../engine/seats';
import type { Settings } from '../engine/settings';
import type { Snapshot } from './live';
import { isNameTaken, usableName } from './names';
import { cardFrom, objectFrom, seatFrom, settingsFrom } from './record';

/** The ready-made messages. There is no other way to write to the others. */
export const PHRASES = [
  'good-luck',
  'well-played',
  'thank-you',
  'sorry',
  'one-moment',
  'good-game',
] as const;
export type Phrase = (typeof PHRASES)[number];

/** How long a player waits before sending another one, in milliseconds. */
export const PHRASE_PAUSE = 5000;

/** What a seated player sends about the match. It never names a seat: the connection decides that. */
export type TableMessage =
  | { readonly type: 'act'; readonly action: Action }
  /** The player has read the result, and wants the next deal. */
  | { readonly type: 'ready' }
  /** The player wants to play again, after a bot has taken over (TIME-4). */
  | { readonly type: 'resume' };

/** Everything a visitor of an online table can send. */
export type ClientMessage =
  | TableMessage
  /** Takes a free seat, or changes seat or name. Only until the match starts. */
  | { readonly type: 'sit'; readonly name: string; readonly seat: Seat }
  /** Frees the seat. During a match the seat stays theirs, and a bot plays (TIME-3). */
  | { readonly type: 'leave' }
  /** The host starts the match, or another one after it. */
  | { readonly type: 'start' }
  | { readonly type: 'say'; readonly phrase: Phrase }
  /** The host brings everyone back to the waiting room. An unfinished match counts for nobody. */
  | { readonly type: 'end-match' }
  /** The host takes someone's seat away, for good. */
  | { readonly type: 'remove'; readonly seat: Seat }
  /** The host changes the house rules. Only in the waiting room. */
  | { readonly type: 'change-settings'; readonly settings: Settings }
  /** Joins the conversation, or changes whether the own microphone is muted. */
  | { readonly type: 'talk'; readonly muted: boolean }
  | { readonly type: 'stop-talking' }
  /** For one other talker, whose ID is in `to`. */
  | { readonly type: 'signal'; readonly to: string; readonly signal: Signal };

/** What two browsers tell each other to connect directly. Only they understand the text. */
export interface Signal {
  readonly kind: 'offer' | 'answer';
  readonly sdp: string;
}

/** Someone who has joined the conversation. */
export interface Talker {
  /** New each time they join, so that nothing meant for an earlier connection reaches them. */
  readonly id: string;
  readonly seat: Seat;
  readonly muted: boolean;
}

/** A person at the table, as everyone with the link may see them. */
export interface MemberView {
  readonly seat: Seat;
  readonly name: string;
  /** Not connected at the moment. */
  readonly away: boolean;
  /** A bot plays for them until they return (TIME-3). */
  readonly bot: boolean;
}

/** Who is at a table, as one visitor sees it. */
export interface RoomView {
  /** The visitor's own seat, or null if they have none. */
  readonly you: Seat | null;
  /** Who can start the match: whoever has been here longest, of those who are connected. */
  readonly host: Seat | null;
  readonly members: readonly MemberView[];
  readonly settings: Settings;
  readonly started: boolean;
  /** Who is talking. Missing if the server offers no voice. */
  readonly talkers?: readonly Talker[];
}

/** Why somebody did not get a seat. */
export type SeatProblem = 'seat-taken' | 'name-taken' | 'name-unusable';

/** What an online table sends to one visitor. */
export type ServerMessage =
  | { readonly type: 'room'; readonly room: RoomView }
  | { readonly type: 'not-seated'; readonly problem: SeatProblem }
  | {
      readonly type: 'state';
      readonly snapshot: Snapshot;
      /** Who is ready for the next deal. */
      readonly ready: readonly Seat[];
    }
  /** Whose turn is limited, and for how many more milliseconds (TIME-1). Everyone is sent the same. */
  | { readonly type: 'clock'; readonly seat: Seat | null; readonly left: number }
  /** The player's time was up, so a bot played their turn (TIME-2). */
  | { readonly type: 'time-up' }
  | { readonly type: 'refused'; readonly refusal: Refusal }
  | { readonly type: 'said'; readonly seat: Seat; readonly phrase: Phrase }
  /** The host has ended the match. */
  | { readonly type: 'match-ended'; readonly seat: Seat }
  | { readonly type: 'signal'; readonly from: string; readonly signal: Signal };

/** What creating a table needs. Its creator is the first person there. */
export interface TableRequest {
  readonly settings: Settings;
  readonly name: string;
  /** The creator's secret, which opens their seat again later. */
  readonly key: string;
}

/** The name of our messages. A visitor connects with it and their key as WebSocket protocols. */
export const PROTOCOL = 'game-29';

/** A visitor sends PING now and then. The answer shows that the connection still works. */
export const PING = 'ping';
export const PONG = 'pong';

/** How long a table is kept after its last move, in hours. */
export const KEPT_HOURS = 24;
/** How long a table is kept if its match is never started. */
export const KEPT_HOURS_UNSTARTED = 1;

/** Why the server closed a connection. */
export const CLOSE = {
  /** The same player has connected again, for example in another window. */
  replaced: 4001,
  /** There is no such table, or it has been deleted or can no longer be read. */
  gone: 4002,
  /** Far more messages than playing needs. */
  tooMany: 4003,
  /** The match has started, and this visitor is not one of its players. */
  started: 4004,
  /** Too many connections, from one address or to one table. Later it may work. */
  busy: 4005,
  /** The server has used up what it may use in a day. */
  limit: 4006,
  /** Nothing has been heard from the visitor for a while. They can connect again. */
  silent: 4007,
  /** The host has removed this player. */
  removed: 4008,
} as const;

/** A player's secret: 256 random bits, as text. */
export const newKey = (): string =>
  [...crypto.getRandomValues(new Uint8Array(32))]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');

export const isKey = (text: unknown): text is string =>
  typeof text === 'string' && /^[0-9a-f]{64}$/.test(text);

/** Whether a text has the form of a table's ID, which is also what invites people to it. */
export const isTableId = isKey;

/** Longer than any real message, except those that connect two talkers. */
const MAX_LENGTH = 1000;
export const MAX_SIGNAL_LENGTH = 10_000;

/** Reads a visitor's message, or returns null if it is anything else than one. */
export function clientMessageFrom(text: string): ClientMessage | null {
  if (text.length > MAX_SIGNAL_LENGTH) return null;
  try {
    const message = objectFrom(JSON.parse(text));
    if (message.type !== 'signal' && text.length > MAX_LENGTH) return null;
    switch (message.type) {
      case 'ready':
      case 'stop-talking':
      case 'end-match':
      case 'leave':
      case 'start':
      case 'resume':
        return { type: message.type };
      case 'act':
        return { type: 'act', action: actionFrom(message.action) };
      case 'sit':
        if (typeof message.name !== 'string') return null;
        return { type: 'sit', name: message.name, seat: seatFrom(message.seat) };
      case 'remove':
        return { type: 'remove', seat: seatFrom(message.seat) };
      case 'change-settings':
        return { type: 'change-settings', settings: settingsFrom(message.settings) };
      case 'say': {
        const phrase = PHRASES.find((other) => other === message.phrase);
        return phrase ? { type: 'say', phrase } : null;
      }
      case 'talk':
        return typeof message.muted === 'boolean' ? { type: 'talk', muted: message.muted } : null;
      case 'signal': {
        const { kind, sdp } = objectFrom(message.signal);
        if (typeof message.to !== 'string' || typeof sdp !== 'string') return null;
        if (kind !== 'offer' && kind !== 'answer') return null;
        return { type: 'signal', to: message.to, signal: { kind, sdp } };
      }
    }
  } catch {
    // Not a message.
  }
  return null;
}

/** Reads a request for a table, or throws. */
export function tableRequestFrom(value: unknown): TableRequest {
  const { settings, name, key } = objectFrom(value);
  const usable = typeof name === 'string' ? usableName(name) : null;
  if (usable === null || isNameTaken(usable, [])) throw new Error('This name cannot be used.');
  if (!isKey(key)) throw new Error('Not a key.');
  return { settings: settingsFrom(settings), name: usable, key };
}

/** Builds the action anew, so that nothing else in the message gets through. */
function actionFrom(value: unknown): Action {
  const action = objectFrom(value);
  switch (action.type) {
    case 'pass':
    case 'double':
    case 'redouble':
    case 'decline-double':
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
