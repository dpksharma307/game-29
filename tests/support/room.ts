import { expect, vi } from 'vitest';
import type { Seat } from '../../src/engine/seats';
import { DEFAULT_SETTINGS, type Settings } from '../../src/engine/settings';
import type { ClientMessage, ServerMessage } from '../../src/match/protocol';
import type { MatchRecord } from '../../src/match/record';
import { Room, type Member, type VisitorConnection } from '../../src/server/room';
import { seededSource } from './seeded';

export const SETTINGS = { ...DEFAULT_SETTINGS, matchLength: 3 } as const;

export class Visitor implements VisitorConnection {
  readonly received: ServerMessage[] = [];
  closed: number | null = null;
  isIdle = false;
  talker: VisitorConnection['talker'] = null;
  spectator: VisitorConnection['spectator'] = null;
  readonly canJoinLate: boolean;
  /** Browsers write regularly, unless a test makes this one silent. */
  silentSince: number | null = null;
  heardAt = () => this.silentSince ?? Date.now();
  readonly room: Room;
  readonly hash: string;

  /** An older page cannot take a seat or watch during a match. */
  constructor(room: Room, hash: string, canJoinLate = false) {
    this.room = room;
    this.hash = hash;
    this.canJoinLate = canJoinLate;
  }

  send = (text: string) => {
    this.received.push(JSON.parse(text) as ServerMessage);
  };

  close = (code: number) => {
    this.closed = code;
  };

  say(message: ClientMessage | string) {
    this.room.receive(this.hash, this, typeof message === 'string' ? message : JSON.stringify(message));
  }

  sit(name: string, seat: Seat) {
    this.say({ type: 'sit', name, seat });
  }

  last<T extends ServerMessage['type']>(type: T): Extract<ServerMessage, { type: T }> {
    const found = this.received.findLast((message) => message.type === type);
    if (!found) throw new Error(`No ${type} was sent`);
    return found as Extract<ServerMessage, { type: T }>;
  }

  get view() {
    return this.last('room').room;
  }

  count = (type: ServerMessage['type']) =>
    this.received.filter((message) => message.type === type).length;
}

/** What the server stores, as it would find it after a crash. */
interface Stored {
  members: readonly Member[];
  record?: MatchRecord;
  refused?: readonly string[];
  settings?: Settings;
}

export function openRoom(stored: Stored = { members: [] }, alreadyShown = false, seed = 3, changes: Partial<Settings> = {}, voice = false) {
  const room = new Room({
    settings: { ...SETTINGS, ...changes },
    ...stored,
    alreadyShown,
    saveMembers: (members) => {
      stored.members = members;
    },
    saveRefused: (refused) => {
      stored.refused = refused;
    },
    saveSettings: (settings) => {
      stored.settings = settings;
    },
    endMatch: () => {
      delete stored.record;
    },
    beginMatch: (record) => {
      expect(record.steps).toEqual([]);
      stored.record = record;
    },
    saveMatch: (record) => {
      stored.record = record;
    },
    random: seededSource(seed),
    voice,
  });
  const visit = (hash: string, canJoinLate = false) => {
    const visitor = new Visitor(room, hash, canJoinLate);
    room.connect(hash, visitor);
    return visitor;
  };
  return { room, visit, stored };
}

/** Four friends, of whom Asha came first. */
export function seatFour(seed?: number, changes?: Partial<Settings>, voice?: boolean) {
  const open = openRoom(undefined, false, seed, changes, voice);
  const [asha, ben, chitra, dev] = ['hash-a', 'hash-b', 'hash-c', 'hash-d'].map((hash) => open.visit(hash));
  if (!asha || !ben || !chitra || !dev) throw new Error('Nobody came');
  asha.sit('Asha', 'south');
  ben.sit('Ben', 'east');
  chitra.sit('Chitra', 'north');
  dev.sit('Dev', 'west');
  return { ...open, asha, ben, chitra, dev, all: [asha, ben, chitra, dev] };
}

/** Plays with the first legal action each time, until the match is won. */
export function playToEnd(players: readonly Visitor[]) {
  for (let steps = 0; steps < 50_000; steps++) {
    const states = players.map((player) => player.last('state').snapshot);
    if (states[0]?.view.matchWinner && !states[0].trickWinner) return;
    const index = states.findIndex(({ actions }) => actions.length > 0);
    const action = states[index]?.actions[0];
    if (action) players[index]?.say({ type: 'act', action });
    else vi.advanceTimersByTime(500);
  }
  throw new Error('The match does not end');
}
