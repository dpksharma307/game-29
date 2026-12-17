import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Action } from '../../src/engine/actions';
import { SEATS, type Seat } from '../../src/engine/seats';
import { viewFor } from '../../src/engine/view';
import { PAIR_WAIT } from '../../src/match/live';
import { CLOSE, type ServerMessage } from '../../src/match/protocol';
import { recordFromText, recordToText, type MatchRecord } from '../../src/match/record';
import { OnlineTable, RESULT_TIME, type Connection } from '../../src/server/table';
import { Follower } from '../support/follower';
import { checkHidesSecrets } from '../support/hidden';
import { pick } from '../support/random-play';
import { seededSource } from '../support/seeded';
import { findTwins } from '../support/twins';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

type State = Extract<ServerMessage, { type: 'state' }>;

/** A connected player who remembers what they were sent, and when. */
class TestPlayer implements Connection {
  readonly received: { at: number; text: string }[] = [];
  closed: number | null = null;
  onMessage: (message: ServerMessage) => void = () => undefined;

  send = (text: string) => {
    this.received.push({ at: Date.now(), text });
    this.onMessage(JSON.parse(text) as ServerMessage);
  };

  close = (code: number) => {
    this.closed = code;
  };

  get state(): State {
    const states = this.received
      .map(({ text }) => JSON.parse(text) as ServerMessage)
      .filter((message) => message.type === 'state');
    const last = states.at(-1);
    if (!last) throw new Error('No state was sent');
    return last;
  }
}

const actText = (action: Action) => JSON.stringify({ type: 'act', action });
const READY = '{"type":"ready"}';

function openTable(people: readonly Seat[], options: Partial<ConstructorParameters<typeof OnlineTable>[0]> = {}) {
  const table = new OnlineTable({ people, save: () => undefined, random: seededSource(3), ...options });
  const players = new Map(people.map((seat) => [seat, new TestPlayer()]));
  for (const [seat, player] of players) table.connect(seat, player);
  const player = (seat: Seat) => {
    const found = players.get(seat);
    if (!found) throw new Error(`Nobody sits in ${seat}`);
    return found;
  };
  return { table, players, player };
}

/** Plays at random, with crashes and sleep in between, until the match ends. */
function playMatch(people: readonly Seat[], seed: number, interrupt: boolean) {
  const random = seededSource(seed);
  const follower = new Follower();
  let saved: MatchRecord | undefined;
  const save = (record: MatchRecord) => {
    saved = recordFromText(recordToText(record));
    follower.follow(record);
  };
  const states = new Map<Seat, State>();
  let messages = 0;
  const listenTo = (seat: Seat, player: TestPlayer) => {
    player.onMessage = (message) => {
      messages++;
      expect(message.type).toBe('state');
      if (message.type !== 'state') return;
      states.set(seat, message);
      const { snapshot } = message;
      if (!snapshot.view.deal) return;
      // What is sent was saved before, belongs to this seat and betrays nothing.
      expect(snapshot.view).toEqual(viewFor(follower.state, seat));
      checkHidesSecrets(follower.state, seat, { ...message, snapshot: { ...snapshot, lastTrick: null } });
    };
  };

  let table = new OnlineTable({ people, save, random });
  let players = new Map<Seat, TestPlayer>();
  const seatEveryone = () => {
    players = new Map(people.map((seat) => [seat, new TestPlayer()]));
    for (const [seat, player] of players) {
      listenTo(seat, player);
      table.connect(seat, player);
    }
  };
  seatEveryone();

  const done = { crashes: 0, sleeps: 0 };
  for (let steps = 1; ; steps++) {
    if (steps > 200_000) throw new Error('The match does not end');
    const state = states.get(pick(people, random));
    if (state?.snapshot.view.matchWinner && !state.snapshot.trickWinner) break;
    if (interrupt && saved && steps % 97 === 0) {
      // The server stops without a word. Nothing is left but what was saved.
      vi.clearAllTimers();
      table = new OnlineTable({ people, save, random, record: saved });
      seatEveryone();
      done.crashes++;
    } else if (interrupt && saved && vi.getTimerCount() === 0 && steps % 5 === 0) {
      // Cloudflare puts a quiet table to sleep, with its connections open.
      table = new OnlineTable({ people, save, random, record: saved, alreadyShown: true });
      const before = messages;
      table.wakeUp(players);
      vi.advanceTimersByTime(0);
      expect(messages).toBe(before);
      expect(vi.getTimerCount()).toBe(0);
      done.sleeps++;
    }
    const actor = people.find((seat) => states.get(seat)?.snapshot.actions.length);
    const player = actor && players.get(actor);
    if (player && randomly(random)) {
      const before = messages;
      table.receive(actor, player, actText(pick(states.get(actor)?.snapshot.actions ?? [], random)));
      expect(messages).toBeGreaterThan(before);
    } else {
      vi.advanceTimersByTime(400);
    }
  }
  expect(vi.getTimerCount()).toBe(0);
  return { done, follower };
}

const randomly = (random: () => number) => random() % 4 > 0;

test.each<[readonly Seat[]]>([[['north']], [['south', 'west']], [['east', 'north', 'west']], [SEATS]])(
  'INV-5, TRUMP-3: people in %j finish a match, and are sent only what they may know',
  (people) => {
    expect(playMatch(people, 1, false).follower.actors).toEqual(new Set(SEATS));
  },
);

test('a match goes on after every crash, and wakes from sleep without anyone noticing', () => {
  const { done } = playMatch(SEATS, 2, true);
  expect(done.crashes).toBeGreaterThan(5);
  expect(done.sleeps).toBeGreaterThan(5);
});

/** Everything two players are sent from a moment on, with the time, as another player does something. */
function watch(
  record: MatchRecord,
  watchers: readonly Seat[],
  leader: Seat,
  lead: Action,
  disturb: (table: OnlineTable, players: Map<Seat, TestPlayer>) => void,
) {
  const start = Date.now();
  const { table, players, player } = openTable(SEATS, { record });
  vi.advanceTimersByTime(1000);
  disturb(table, players);
  // The leader tries too early, and then in time.
  table.receive(leader, player(leader), actText(lead));
  vi.advanceTimersByTime(PAIR_WAIT);
  table.receive(leader, player(leader), actText(lead));
  vi.advanceTimersByTime(10_000);
  const seen = watchers.map((seat) =>
    player(seat).received.map(({ at, text }) => ({ at: at - start, text })),
  );
  vi.clearAllTimers();
  return seen;
}

test('PAIR-7, PAIR-9: the others are sent the same at the same times, with or without a pair', () => {
  for (const { withPair, without, holder, leader, others } of findTwins(25)) {
    const leads = [withPair, without].map((record) => {
      const { table, player } = openTable(SEATS, { record });
      vi.advanceTimersByTime(PAIR_WAIT);
      const { actions } = player(leader).state.snapshot;
      expect(table.record.steps.length).toBeGreaterThan(0);
      vi.clearAllTimers();
      return actions;
    });
    const lead = leads[0]?.find(
      (action) => action.type === 'play' && leads[1]?.some((a) => a.type === 'play' && a.card === action.card),
    );
    if (!lead) continue;

    const plain = watch(without, others, leader, lead, () => undefined);
    expect(plain[0]?.length).toBeGreaterThan(2);
    const silent = watch(withPair, others, leader, lead, () => undefined);
    expect(silent).toEqual(plain);
    const declined = watch(withPair, others, leader, lead, (table, players) => {
      const player = players.get(holder);
      if (!player) throw new Error('No holder');
      const before = player.received.length;
      table.receive(holder, player, actText({ type: 'decline-pair' }));
      // Only the holder sees the two buttons go.
      expect(player.received.length).toBe(before + 1);
    });
    expect(declined).toEqual(plain);
  }
});

/** Plays with the first legal action each time, until the result of a deal. */
function playToResult({ table, players }: ReturnType<typeof openTable>) {
  for (let steps = 0; steps < 1000; steps++) {
    const entry = [...players].find(([, player]) => player.state.snapshot.actions.length > 0);
    const [first] = players.values();
    const state = first?.state.snapshot;
    if (state?.view.deal?.stage.name === 'finished' && !state.trickWinner) return;
    const action = entry?.[1].state.snapshot.actions[0];
    if (entry && action) table.receive(entry[0], entry[1], actText(action));
    else vi.advanceTimersByTime(100);
  }
  throw new Error('The deal does not end');
}

test('the next deal starts when everyone connected is ready, or after 15 seconds', () => {
  const open = openTable(['south', 'east', 'north']);
  const { table, player } = open;
  const stage = () => player('south').state.snapshot.view.deal?.stage.name;
  playToResult(open);
  table.receive('south', player('south'), READY);
  table.receive('south', player('south'), READY);
  expect(player('east').state.ready).toEqual(['south']);
  table.receive('east', player('east'), READY);
  expect(stage()).toBe('finished');
  // North was the only one still reading, and leaves.
  table.disconnect('north', player('north'));
  expect(stage()).toBe('auction');
  expect(player('south').state.ready).toEqual([]);

  table.connect('north', player('north'));
  playToResult(open);
  vi.advanceTimersByTime(RESULT_TIME - 200);
  expect(stage()).toBe('finished');
  vi.advanceTimersByTime(200);
  expect(stage()).toBe('auction');
});

test('the first deal waits for everyone, and an empty table stands still without a timer', () => {
  const table = new OnlineTable({ people: ['south', 'north'], save: () => undefined, random: seededSource(1) });
  const south = new TestPlayer();
  const north = new TestPlayer();
  table.connect('south', south);
  vi.advanceTimersByTime(60_000);
  expect(south.state.snapshot.view.deal).toBeNull();
  expect(vi.getTimerCount()).toBe(0);
  table.connect('north', north);
  vi.advanceTimersByTime(1);
  expect(south.state.snapshot.view.deal).not.toBeNull();

  table.disconnect('south', south);
  table.disconnect('north', north);
  expect(vi.getTimerCount()).toBe(0);
  const steps = table.record.steps.length;
  vi.advanceTimersByTime(600_000);
  expect(table.record.steps.length).toBe(steps);
  // One of them is enough to go on.
  const back = new TestPlayer();
  table.connect('north', back);
  expect(back.state.snapshot.view.deal).not.toBeNull();
});

test('who connects again gets the same as before, and the old connection is closed', () => {
  const { table, player } = openTable(SEATS);
  vi.advanceTimersByTime(5000);
  for (const seat of SEATS) {
    const again = new TestPlayer();
    const before = player(seat).state;
    table.connect(seat, again);
    expect(again.state).toEqual(before);
    expect(player(seat).closed).toBe(CLOSE.replaced);
    // The old one no longer counts, also when its end is noticed later.
    const steps = table.record.steps.length;
    table.receive(seat, player(seat), actText({ type: 'pass' }));
    table.disconnect(seat, player(seat));
    expect(table.record.steps.length).toBe(steps);
  }
});

test('a player cannot act for another seat, or out of turn', () => {
  const { table, player } = openTable(SEATS);
  vi.advanceTimersByTime(10);
  const actor = SEATS.find((seat) => player(seat).state.snapshot.actions.length > 0);
  if (!actor) throw new Error('Nobody can act');
  const steps = table.record.steps.length;
  for (const seat of SEATS.filter((other) => other !== actor)) {
    table.receive(seat, player(seat), actText({ type: 'pass' }));
    table.receive(seat, player(seat), JSON.stringify({ type: 'act', seat: actor, action: { type: 'pass' } }));
    table.receive(seat, player(seat), JSON.stringify({ type: 'act', action: { type: 'pass', seat: actor } }));
  }
  expect(table.record.steps.length).toBe(steps);
  table.receive(actor, player(actor), actText({ type: 'pass' }));
  expect(table.record.steps.length).toBe(steps + 1);
});

test('an illegal action is explained only to who tried it, and changes nothing', () => {
  const { table, player } = openTable(SEATS);
  vi.advanceTimersByTime(10);
  const actor = SEATS.find((seat) => player(seat).state.snapshot.actions.length > 0) ?? 'south';
  const counts = SEATS.map((seat) => player(seat).received.length);
  table.receive(actor, player(actor), actText({ type: 'bid', bid: 40 }));
  expect(JSON.parse(player(actor).received.at(-1)?.text ?? '')).toEqual({
    type: 'refused',
    refusal: { id: 'MSG-6', highestBid: 28 },
  });
  const added = SEATS.map((seat, index) => player(seat).received.length - (counts[index] ?? 0));
  expect(added.reduce((sum, count) => sum + count)).toBe(1);
  expect(table.record.steps).toHaveLength(1);
});

const NONSENSE = [
  '', 'null', '[]', '{', '29', '"act"', '{"type":"act"}', '{"type":"act","action":null}',
  '{"type":"act","action":{"type":"play"}}', '{"type":"act","action":{"type":"play","card":"1♠"}}',
  '{"type":"act","action":{"type":"bid"}}', '{"type":"act","action":{"type":"bid","bid":"18"}}',
  '{"type":"act","action":{"type":"bid","bid":17.5}}', '{"type":"act","action":{"type":"bid","bid":1e999}}',
  '{"type":"act","action":{"type":"choose-trump","trump":"x"}}', '{"type":"act","action":{"type":"declare-pair"}}',
  '{"type":"act","action":{"type":"decline-pair"}}', '{"type":"act","action":{"type":"__proto__"}}',
  '{"type":"deal"}', READY, ' '.repeat(100_000), `{"type":"ready","x":"${'x'.repeat(1000)}"}`,
];

test('nonsense never changes or stops a table, at any moment of a deal', () => {
  const open = openTable(SEATS);
  const { table, players, player } = open;
  vi.advanceTimersByTime(0);
  const kinds = new Set<string>();
  for (let steps = 0; steps < 400; steps++) {
    const state = player('south').state.snapshot;
    if (state.view.deal?.stage.name === 'finished') break;
    kinds.add(`${state.view.deal?.stage.name ?? ''} ${String(state.trickWinner !== null)}`);
    const before = table.record.steps.length;
    const offered = SEATS.some((seat) =>
      player(seat).state.snapshot.actions.some((action) => action.type === 'decline-pair'),
    );
    if (!offered) {
      for (const [seat, sender] of players) {
        const text = NONSENSE[(steps + SEATS.indexOf(seat)) % NONSENSE.length] ?? '';
        table.receive(seat, sender, text);
      }
      // A card that is not in the hand, and trump asked for at any time.
      const other = state.view.seat === 'south' ? player('west').state.snapshot.hand[0] : undefined;
      if (other) table.receive('south', player('south'), actText({ type: 'play', card: other }));
      expect(table.record.steps.length).toBe(before);
    }
    const entry = [...players].find(([, sender]) => sender.state.snapshot.actions.length > 0);
    const action = entry?.[1].state.snapshot.actions[0];
    if (entry && action) table.receive(entry[0], entry[1], actText(action));
    vi.advanceTimersByTime(1000);
  }
  expect(kinds).toEqual(
    new Set(['auction false', 'choosing-trump false', 'playing false', 'playing true']),
  );
  expect([...players.values()].map((sender) => sender.closed)).toEqual([null, null, null, null]);
});

test('a flood of messages closes only its own connection', () => {
  const { table, player } = openTable(SEATS);
  vi.advanceTimersByTime(10);
  for (let count = 0; count < 100; count++) table.receive('east', player('east'), 'x');
  expect(SEATS.map((seat) => player(seat).closed)).toEqual([null, CLOSE.tooMany, null, null]);
  const again = new TestPlayer();
  table.connect('east', again);
  expect(again.state.snapshot.view.seat).toBe('east');
});
