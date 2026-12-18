import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import {
  createTable,
  FIRST_RETRY,
  LAST_RETRY,
  OnlineSession,
  PHRASE_SHOWN,
  PING_EVERY,
  PONG_WITHIN,
  type Socket,
} from '../../src/match/online';
import type { Snapshot } from '../../src/match/live';
import { CLOSE, newKey, type RoomView, type ServerMessage } from '../../src/match/protocol';
import { Saves } from '../../src/match/saves';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

class FakeSocket implements Socket {
  onopen: Socket['onopen'] = null;
  onmessage: Socket['onmessage'] = null;
  onclose: Socket['onclose'] = null;
  readonly sent: string[] = [];
  closed = false;
  send = (text: unknown) => {
    this.sent.push(String(text));
  };
  close = () => {
    this.closed = true;
  };
  hear(message: ServerMessage | 'pong') {
    this.onmessage?.({ data: message === 'pong' ? message : JSON.stringify(message) });
  }
}

const ROOM: RoomView = { you: 'east', host: 'south', members: [], settings: DEFAULT_SETTINGS, started: false };

function open() {
  const sockets: FakeSocket[] = [];
  const calls: [string, string[]][] = [];
  const page = { isHidden: false };
  const session = new OnlineSession({
    server: 'https://tables.test',
    table: 'abc',
    key: 'secret',
    isHidden: () => page.isHidden,
    openSocket: (url, protocols) => {
      calls.push([url, protocols]);
      const socket = new FakeSocket();
      sockets.push(socket);
      return socket;
    },
  });
  const newest = () => {
    const socket = sockets.at(-1);
    if (!socket) throw new Error('No connection');
    return socket;
  };
  const letIn = () => {
    newest().onopen?.();
    newest().hear({ type: 'room', room: ROOM });
  };
  session.start();
  return { session, sockets, calls, page, newest, letIn, state: () => session.getState() };
}

test('the key goes into the protocol, never into the address, and the page says that it can join late', () => {
  const { calls } = open();
  expect(calls).toEqual([['wss://tables.test/tables/abc', ['game-29', 'secret', 'late']]]);
});

test('JOIN-2, JOIN-3, WATCH-2: no cards stay on the screen of someone who may not see them anymore', () => {
  const { newest, letIn, state, session } = open();
  letIn();
  const snapshot = { actions: [] } as unknown as Snapshot;
  const started = { ...ROOM, started: true };
  newest().hear({ type: 'room', room: started });
  newest().hear({ type: 'state', snapshot, ready: [] });
  expect(state().snapshot).toEqual(snapshot);
  // The seat is taken by someone else.
  newest().hear({ type: 'seat-taken', seat: 'south', name: 'Eva' });
  expect(state()).toMatchObject({ snapshot: null, seatTaken: { seat: 'south', name: 'Eva' } });
  newest().hear({ type: 'room', room: { ...started, you: null } });
  expect(state().seatTaken).toEqual({ seat: 'south', name: 'Eva' });
  // Watching one player, then another.
  const watching = (seat: 'north' | 'east' | null) => ({ ...started, you: null, watching: { name: 'Ben', status: 'watching' as const, seat } });
  newest().hear({ type: 'room', room: watching('north') });
  newest().hear({ type: 'state', snapshot, ready: [] });
  newest().hear({ type: 'room', room: watching('north') });
  expect(state().snapshot).toEqual(snapshot);
  newest().hear({ type: 'room', room: watching('east') });
  expect(state().snapshot).toBeNull();
  // A seat taken during a deal shows nothing until the next one.
  newest().hear({ type: 'state', snapshot, ready: [] });
  newest().hear({ type: 'room', room: { ...started, members: [{ seat: 'east', name: 'Ben', away: false, bot: true, waits: true }] } });
  newest().hear({ type: 'room', room: { ...started, members: [{ seat: 'east', name: 'Ben', away: false, bot: true, waits: true }] } });
  expect(state()).toMatchObject({ snapshot: null, seatTaken: null });
  newest().hear({ type: 'not-watching', problem: 'refused' });
  expect(state().watchProblem).toBe('refused');
  session.askToWatch('Ben');
  expect(state().watchProblem).toBeNull();
  expect(newest().sent.at(-1)).toBe('{"type":"ask-to-watch","name":"Ben"}');
  session.stop();
});

test('a lost connection is opened again, more and more slowly, until it works', () => {
  const { sockets, newest, letIn, state } = open();
  expect(state().connection).toBe('connecting');
  letIn();
  expect(state()).toMatchObject({ connection: 'open', trouble: null, room: ROOM });
  let wait = FIRST_RETRY;
  for (let attempt = 2; attempt < 12; attempt++) {
    newest().onclose?.({ code: 1006 });
    expect(state()).toMatchObject({ connection: 'lost', trouble: 'unreachable', room: ROOM });
    vi.advanceTimersByTime(wait - 1);
    expect(sockets).toHaveLength(attempt - 1);
    vi.advanceTimersByTime(1);
    expect(sockets).toHaveLength(attempt);
    wait = Math.min(wait * 2, LAST_RETRY);
  }
  letIn();
  newest().onclose?.({ code: 1006 });
  vi.advanceTimersByTime(FIRST_RETRY);
  expect(sockets).toHaveLength(12);
});

test('a connection that has silently died is noticed and replaced', () => {
  const { sockets, newest, letIn, state } = open();
  letIn();
  vi.advanceTimersByTime(PING_EVERY);
  expect(newest().sent).toEqual(['ping']);
  newest().hear('pong');
  vi.advanceTimersByTime(PONG_WITHIN + 1);
  expect(state().connection).toBe('open');
  vi.advanceTimersByTime(PING_EVERY);
  const dead = newest();
  expect(state().connection).toBe('lost');
  expect(dead.closed).toBe(true);
  vi.advanceTimersByTime(FIRST_RETRY);
  expect(sockets).toHaveLength(2);
  letIn();
  // What the dead one still says no longer matters.
  dead.onclose?.({ code: 1006 });
  expect(state().connection).toBe('open');
});

test('TIME-3: the server hears from us in time, however much it tells us', () => {
  const { newest, letIn, state } = open();
  letIn();
  for (let time = 0; time < 10 * PING_EVERY; time += 1000) {
    vi.advanceTimersByTime(1000);
    newest().hear({ type: 'clock', seat: null, left: 0 });
    expect(newest().sent.length).toBeGreaterThanOrEqual(Math.floor((time + 1000) / (PING_EVERY + 1000)));
  }
  expect(state().connection).toBe('open');
});

test('TIME-3: a page that nobody sees does not connect again until it is looked at', () => {
  const { session, sockets, newest, letIn, page } = open();
  letIn();
  page.isHidden = true;
  newest().onclose?.({ code: CLOSE.silent });
  vi.advanceTimersByTime(600_000);
  expect(sockets).toHaveLength(1);
  page.isHidden = false;
  session.check();
  expect(sockets).toHaveLength(2);
});

test('TIME-1, TIME-2: the clock and the end of the time are known until the next turn', () => {
  const { session, newest, letIn, state } = open();
  letIn();
  newest().hear({ type: 'clock', seat: 'east', left: 12_000 });
  expect(state().clock).toEqual({ seat: 'east', endsAt: Date.now() + 12_000 });
  newest().hear({ type: 'time-up' });
  newest().hear({ type: 'clock', seat: null, left: 0 });
  expect(state()).toMatchObject({ clock: null, isTimeUp: true });
  session.act({ type: 'pass' });
  expect(state().isTimeUp).toBe(false);
  newest().hear({ type: 'time-up' });
  session.resume();
  expect(state().isTimeUp).toBe(false);
  expect(newest().sent.at(-1)).toBe('{"type":"resume"}');
  newest().hear({ type: 'clock', seat: 'west', left: 5000 });
  newest().onclose?.({ code: 1006 });
  expect(state().clock).toBeNull();
});

test('coming back to the page checks the connection at once', () => {
  const { session, sockets, newest, letIn } = open();
  letIn();
  session.check();
  expect(newest().sent).toEqual(['ping']);
  newest().onclose?.({ code: 1006 });
  session.check();
  expect(sockets).toHaveLength(2);
  vi.advanceTimersByTime(FIRST_RETRY);
  expect(sockets).toHaveLength(2);
});

test.each([
  ['replaced', CLOSE.replaced],
  ['gone', CLOSE.gone],
  ['started', CLOSE.started],
  ['limit', CLOSE.limit],
] as const)('after "%s" there is no other attempt', (trouble, code) => {
  const { session, sockets, newest, state } = open();
  newest().onclose?.({ code });
  expect(state()).toMatchObject({ connection: 'over', trouble });
  session.check();
  session.start();
  vi.advanceTimersByTime(600_000);
  expect(sockets).toHaveLength(1);
});

test('when the server is busy, the next attempt waits', () => {
  const { sockets, newest, state } = open();
  newest().onclose?.({ code: CLOSE.busy });
  expect(state()).toMatchObject({ connection: 'lost', trouble: 'busy' });
  vi.advanceTimersByTime(LAST_RETRY - 1);
  expect(sockets).toHaveLength(1);
  vi.advanceTimersByTime(1);
  expect(sockets).toHaveLength(2);
});

test('stopping ends everything', () => {
  const { session, sockets, newest, letIn } = open();
  letIn();
  session.stop();
  expect(newest().closed).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
  session.start();
  expect(sockets).toHaveLength(2);
});

test('messages are sent only while connected, and problems are kept until the next try', () => {
  const { session, newest, letIn, state } = open();
  session.sit('Asha', 'south');
  expect(newest().sent).toEqual([]);
  letIn();
  session.sit('Asha', 'south');
  expect(newest().sent).toEqual(['{"type":"sit","name":"Asha","seat":"south"}']);
  newest().hear({ type: 'not-seated', problem: 'seat-taken' });
  expect(state().problem).toBe('seat-taken');
  session.sit('Asha', 'north');
  expect(state().problem).toBeNull();
  newest().hear({ type: 'refused', refusal: { id: 'MSG-4' } });
  expect(state().refusal).toEqual({ id: 'MSG-4' });
  session.act({ type: 'pass' });
  expect(state().refusal).toBeNull();
});

test('a ready-made message is shown for a few seconds', () => {
  const { newest, letIn, state } = open();
  letIn();
  newest().hear({ type: 'said', seat: 'east', phrase: 'sorry' });
  vi.advanceTimersByTime(PHRASE_SHOWN - 1);
  newest().hear({ type: 'said', seat: 'east', phrase: 'thank-you' });
  newest().hear({ type: 'said', seat: 'west', phrase: 'good-luck' });
  expect(state().said.map(({ seat, phrase }) => [seat, phrase])).toEqual([['east', 'thank-you'], ['west', 'good-luck']]);
  vi.advanceTimersByTime(PHRASE_SHOWN - 1);
  expect(state().said).toHaveLength(2);
  vi.advanceTimersByTime(1);
  expect(state().said).toEqual([]);
});

test('joining and leaving the conversation is noted once, for others only, and muting is not', () => {
  const { newest, letIn, state, session } = open();
  const talkers = (...some: [string, 'south' | 'east' | 'west', boolean?][]) => {
    newest().hear({ type: 'room', room: { ...ROOM, talkers: some.map(([id, seat, muted = false]) => ({ id, seat, muted })) } });
    return state().said.map(({ seat, phrase }) => [seat, phrase]);
  };
  newest().onopen?.();
  // Whoever was talking when we came is no news.
  expect(talkers(['a', 'south'])).toEqual([]);
  expect(talkers(['a', 'south', true])).toEqual([]);
  expect(talkers(['a', 'south'], ['b', 'east'])).toEqual([]);
  expect(talkers(['a', 'south'], ['b', 'east'], ['c', 'west'])).toEqual([['west', 'joined-talk']]);
  expect(talkers(['b', 'east'], ['c', 'west'])).toEqual([['west', 'joined-talk'], ['south', 'left-talk']]);
  vi.advanceTimersByTime(PHRASE_SHOWN);
  expect(talkers(['c', 'west', true])).toEqual([]);
  // After the connection was lost, what changed meanwhile is no news either.
  newest().onclose?.({ code: 1006 });
  vi.advanceTimersByTime(FIRST_RETRY);
  letIn();
  expect(state().said).toEqual([]);
  session.stop();
});

test('once the host has ended the match, nothing of it is left, and who did it is known until the next', () => {
  const { newest, letIn, state, session } = open();
  letIn();
  const snapshot = { actions: [] } as unknown as Snapshot;
  newest().hear({ type: 'room', room: { ...ROOM, started: true } });
  newest().hear({ type: 'state', snapshot, ready: ['south'] });
  newest().hear({ type: 'clock', seat: 'east', left: 1000 });
  newest().hear({ type: 'time-up' });
  newest().hear({ type: 'room', room: ROOM });
  newest().hear({ type: 'match-ended', seat: 'south' });
  expect(state()).toMatchObject({ snapshot: null, ready: [], clock: null, isTimeUp: false, endedBy: 'south' });
  newest().hear({ type: 'room', room: { ...ROOM, started: true } });
  expect(state()).toMatchObject({ snapshot: null, endedBy: null });
  session.stop();
});

test('creating a table tells what went wrong', async () => {
  const request = { settings: DEFAULT_SETTINGS, name: 'Asha', key: newKey() };
  const table = newKey();
  const answers: [() => Promise<Response>, object][] = [
    [() => Promise.resolve(Response.json({ table }, { status: 201 })), { table }],
    [() => Promise.resolve(Response.json({}, { status: 201 })), { trouble: 'unreachable' }],
    [() => Promise.resolve(new Response('', { status: 429 })), { trouble: 'busy' }],
    [() => Promise.resolve(new Response('', { status: 503 })), { trouble: 'limit' }],
    [() => Promise.resolve(new Response('', { status: 400 })), { trouble: 'unreachable' }],
    [() => Promise.reject(new TypeError('Failed to fetch')), { trouble: 'unreachable' }],
  ];
  for (const [answer, expected] of answers) {
    vi.stubGlobal('fetch', answer);
    expect(await createTable('https://tables.test', request)).toEqual(expected);
  }
});

test('a device remembers its key for each table, also without storage until the page closes', () => {
  const texts = new Map<string, string>();
  const store = {
    getItem: (key: string) => texts.get(key) ?? null,
    setItem: (key: string, text: string) => void texts.set(key, text),
    removeItem: (key: string) => void texts.delete(key),
  };
  const refuse = () => {
    throw new Error('Storage is blocked');
  };
  const [one, other] = [newKey(), newKey()];
  for (const openStore of [() => store, refuse]) {
    const saves = new Saves(openStore);
    const key = saves.keyFor(one);
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(saves.keyFor(other)).not.toBe(key);
    expect(saves.keyFor(one)).toBe(key);
    if (openStore !== refuse) expect(new Saves(openStore).keyFor(one)).toBe(key);
  }
  const saves = new Saves(() => store);
  for (let count = 0; count < 30; count++) saves.keyFor(newKey());
  expect(JSON.parse(texts.get('29.friends.keys') ?? '')).toHaveLength(20);
  texts.set('29.friends.keys', '[{"table":"x"}]');
  expect(new Saves(() => store).keyFor(one)).toMatch(/^[0-9a-f]{64}$/);
});

test('SET-5: online the match length is 3, unless the host chose another before', () => {
  const texts = new Map<string, string>();
  const saves = new Saves(() => ({
    getItem: (key) => texts.get(key) ?? null,
    setItem: (key, text) => void texts.set(key, text),
    removeItem: (key) => void texts.delete(key),
  }));
  expect(saves.loadHost()).toEqual({ name: '', settings: { ...DEFAULT_SETTINGS, matchLength: 3 } });
  saves.saveHost('Asha', { ...DEFAULT_SETTINGS, matchLength: 6, minimumBid: 17 });
  expect(saves.loadHost()).toEqual({ name: 'Asha', settings: { ...DEFAULT_SETTINGS, matchLength: 6, minimumBid: 17 } });
  // Playing the computer is always to 6.
  expect(saves.loadSettings().matchLength).toBe(6);
  expect(saves.loadHidesMessages()).toBe(false);
  saves.saveHidesMessages(true);
  expect(saves.loadHidesMessages()).toBe(true);
});
