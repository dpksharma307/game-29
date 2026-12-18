import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Seat } from '../../src/engine/seats';
import { CLOSE, type ServerMessage } from '../../src/match/protocol';
import { MOST_SPECTATORS } from '../../src/server/room';
import { GONE_TIME } from '../../src/server/table';
import { openRoom, playToEnd, seatFour, Visitor } from '../support/room';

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
const states = (visitor: Visitor) => visitor.received.filter(({ type }) => type === 'state');
const deals = (visitor: Visitor) =>
  visitor.received.filter(
    (message): message is Extract<ServerMessage, { type: 'state' }> => message.type === 'state',
  );
const snapshotOf = (visitor: Visitor) => visitor.last('state').snapshot;

/** Plays with the first legal action of whoever is asked, so many times. */
function play(players: readonly Visitor[], moves: number) {
  for (let done = 0, waited = 0; done < moves; ) {
    if (waited > 10_000) throw new Error('Nobody is asked');
    const asked = players.find((player) => states(player).length > 0 && snapshotOf(player).actions.length > 0);
    const action = asked && snapshotOf(asked).actions[0];
    if (asked && action) {
      asked.say({ type: 'act', action });
      done++;
    } else {
      vi.advanceTimersByTime(500);
      waited++;
    }
  }
}

/** Plays on, and says ready between deals, until `isDone`. */
function playUntil(players: readonly Visitor[], isDone: () => boolean) {
  for (let steps = 0; steps < 20_000; steps++) {
    if (isDone()) return;
    const asked = players.find((player) => states(player).length > 0 && snapshotOf(player).actions.length > 0);
    const action = asked && snapshotOf(asked).actions[0];
    if (asked && action) {
      asked.say({ type: 'act', action });
      continue;
    }
    for (const player of players) player.say({ type: 'ready' });
    vi.advanceTimersByTime(500);
  }
  throw new Error('It never happened');
}

/** Two friends at South and North, and bots in the other seats. */
function twoFriends() {
  const open = openRoom();
  const asha = open.visit('hash-a');
  const chitra = open.visit('hash-c');
  asha.sit('Asha', 'south');
  chitra.sit('Chitra', 'north');
  start(asha);
  return { ...open, asha, chitra, players: [asha, chitra] };
}

test('JOIN-1: a newer page can take a seat that a bot plays, an older one is told that the match has started', () => {
  const { visit, asha, players } = twoFriends();
  play(players, 3);
  const older = visit('hash-o');
  expect(older.closed).toBe(CLOSE.started);
  const eva = visit('hash-e', true);
  expect(eva.closed).toBeNull();
  expect(eva.view).toMatchObject({ you: null, started: true, gamePoints: { 'south-north': 0, 'east-west': 0 } });
  eva.sit('Eva', 'east');
  expect(asha.view.members.map(({ name, seat }) => [name, seat])).toEqual([['Asha', 'south'], ['Chitra', 'north'], ['Eva', 'east']]);
  expect(eva.view.you).toBe('east');
});

test('JOIN-1: not a seat a person plays, nor a second seat, nor a name in use', () => {
  const { visit, asha, chitra } = twoFriends();
  const eva = visit('hash-e', true);
  for (const seat of ['south', 'north'] as const) {
    eva.sit('Eva', seat);
    expect(eva.last('not-seated').problem).toBe('seat-taken');
  }
  eva.sit('asha', 'east');
  expect(eva.last('not-seated').problem).toBe('name-taken');
  chitra.sit('Chitra', 'east');
  expect(chitra.view.you).toBe('north');
  expect(asha.view.members).toHaveLength(2);
  eva.sit('Eva', 'east');
  // A seat that someone has just taken is not free either, though a bot plays it for now.
  const fay = visit('hash-f', true);
  fay.sit('Fay', 'east');
  expect(fay.last('not-seated').problem).toBe('seat-taken');
});

test('JOIN-1, JOIN-3: the seats of someone who left, was removed or has been away a minute can be taken', () => {
  for (const how of ['left', 'removed', 'away'] as const) {
    const { visit, asha, ben, chitra, dev } = seatFour();
    start(asha);
    play([asha, ben, chitra, dev], 2);
    if (how === 'left') ben.say({ type: 'leave' });
    if (how === 'removed') asha.say({ type: 'remove', seat: 'east' });
    if (how === 'away') {
      asha.room.disconnect('hash-b', ben);
      // Not yet: the seat is still waiting for Ben.
      const early = visit('hash-e', true);
      early.sit('Eva', 'east');
      expect(early.last('not-seated').problem).toBe('seat-taken');
      vi.advanceTimersByTime(GONE_TIME);
    }
    const eva = visit('hash-e', true);
    eva.sit('Eva', 'east');
    expect(eva.view.you).toBe('east');
    expect(asha.view.members.find(({ seat }) => seat === 'east')?.name).toBe('Eva');
    if (how === 'removed') continue;
    // The one who lost the seat is told, also when coming back, and can take another one.
    if (how === 'left') expect(ben.last('seat-taken')).toEqual({ type: 'seat-taken', seat: 'east', name: 'Eva' });
    const back = visit('hash-b', true);
    expect(back.last('seat-taken')).toEqual({ type: 'seat-taken', seat: 'east', name: 'Eva' });
    expect(back.view.you).toBeNull();
    expect(back.received.some(({ type }) => type === 'state')).toBe(false);
    dev.say({ type: 'leave' });
    back.sit('Ben', 'west');
    expect(back.view.you).toBe('west');
  }
});

test.each([0, 1, 4, 9, 17, 30])('JOIN-2, JOIN-4: after %i moves, the newcomer sees nothing of the seat until the next deal', (moves) => {
  const { visit, asha, chitra, players } = twoFriends();
  play(players, moves);
  const before = snapshotOf(asha).view;
  const eva = visit('hash-e', true);
  eva.sit('Eva', 'east');
  // JOIN-4
  expect(snapshotOf(asha).view.gamePoints).toEqual(before.gamePoints);
  expect(snapshotOf(asha).view.dealer).toBe(before.dealer);
  const isBetween = before.deal?.stage.name === 'finished';
  if (isBetween) {
    expect(snapshotOf(eva).view.seat).toBe('east');
    return;
  }
  expect(eva.view.members.find(({ seat }) => seat === 'east')).toMatchObject({ bot: true, waits: true });
  vi.advanceTimersByTime(2000);
  expect(eva.received.some(({ type }) => type === 'state')).toBe(false);
  expect(JSON.stringify(eva.received)).not.toMatch(/[♠♥♦♣]/);
  const deal = snapshotOf(asha).view.deal;
  playUntil([asha, chitra], () => states(eva).length > 0);
  // The first thing it sees is the start of the next deal.
  expect(snapshotOf(eva).view.seat).toBe('east');
  expect(snapshotOf(eva).view.deal?.stage.name).toBe('auction');
  expect(snapshotOf(eva).view.deal).not.toEqual(deal);
  expect(eva.view.members.find(({ seat }) => seat === 'east')).toMatchObject({ bot: false });
  expect(eva.view.members.find(({ seat }) => seat === 'east')?.waits).toBeUndefined();
  playToEnd([asha, eva, chitra]);
});

test('JOIN-2: after a stop of the server, the newcomer still waits for the next deal', () => {
  const { visit, stored, players } = twoFriends();
  play(players, 6);
  visit('hash-e', true).sit('Eva', 'east');
  expect(stored.members.find(({ seat }) => seat === 'east')?.from).toBe(2);
  vi.clearAllTimers();
  const copy = openRoom(stored);
  const eva = copy.visit('hash-e', true);
  const again = [copy.visit('hash-a'), copy.visit('hash-c')];
  expect(eva.view.members.find(({ seat }) => seat === 'east')).toMatchObject({ bot: true, waits: true });
  vi.advanceTimersByTime(3000);
  expect(states(eva)).toEqual([]);
  playUntil(again, () => states(eva).length > 0);
  expect(snapshotOf(eva).view.deal?.stage.name).toBe('auction');
});

test('WATCH-1: nothing of the match before the host says yes, nothing after a no, and four at most', () => {
  const { visit, asha, chitra } = twoFriends();
  const eva = visit('hash-e', true);
  eva.say({ type: 'ask-to-watch', name: 'Eva' });
  expect(eva.view.watching).toEqual({ name: 'Eva', status: 'asking', seat: null });
  expect(chitra.view.asking).toBeUndefined();
  const [request] = asha.view.asking ?? [];
  if (!request) throw new Error('The host is not asked');
  expect(request.name).toBe('Eva');
  // Only the host answers.
  chitra.say({ type: 'answer-watch', id: request.id, yes: true });
  eva.say({ type: 'watch', seat: 'south' });
  vi.advanceTimersByTime(5000);
  expect(states(eva)).toEqual([]);
  asha.say({ type: 'answer-watch', id: request.id, yes: false });
  expect(eva.last('not-watching').problem).toBe('refused');
  expect(eva.view.watching).toBeUndefined();
  eva.say({ type: 'watch', seat: 'south' });
  vi.advanceTimersByTime(5000);
  expect(states(eva)).toEqual([]);

  const four = ['f', 'g', 'h', 'i'].map((letter) => {
    const spectator = visit(`hash-${letter}`, true);
    spectator.say({ type: 'ask-to-watch', name: `Friend ${letter}` });
    return spectator;
  });
  expect(four.every(({ view }) => view.watching?.status === 'asking')).toBe(true);
  eva.say({ type: 'ask-to-watch', name: 'Eva' });
  expect(eva.last('not-watching').problem).toBe('full');
  expect(MOST_SPECTATORS).toBe(4);
  eva.say({ type: 'ask-to-watch', name: 'Chitra' });
  expect(eva.last('not-watching').problem).toBe('name-taken');
});

test('WATCH-1: whoever stands in for an absent host answers', () => {
  const { room, visit, asha, chitra } = twoFriends();
  room.disconnect('hash-a', asha);
  const eva = visit('hash-e', true);
  eva.say({ type: 'ask-to-watch', name: 'Eva' });
  const id = chitra.view.asking?.[0]?.id ?? '';
  chitra.say({ type: 'answer-watch', id, yes: true });
  expect(eva.view.watching?.status).toBe('watching');
});

/** Asks to watch, and the host says yes. */
function letWatch(host: Visitor, spectator: Visitor, name: string, seat: Seat | null) {
  spectator.say({ type: 'ask-to-watch', name });
  const id = host.view.asking?.find((asking) => asking.name === name)?.id ?? '';
  host.say({ type: 'answer-watch', id, yes: true });
  if (seat) spectator.say({ type: 'watch', seat });
}

test('WATCH-2, WATCH-3: a spectator sees exactly what the seat sees, at the same moment, and can never act', () => {
  const { visit, asha, chitra, players } = twoFriends();
  const eva = visit('hash-e', true);
  letWatch(asha, eva, 'Eva', 'north');
  expect(asha.view.spectators).toEqual([{ id: expect.any(String) as string, name: 'Eva', seat: 'north' }]);
  expect(chitra.view.spectators?.[0]).toMatchObject({ name: 'Eva', seat: 'north' });
  for (let moves = 0; moves < 40; moves++) {
    play(players, 1);
    const own = { ...snapshotOf(chitra), actions: [] };
    expect(snapshotOf(eva)).toEqual(own);
    expect(eva.last('clock')).toEqual(chitra.last('clock'));
    // Whatever it sends to act is ignored.
    const action = snapshotOf(chitra).actions[0];
    if (action) {
      const length = chitra.received.length;
      eva.say({ type: 'act', action });
      eva.say({ type: 'ready' });
      expect(chitra.received).toHaveLength(length);
    }
  }
  eva.say({ type: 'watch', seat: 'south' });
  expect(snapshotOf(eva)).toEqual({ ...snapshotOf(asha), actions: [] });
  expect(asha.view.spectators?.[0]?.seat).toBe('south');
});

test('WATCH-2: over a whole match, a spectator is sent no card that its seat may not see', () => {
  const { visit, asha, players } = twoFriends();
  const eva = visit('hash-e', true);
  // A person's seat, which is asked to act, unlike a bot's.
  letWatch(asha, eva, 'Eva', 'north');
  playToEnd(players);
  for (const message of deals(eva)) {
    expect(message.snapshot.view.seat).toBe('north');
    expect(message.snapshot.actions).toEqual([]);
  }
});

test('WATCH-4: spectators talk like players', () => {
  const open = openRoom(undefined, false, 3, {}, true);
  const asha = open.visit('hash-a');
  asha.sit('Asha', 'south');
  start(asha);
  const eva = open.visit('hash-e', true);
  // Not before the yes.
  eva.say({ type: 'talk', muted: false });
  expect(asha.view.talkers).toEqual([]);
  letWatch(asha, eva, 'Eva', 'south');
  eva.say({ type: 'talk', muted: false });
  asha.say({ type: 'talk', muted: false });
  const talkers = asha.view.talkers ?? [];
  expect(talkers.map(({ seat, name }) => [seat, name ?? null])).toEqual([['south', null], [null, 'Eva']]);
  const [ashaTalker, evaTalker] = talkers;
  eva.say({ type: 'signal', to: ashaTalker?.id ?? '', signal: { kind: 'offer', sdp: 'x' } });
  expect(asha.last('signal')).toEqual({ type: 'signal', from: evaTalker?.id, signal: { kind: 'offer', sdp: 'x' } });
  // Sent away, they leave the conversation.
  asha.say({ type: 'send-away', id: asha.view.spectators?.[0]?.id ?? '' });
  expect(asha.view.talkers?.map(({ seat }) => seat)).toEqual(['south']);
});

test('WATCH-5: a spectator sent away cannot come back, also after a stop of the server', () => {
  const { visit, stored, asha, chitra } = twoFriends();
  const eva = visit('hash-e', true);
  letWatch(asha, eva, 'Eva', 'south');
  chitra.say({ type: 'send-away', id: asha.view.spectators?.[0]?.id ?? '' });
  expect(eva.closed).toBeNull();
  asha.say({ type: 'send-away', id: asha.view.spectators?.[0]?.id ?? '' });
  expect(eva.closed).toBe(CLOSE.removed);
  expect(asha.view.spectators).toEqual([]);
  expect(visit('hash-e', true).closed).toBe(CLOSE.removed);
  expect(openRoom(stored).visit('hash-e', true).closed).toBe(CLOSE.removed);
});

test('WATCH-6, WATCH-7: a spectator takes a bot seat, and spectators are in the waiting room when the match is ended', () => {
  const { visit, asha, players } = twoFriends();
  const eva = visit('hash-e', true);
  const fay = visit('hash-f', true);
  letWatch(asha, eva, 'Eva', 'south');
  letWatch(asha, fay, 'Fay', 'north');
  play(players, 2);
  eva.sit('Eva', 'west');
  expect(eva.view).toMatchObject({ you: 'west' });
  expect(eva.view.watching).toBeUndefined();
  expect(asha.view.spectators?.map(({ name }) => name)).toEqual(['Fay']);
  asha.say({ type: 'end-match' });
  expect(fay.view).toMatchObject({ started: false, you: null });
  expect(fay.view.watching).toBeUndefined();
  expect(fay.closed).toBeNull();
  fay.sit('Fay', 'east');
  start(asha);
  expect(snapshotOf(fay).view.seat).toBe('east');
});

test('a table that sleeps and wakes keeps its spectators and whom they watch', () => {
  const { visit, stored, asha, chitra } = twoFriends();
  const eva = visit('hash-e', true);
  letWatch(asha, eva, 'Eva', 'north');
  vi.clearAllTimers();
  const woken = openRoom(stored, true);
  const sleepers = [asha, chitra, eva].map((visitor) => {
    const sleeper = new Visitor(woken.room, visitor.hash, visitor.canJoinLate);
    sleeper.spectator = visitor.spectator;
    sleeper.talker = visitor.talker;
    return sleeper;
  });
  woken.room.wakeUp(new Map(sleepers.map((visitor) => [visitor.hash, visitor])));
  const [, , evaAwake] = sleepers;
  asha.say({ type: 'ready' });
  vi.advanceTimersByTime(3000);
  const ashaAwake = sleepers[0];
  ashaAwake?.say({ type: 'leave' });
  expect(evaAwake?.view.spectators?.[0]).toMatchObject({ name: 'Eva', seat: 'north' });
  expect(states(evaAwake ?? eva).length).toBeGreaterThan(0);
  expect(evaAwake && snapshotOf(evaAwake).view.seat).toBe('north');
});
