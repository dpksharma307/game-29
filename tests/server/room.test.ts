import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { SEATS, type Seat } from '../../src/engine/seats';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import {
  CLOSE,
  PHRASE_PAUSE,
  PHRASES,
  type ClientMessage,
  type ServerMessage,
} from '../../src/match/protocol';
import type { MatchRecord } from '../../src/match/record';
import { Room, type Member } from '../../src/server/room';
import type { Connection } from '../../src/server/table';
import { seededSource } from '../support/seeded';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const SETTINGS = { ...DEFAULT_SETTINGS, matchLength: 3 } as const;

class Visitor implements Connection {
  readonly received: ServerMessage[] = [];
  closed: number | null = null;
  readonly room: Room;
  readonly hash: string;

  constructor(room: Room, hash: string) {
    this.room = room;
    this.hash = hash;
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
}

function openRoom(stored: Stored = { members: [] }, alreadyShown = false) {
  const room = new Room({
    settings: SETTINGS,
    ...stored,
    alreadyShown,
    saveMembers: (members) => {
      stored.members = members;
    },
    beginMatch: (record) => {
      expect(record.steps).toEqual([]);
      stored.record = record;
    },
    saveMatch: (record) => {
      stored.record = record;
    },
    random: seededSource(3),
  });
  const visit = (hash: string) => {
    const visitor = new Visitor(room, hash);
    room.connect(hash, visitor);
    return visitor;
  };
  return { room, visit, stored };
}

/** Four friends, of whom Asha came first. */
function seatFour() {
  const open = openRoom();
  const [asha, ben, chitra, dev] = ['hash-a', 'hash-b', 'hash-c', 'hash-d'].map(open.visit);
  if (!asha || !ben || !chitra || !dev) throw new Error('Nobody came');
  asha.sit('Asha', 'south');
  ben.sit('Ben', 'east');
  chitra.sit('Chitra', 'north');
  dev.sit('Dev', 'west');
  return { ...open, asha, ben, chitra, dev, all: [asha, ben, chitra, dev] };
}

/** Plays with the first legal action each time, until the match is won. */
function playToEnd(players: readonly Visitor[]) {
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

test('people sit down, change seats and leave, and everyone sees it', () => {
  const { visit, stored } = openRoom();
  const asha = visit('hash-a');
  expect(asha.view).toEqual({ you: null, host: null, members: [], settings: SETTINGS, started: false });
  asha.sit(' Asha ', 'south');
  const ben = visit('hash-b');
  expect(ben.view.members).toEqual([{ seat: 'south', name: 'Asha', away: false }]);
  ben.sit('Ben', 'east');
  expect(asha.view).toMatchObject({ you: 'south', host: 'south' });
  expect(ben.view).toMatchObject({ you: 'east', host: 'south' });
  ben.sit('Benny', 'north');
  expect(asha.view.members.map(({ name, seat }) => [name, seat])).toEqual([['Asha', 'south'], ['Benny', 'north']]);
  // Asha changes seats and stays the host.
  asha.sit('Asha', 'west');
  expect(ben.view.host).toBe('west');
  asha.say({ type: 'leave' });
  expect(asha.view.you).toBeNull();
  expect(ben.view).toMatchObject({ host: 'north', members: [{ name: 'Benny' }] });
  expect(stored.members).toEqual([{ seat: 'north', name: 'Benny', keyHash: 'hash-b' }]);
});

test('of two people who want the same seat or name, one gets it and the other is told', () => {
  const { visit } = openRoom();
  const [asha, ben] = [visit('hash-a'), visit('hash-b')];
  asha.sit('Asha', 'south');
  ben.sit('Ben', 'south');
  expect(ben.last('not-seated').problem).toBe('seat-taken');
  ben.sit('ASHA', 'east');
  expect(ben.last('not-seated').problem).toBe('name-taken');
  ben.sit('West', 'east');
  expect(ben.last('not-seated').problem).toBe('name-taken');
  ben.sit('  ', 'east');
  expect(ben.last('not-seated').problem).toBe('name-unusable');
  expect(ben.view.you).toBeNull();
  expect(ben.view.members).toHaveLength(1);
  expect(asha.count('not-seated')).toBe(0);
  ben.sit('Ben', 'east');
  // Someone who has a seat does not lose it by failing to change.
  ben.sit('Ben', 'south');
  expect(ben.view).toMatchObject({ you: 'east' });
});

test('only the host starts, and the longest there stands in for an absent host', () => {
  const { room, visit, asha, ben, chitra } = seatFour();
  const guest = visit('hash-g');
  for (const other of [ben, chitra, guest]) other.say({ type: 'start' });
  ben.say('{"type":"start","seat":"south","host":"east","you":"south"}');
  expect(ben.view.started).toBe(false);

  room.disconnect('hash-a', asha);
  expect(ben.view).toMatchObject({ host: 'east' });
  expect(ben.view.members[0]).toEqual({ seat: 'south', name: 'Asha', away: true });
  // The host comes back, and is the host again.
  const again = visit('hash-a');
  expect(ben.view.host).toBe('south');
  room.disconnect('hash-a', again);
  ben.say({ type: 'start' });
  vi.advanceTimersByTime(1);
  expect(chitra.view.started).toBe(true);
  expect(chitra.last('state').snapshot.view.seat).toBe('north');
  expect(guest.closed).toBe(CLOSE.started);
  expect(guest.count('state')).toBe(0);
  // Asha was away at the start, and can still return to her seat.
  const back = visit('hash-a');
  expect(back.closed).toBeNull();
  expect(back.last('state').snapshot.view.seat).toBe('south');
});

test('after the start only the players can return, and nobody can change seats or leave', () => {
  const { room, visit, stored, all, asha, ben } = seatFour();
  const before = stored.members;
  asha.say({ type: 'start' });
  vi.advanceTimersByTime(1);
  const late = visit('hash-l');
  expect(late.closed).toBe(CLOSE.started);
  expect(late.received).toEqual([]);
  ben.sit('Ben', 'north');
  ben.sit('Other', 'east');
  ben.say({ type: 'leave' });
  asha.say({ type: 'start' });
  expect(stored.members).toEqual(before);
  for (const player of all) {
    room.disconnect(player.hash, player);
    const back = visit(player.hash);
    expect(back.last('state')).toEqual(player.last('state'));
    expect(back.view.you).toBe(player.view.you);
  }
});

test.each<[readonly Seat[]]>([[['west']], [['south', 'north']], [['south', 'east']], [SEATS]])(
  'people in %j play a match to 3, and then another one',
  (seats) => {
    const { visit, stored } = openRoom();
    const players = seats.map((seat, index) => {
      const player = visit(`hash-${seat}`);
      player.sit(`Friend ${String(index)}`, seat);
      return player;
    });
    const [host] = players;
    if (!host) throw new Error('No host');
    host.say({ type: 'start' });
    vi.advanceTimersByTime(1);
    playToEnd(players);
    const points = Object.values(host.last('state').snapshot.view.gamePoints).map(Math.abs);
    expect(Math.max(...points)).toBe(3);
    const { length } = stored.record?.steps ?? [];
    players.at(-1)?.say({ type: 'start' });
    if (players.length > 1) expect(stored.record?.steps).toHaveLength(length);
    if (players.length > 2) {
      // Someone has had enough. A bot takes the seat.
      const leaver = players.pop();
      leaver?.say({ type: 'leave' });
      expect(host.view.members).toHaveLength(players.length);
    }
    if (players.length > 1 || !host.last('state').snapshot.view.deal) host.say({ type: 'start' });
    vi.advanceTimersByTime(1);
    const { view } = host.last('state').snapshot;
    expect(view.matchWinner).toBeNull();
    expect(view.gamePoints).toEqual({ 'south-north': 0, 'east-west': 0 });
    playToEnd(players);
  },
);

test('ready-made messages reach every player, at most one every 5 seconds', () => {
  const { asha, ben, all } = seatFour();
  ben.say({ type: 'say', phrase: 'sorry' });
  expect(asha.count('said')).toBe(0); // Not in the waiting room.
  asha.say({ type: 'start' });
  ben.say({ type: 'say', phrase: 'sorry' });
  ben.say({ type: 'say', phrase: 'good-luck' });
  asha.say({ type: 'say', phrase: 'good-luck' });
  for (const player of all) {
    expect(player.received.filter(({ type }) => type === 'said')).toEqual([
      { type: 'said', seat: 'east', phrase: 'sorry' },
      { type: 'said', seat: 'south', phrase: 'good-luck' },
    ]);
  }
  vi.advanceTimersByTime(PHRASE_PAUSE);
  for (const text of [
    '{"type":"say"}',
    '{"type":"say","phrase":"I have the J"}',
    '{"type":"say","phrase":["sorry"]}',
    '{"type":"say","text":"hello"}',
  ]) {
    ben.say(text);
  }
  expect(asha.count('said')).toBe(2);
  ben.say(`{"type":"say","phrase":"${PHRASES[0]}","text":"hello","seat":"south"}`);
  expect(asha.last('said')).toEqual({ type: 'said', seat: 'east', phrase: PHRASES[0] });
});

test('nobody is sent a key, its hash, or a card that is not theirs', () => {
  const { visit, asha, all } = seatFour();
  const guest = visit('hash-g');
  asha.say({ type: 'start' });
  vi.advanceTimersByTime(1);
  for (const visitor of [...all, guest]) {
    const sent = JSON.stringify(visitor.received);
    expect(sent).not.toMatch(/hash/i);
    for (const message of visitor.received) {
      if (message.type === 'room') {
        expect(Object.keys(message.room).sort()).toEqual(['host', 'members', 'settings', 'started', 'you']);
        for (const member of message.room.members) {
          expect(Object.keys(member).sort()).toEqual(['away', 'name', 'seat']);
        }
      }
      if (message.type === 'state') expect(message.snapshot.view.seat).toBe(visitor.view.you);
    }
  }
  expect(JSON.stringify(guest.received)).not.toMatch(/[♠♥♦♣]/);
});

test('a room goes on after a crash, and wakes from sleep without anyone noticing', () => {
  const { stored, asha, all } = seatFour();
  for (const started of [false, true]) {
    if (started) {
      asha.say({ type: 'start' });
      vi.advanceTimersByTime(1);
    }
    const known = all.map((player) => player.view);
    vi.clearAllTimers();
    const woken = openRoom(stored, true);
    const sleepers = all.map(({ hash }) => new Visitor(woken.room, hash));
    woken.room.wakeUp(new Map(sleepers.map((visitor) => [visitor.hash, visitor])));
    expect(sleepers.map(({ received }) => received)).toEqual([[], [], [], []]);
    // The end of a connection may be what wakes it, with that connection already gone.
    const [, ...rest] = sleepers;
    const late = openRoom(stored, true);
    const others = rest.map(({ hash }) => new Visitor(late.room, hash));
    late.room.wakeUp(new Map(others.map((visitor) => [visitor.hash, visitor])));
    late.room.disconnect('hash-a', new Visitor(late.room, 'hash-a'));
    expect(others[0]?.view.members[0]).toMatchObject({ name: 'Asha', away: true });

    vi.clearAllTimers();
    const crashed = openRoom(stored);
    const back = all.map(({ hash }) => crashed.visit(hash));
    expect(back.map((visitor) => visitor.view)).toEqual(known);
    vi.clearAllTimers();
  }
});

test('a flood of messages closes only its own connection', () => {
  const { visit, ben, all } = seatFour();
  for (let count = 0; count < 100; count++) ben.say('x');
  expect(all.map(({ closed }) => closed)).toEqual([null, CLOSE.tooMany, null, null]);
  expect(all[0]?.view.members[1]?.away).toBe(true);
  expect(visit('hash-b').view.you).toBe('east');
});

test('a table does not take in endless visitors, but always its own people', () => {
  const { visit, all } = seatFour();
  const guests = Array.from({ length: 20 }, (_, index) => visit(`guest-${String(index)}`));
  expect(guests.filter(({ closed }) => closed === CLOSE.busy)).toHaveLength(12);
  expect(visit('hash-a').closed).toBeNull();
  // The same person in another window replaces the first.
  expect(all[0]?.closed).toBe(CLOSE.replaced);
});

test('nonsense never changes a room', () => {
  const { stored, all, asha } = seatFour();
  const before = JSON.stringify(stored);
  for (const text of [
    '', 'null', '[]', '{', '{"type":"sit"}', '{"type":"sit","name":1,"seat":"south"}',
    '{"type":"sit","name":"Asha","seat":"up"}', '{"type":"sit","seat":"south"}',
    '{"type":"room"}', '{"type":"__proto__"}', '{"type":"act","action":{"type":"pass"}}', '{"type":"ready"}',
    `{"type":"sit","name":"${'x'.repeat(5000)}","seat":"south"}`, 'ping',
  ]) {
    asha.say(text);
  }
  expect(JSON.stringify(stored)).toBe(before);
  expect(all.map(({ closed }) => closed)).toEqual([null, null, null, null]);
});
