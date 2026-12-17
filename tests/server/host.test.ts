import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { SEATS, type Seat } from '../../src/engine/seats';
import { CLOSE } from '../../src/match/protocol';
import { openRoom, playToEnd, seatFour, SETTINGS, type Visitor } from '../support/room';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const start = (host: Visitor) => {
  host.say({ type: 'start' });
  vi.advanceTimersByTime(1);
};
const counts = (players: readonly Visitor[]) => players.map((player) => player.received.length);

/** Everyone who is asked takes their first choice, so many times. */
function play(players: readonly Visitor[], moves: number) {
  for (let done = 0; done < moves; ) {
    const asked = players.find((player) => player.last('state').snapshot.actions.length > 0);
    const action = asked?.last('state').snapshot.actions[0];
    if (asked && action) {
      asked.say({ type: 'act', action });
      done++;
    } else vi.advanceTimersByTime(500);
  }
}

test.each<[readonly Seat[]]>([[['south']], [['south', 'north']], [['south', 'east', 'west']], [SEATS]])(
  'the host ends a match at any moment, and people in %j play another one',
  (seats) => {
    for (const moves of [0, 1, 2, 5, 9, 14, 23]) {
      const { visit, stored } = openRoom();
      const players = seats.map((seat, index) => {
        const player = visit(`hash-${seat}`);
        player.sit(`Friend ${String(index)}`, seat);
        return player;
      });
      const [host] = players;
      if (!host) throw new Error('No host');
      start(host);
      play(players, moves);
      host.say({ type: 'end-match' });
      for (const player of players) {
        expect(player.view).toMatchObject({ started: false, settings: SETTINGS, host: 'south' });
        expect(player.last('match-ended').seat).toBe('south');
        expect(player.closed).toBeNull();
      }
      expect(stored.record).toBeUndefined();
      // No clock, bot or pause of the old match runs on.
      const before = counts(players);
      vi.advanceTimersByTime(10 * 60_000);
      expect(counts(players)).toEqual(before);
      expect(stored.record).toBeUndefined();
      if (moves !== 9) continue;
      start(host);
      expect(host.last('state').snapshot.view.gamePoints).toEqual({ 'south-north': 0, 'east-west': 0 });
      playToEnd(players);
      expect(host.last('state').snapshot.view.matchWinner).not.toBeNull();
    }
  },
);

test('ending a match while the result of a deal is shown deals no other', () => {
  const { stored, asha, all } = seatFour();
  start(asha);
  const isFinished = () => asha.last('state').snapshot.view.deal?.stage.name === 'finished' && !asha.last('state').snapshot.trickWinner;
  for (let moves = 0; !isFinished(); moves++) {
    if (moves > 2000) throw new Error('The deal does not end');
    const asked = all.find((player) => player.last('state').snapshot.actions.length > 0);
    const action = asked?.last('state').snapshot.actions[0];
    if (asked && action) asked.say({ type: 'act', action });
    else vi.advanceTimersByTime(500);
  }
  expect(asha.last('state').snapshot.view.matchWinner).toBeNull();
  asha.say({ type: 'end-match' });
  const before = counts(all);
  vi.advanceTimersByTime(10 * 60_000);
  expect(counts(all)).toEqual(before);
  expect(stored.record).toBeUndefined();
});

test('after a match, other people can come and seats can change', () => {
  const { visit, asha, ben, chitra, dev } = seatFour();
  start(asha);
  play([asha, ben, chitra, dev], 3);
  asha.say({ type: 'end-match' });
  dev.say({ type: 'leave' });
  ben.sit('Ben', 'west');
  const eva = visit('hash-e');
  eva.sit('Eva', 'east');
  expect(asha.view.members.map(({ name, seat }) => [name, seat])).toEqual([
    ['Asha', 'south'], ['Ben', 'west'], ['Chitra', 'north'], ['Eva', 'east'],
  ]);
  start(asha);
  expect(eva.last('state').snapshot.view.seat).toBe('east');
  expect(ben.last('state').snapshot.view.seat).toBe('west');
});

test('only the host can do any of it, and whoever stands in for an absent host', () => {
  const { room, visit, asha, ben, chitra, all } = seatFour();
  const guest = visit('hash-g');
  const settings = { ...SETTINGS, minimumBid: 17 } as const;
  for (const other of [ben, guest]) {
    other.say({ type: 'change-settings', settings });
    other.say({ type: 'remove', seat: 'north' });
  }
  asha.say({ type: 'remove', seat: 'south' });
  expect(asha.view.settings).toEqual(SETTINGS);
  expect(asha.view.members).toHaveLength(4);
  start(asha);
  ben.say({ type: 'end-match' });
  ben.say({ type: 'remove', seat: 'north' });
  asha.say({ type: 'remove', seat: 'south' });
  expect(asha.view).toMatchObject({ started: true });
  expect(all.map(({ closed }) => closed)).toEqual([null, null, null, null]);
  expect(asha.view.members).toHaveLength(4);

  room.disconnect('hash-a', asha);
  expect(ben.view.host).toBe('east');
  ben.say({ type: 'end-match' });
  expect(chitra.view.started).toBe(false);
  expect(chitra.last('match-ended').seat).toBe('east');
});

test('a removed player loses the seat in the waiting room, and the link does not bring them back', () => {
  const { visit, stored, asha, ben } = seatFour();
  asha.say({ type: 'remove', seat: 'east' });
  expect(ben.closed).toBe(CLOSE.removed);
  expect(asha.view.members.map(({ seat }) => seat)).toEqual(['south', 'north', 'west']);
  const back = visit('hash-b');
  expect(back.closed).toBe(CLOSE.removed);
  expect(back.received).toEqual([]);
  // Nor after the server has stopped.
  expect(openRoom(stored).visit('hash-b').closed).toBe(CLOSE.removed);
  // Someone else can have the seat, and the name.
  const other = visit('hash-e');
  other.sit('Ben', 'east');
  expect(asha.view.members).toHaveLength(4);
  // A free seat has nobody to remove.
  other.say({ type: 'leave' });
  asha.say({ type: 'remove', seat: 'east' });
  expect(stored.refused).toEqual(['hash-b']);
});

test('TIME-3: a bot plays to the end for a player who is removed during a match', () => {
  const { visit, stored, asha, ben, chitra, dev } = seatFour();
  start(asha);
  play([asha, ben, chitra, dev], 6);
  // Also while everyone waits for this player.
  const others = [asha, chitra, dev];
  for (let time = 0; ben.last('state').snapshot.actions.length === 0; time++) {
    if (time > 1000) throw new Error('Ben is never asked');
    const asked = others.find((player) => player.last('state').snapshot.actions.length > 0);
    const action = asked?.last('state').snapshot.actions[0];
    if (asked && action) asked.say({ type: 'act', action });
    else vi.advanceTimersByTime(500);
  }
  asha.say({ type: 'remove', seat: 'east' });
  expect(ben.closed).toBe(CLOSE.removed);
  const { length } = ben.received;
  expect(asha.view.members.map(({ seat }) => seat)).toEqual(['south', 'north', 'west']);
  expect(visit('hash-b').closed).toBe(CLOSE.removed);
  // The match can be taken up again from what is stored.
  const copy = openRoom({ ...stored }).visit('hash-a');
  expect(copy.last('state').snapshot.view).toEqual(asha.last('state').snapshot.view);
  playToEnd(others);
  expect(ben.received).toHaveLength(length);
});

test('SET-1 to SET-7: the host changes the house rules between matches, and not during one', () => {
  const { stored, asha, ben } = seatFour();
  const settings = { ...SETTINGS, minimumBid: 17, matchLength: 6, turnTime: 60, doubling: true, lastTrickPoint: true } as const;
  asha.say({ type: 'change-settings', settings });
  expect(ben.view.settings).toEqual(settings);
  expect(stored.settings).toEqual(settings);
  for (const wrong of [{ minimumBid: 15 }, { matchLength: 4 }, { direction: 'up' }, { turnTime: 1 }]) {
    asha.say(JSON.stringify({ type: 'change-settings', settings: { ...settings, ...wrong } }));
  }
  asha.say('{"type":"change-settings"}');
  expect(ben.view.settings).toEqual(settings);
  start(asha);
  asha.say({ type: 'change-settings', settings: SETTINGS });
  expect(ben.view.settings).toEqual(settings);
  expect(ben.last('state').snapshot.view.settings).toEqual(settings);
  asha.say({ type: 'end-match' });
  asha.say({ type: 'change-settings', settings: SETTINGS });
  start(asha);
  expect(ben.last('state').snapshot.view.settings).toEqual(SETTINGS);
});

test('a conversation goes on when a match is ended, and ends for a removed player', () => {
  const { asha, ben, chitra } = seatFour(undefined, undefined, true);
  for (const player of [asha, ben, chitra]) player.say({ type: 'talk', muted: false });
  start(asha);
  asha.say({ type: 'end-match' });
  expect(asha.view.talkers?.map(({ seat }) => seat)).toEqual(['south', 'east', 'north']);
  asha.say({ type: 'remove', seat: 'east' });
  expect(asha.view.talkers?.map(({ seat }) => seat)).toEqual(['south', 'north']);
});
