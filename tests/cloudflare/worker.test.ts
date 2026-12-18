import {
  abortAllDurableObjects,
  evictDurableObject,
  runDurableObjectAlarm,
  runInDurableObject,
} from 'cloudflare:test';
import { env, exports } from 'cloudflare:workers';
import { expect, test } from 'vitest';
import { SEATS, type Seat } from '../../src/engine/seats';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import { CLOSE, newKey, type ClientMessage, type RoomView, type ServerMessage } from '../../src/match/protocol';
import worker from '../../src/server/worker';

const SETTINGS = {
  minimumBid: 16,
  direction: 'counter-clockwise',
  lastTrickPoint: false,
  matchLength: 3,
};
const ORIGIN = 'https://game.test';
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

type State = Extract<ServerMessage, { type: 'state' }>;

interface Created {
  table: string;
  keys: ReadonlyMap<Seat, string>;
}

/** Every caller has another address, unless a test is about that. */
let callers = 0;
const nextAddress = () => `address ${String(++callers)}`;

const post = (body: string, origin = ORIGIN, address = nextAddress()) =>
  exports.default.fetch('https://tables.test/tables', {
    method: 'POST',
    headers: { Origin: origin, 'CF-Connecting-IP': address },
    body,
  });

/** Creates a table, without seating anyone but its creator in the South. */
async function createTable(key = newKey()): Promise<string> {
  const response = await post(JSON.stringify({ settings: SETTINGS, name: 'Player south', key }));
  expect(response.status).toBe(201);
  const created: { table: string } = await response.json();
  expect(Object.keys(created)).toEqual(['table']);
  return created.table;
}

const connect = (table: string, protocols: string, origin = ORIGIN, address = nextAddress()) =>
  exports.default.fetch(`https://tables.test/tables/${table}`, {
    headers: {
      Upgrade: 'websocket',
      'Sec-WebSocket-Protocol': protocols,
      Origin: origin,
      'CF-Connecting-IP': address,
    },
  });

/** Why a connection was accepted only to be closed, or null if it stays open. */
async function closeCode(response: Response): Promise<number | null> {
  expect(response.status).toBe(101);
  const socket = response.webSocket;
  if (!socket) throw new Error('No connection');
  return new Promise((resolve) => {
    socket.addEventListener('close', ({ code }) => {
      resolve(code);
    });
    socket.addEventListener('message', () => {
      resolve(null);
      socket.close();
    });
    socket.accept();
  });
}

/** A player with an open connection. */
class Client {
  readonly states: State[] = [];
  readonly all: string[] = [];
  room: RoomView | null = null;
  closed: number | null = null;
  readonly socket: WebSocket;

  constructor(socket: WebSocket) {
    this.socket = socket;
    socket.accept();
    socket.addEventListener('message', ({ data }) => {
      this.all.push(data as string);
      if (data === 'pong') return;
      const message = JSON.parse(data as string) as ServerMessage;
      if (message.type === 'room') this.room = message.room;
      if (message.type === 'state') this.states.push(message);
    });
    socket.addEventListener('close', ({ code }) => {
      this.closed = code;
      socket.close();
    });
  }

  static async open({ table, keys }: Created, seat: Seat): Promise<Client> {
    const response = await connect(table, `game-29, ${keys.get(seat) ?? ''}`);
    expect(response.status).toBe(101);
    expect(response.headers.get('Sec-WebSocket-Protocol')).toBe('game-29');
    if (!response.webSocket) throw new Error('No connection');
    return new Client(response.webSocket);
  }

  get snapshot() {
    const last = this.states.at(-1);
    if (!last) throw new Error('Nothing was sent');
    return last.snapshot;
  }

  act(action = this.snapshot.actions[0]) {
    this.socket.send(JSON.stringify({ type: 'act', action }));
  }

  say(message: ClientMessage) {
    this.socket.send(JSON.stringify(message));
  }
}

const until = (check: () => void) => expect.poll(() => {
  check();
  return true;
}, { timeout: 10_000, interval: 5 }).toBe(true);

const openAll = async (created: Created, people: readonly Seat[]) => {
  const clients = new Map<Seat, Client>();
  for (const seat of people) clients.set(seat, await Client.open(created, seat));
  return clients;
};

/** Creates a table, seats these people and starts the match. The first one is the host. */
async function create(people: readonly Seat[]): Promise<Created> {
  const keys = new Map(people.map((seat) => [seat, newKey()]));
  const [host = 'south'] = people;
  const table = await createTable(keys.get(host));
  const clients = await openAll({ table, keys }, people);
  for (const [seat, client] of clients) client.say({ type: 'sit', name: `Player ${seat[0] ?? ''}`, seat });
  await until(() => {
    expect(clients.get(host)?.room?.members.length).toBe(people.length);
  });
  clients.get(host)?.say({ type: 'start' });
  await until(() => {
    for (const client of clients.values()) expect(client.room?.started).toBe(true);
  });
  for (const { socket } of clients.values()) socket.close();
  return { table, keys };
}

const actorOf = (clients: Map<Seat, Client>) =>
  [...clients.values()].find((client) => client.states.length > 0 && client.snapshot.actions.length > 0);

const stubOf = (table: string) => env.TABLES.get(env.TABLES.idFromString(table));

const countSteps = (table: string) =>
  runInDurableObject(stubOf(table), (_, { storage }) =>
    storage.sql.exec<{ count: number }>('SELECT count(*) AS count FROM steps').one().count,
  );

test('creating a table needs our own website and a proper request', async () => {
  const request = { settings: SETTINGS, name: 'Asha', key: newKey() };
  const good = JSON.stringify(request);
  for (const origin of ['', 'https://other.test', 'https://game.test.other.test', 'http://game.test', 'null']) {
    const response = await post(good, origin);
    expect([origin, response.status, response.headers.get('Access-Control-Allow-Origin')]).toEqual([origin, 403, null]);
  }
  for (const body of [
    '', 'null', '{}', '[]',
    JSON.stringify({ ...request, name: ' ' }),
    JSON.stringify({ ...request, name: 'Thirteen char' }),
    JSON.stringify({ ...request, name: 7 }),
    JSON.stringify({ ...request, key: 'short' }),
    JSON.stringify({ ...request, key: undefined }),
    JSON.stringify({ ...request, settings: { ...SETTINGS, minimumBid: 1 } }),
    JSON.stringify({ ...request, settings: { ...SETTINGS, matchLength: 4 } }),
    JSON.stringify({ ...request, x: 'x'.repeat(2000) }),
  ]) {
    expect((await post(body)).status, body.slice(0, 80)).toBe(400);
  }
  const response = await post(good);
  expect(response.status).toBe(201);
  // Without this the browser would not show our page the answer.
  expect(response.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
  expect((await exports.default.fetch('https://tables.test/')).status).toBe(404);
});

test('one address can create only a few tables and connect only so often in a minute', async () => {
  const body = () => JSON.stringify({ settings: SETTINGS, name: 'Asha', key: newKey() });
  const statuses = [];
  for (let count = 0; count < 8; count++) statuses.push((await post(body(), ORIGIN, 'greedy')).status);
  expect(statuses).toEqual([201, 201, 201, 201, 201, 429, 429, 429]);
  expect((await post(body(), ORIGIN, 'someone else')).status).toBe(201);

  const table = await createTable();
  const codes = [];
  for (let count = 0; count < 62; count++) {
    codes.push(await closeCode(await connect(table, `game-29, ${newKey()}`, ORIGIN, 'restless')));
  }
  expect(codes.slice(0, 60)).toEqual(Array.from({ length: 60 }, () => null));
  expect(codes.slice(60)).toEqual([CLOSE.busy, CLOSE.busy]);
});

test('when the free plan is used up for the day, people are told so', async () => {
  const used = () => Promise.reject(new Error('Exceeded allowed duration in Durable Objects free tier.'));
  const TABLES = { newUniqueId: () => '', idFromString: () => '', get: () => ({ create: used, fetch: used }) };
  const usedUp = { ...env, TABLES } as unknown as typeof env;
  const headers = { Origin: ORIGIN, 'CF-Connecting-IP': nextAddress() };
  const body = JSON.stringify({ settings: SETTINGS, name: 'Asha', key: newKey() });
  const creation = new Request('https://tables.test/tables', { method: 'POST', headers, body });
  const response = await worker.fetch(creation as never, usedUp);
  expect([response.status, response.headers.get('Access-Control-Allow-Origin')]).toEqual([503, ORIGIN]);
  const connection = new Request(`https://tables.test/tables/${'0'.repeat(64)}`, {
    headers: { ...headers, Upgrade: 'websocket' },
  });
  expect(await closeCode(await worker.fetch(connection as never, usedUp))).toBe(CLOSE.limit);
});

test('keys are stored only as hashes, and never sent', async () => {
  const created = await create(SEATS);
  const clients = await openAll(created, SEATS);
  await until(() => {
  });
  const stored = await runInDurableObject(stubOf(created.table), (_, { storage }) =>
    JSON.stringify(['info', 'steps'].map((name) => storage.sql.exec(`SELECT * FROM ${name}`).toArray())),
  );
  const sent = JSON.stringify([...clients.values()].map(({ all }) => all));
  expect(stored).toContain('keyHash');
  for (const key of created.keys.values()) {
    expect(stored).not.toContain(key);
    expect(sent).not.toContain(key);
  }
  expect(sent).not.toMatch(/hash/i);
});

test('who may connect, and what the others are told', async () => {
  const waiting = await createTable();
  const started = await create(['south', 'north']);
  const key = started.keys.get('south') ?? '';
  // Anyone with the link sees the waiting room, but only players see a match.
  expect(await closeCode(await connect(waiting, `game-29, ${newKey()}`))).toBeNull();
  expect(await closeCode(await connect(started.table, `game-29, ${newKey()}`))).toBe(CLOSE.started);
  expect(await closeCode(await connect(env.TABLES.newUniqueId().toString(), `game-29, ${key}`))).toBe(CLOSE.gone);
  expect(await closeCode(await connect('0'.repeat(64), `game-29, ${key}`))).toBe(CLOSE.gone);
  // A newer page may come during a match, to take a seat or watch (JOIN-1, WATCH-1).
  expect(await closeCode(await connect(started.table, `game-29, ${newKey()}, late`))).toBeNull();
  for (const protocols of ['game-29', 'game-29, ', 'game-29, wrong', `other, ${key}`, `game-29, ${key}, more`, `game-29, ${key}, late, late`]) {
    expect((await connect(started.table, protocols)).status, protocols).toBe(400);
  }
  expect((await connect('x', `game-29, ${key}`)).status).toBe(404);
  expect((await connect(started.table, `game-29, ${key}`, 'https://other.test')).status).toBe(403);
  expect((await connect(started.table, `game-29, ${key}`, '')).status).toBe(403);
  const plain = await exports.default.fetch(`https://tables.test/tables/${started.table}`, { headers: { Origin: ORIGIN } });
  expect(plain.status).toBe(426);
  const client = await Client.open(started, 'south');
  await until(() => {
    expect(client.snapshot.view.seat).toBe('south');
  });
});

test('the server answers a ping without changing anything', async () => {
  const created = await create(['south']);
  const client = await Client.open(created, 'south');
  client.socket.send('ping');
  await until(() => {
    expect(client.all).toContain('pong');
  });
  expect(client.closed).toBeNull();
});

test('the waiting room survives sleep and a stop', async () => {
  const keys = new Map<Seat, string>([['south', newKey()], ['east', newKey()]]);
  const table = await createTable(keys.get('south'));
  const south = await Client.open({ table, keys }, 'south');
  const east = await Client.open({ table, keys }, 'east');
  await evictDurableObject(stubOf(table), { webSockets: 'hibernate' });
  east.say({ type: 'sit', name: 'Ben', seat: 'east' });
  await until(() => {
    expect(south.room?.members.map(({ name }) => name)).toEqual(['Player south', 'Ben']);
  });
  // Somebody leaving is noticed, also when that is what wakes the table.
  await evictDurableObject(stubOf(table), { webSockets: 'hibernate' });
  east.socket.close();
  await until(() => {
    expect(south.room?.members[1]).toEqual({ seat: 'east', name: 'Ben', away: true, bot: false });
  });
  await evictDurableObject(stubOf(table), { webSockets: 'close' });
  const again = await Client.open({ table, keys }, 'east');
  await until(() => {
    expect(again.room).toMatchObject({ you: 'east', host: 'east', started: false });
  });
});

test('another match with the same people keeps working after a stop', async () => {
  const created = await create(['south']);
  let client = await Client.open(created, 'south');
  const playToEnd = async () => {
    for (let moves = 0; moves < 5000; moves++) {
      await until(() => {
        const { snapshot } = client;
        const waits = snapshot.view.deal?.stage.name === 'finished' && !snapshot.trickWinner;
        expect(snapshot.actions.length > 0 || waits).toBe(true);
      });
      const { snapshot, states } = client;
      if (snapshot.view.matchWinner) return;
      const { length } = states;
      if (snapshot.actions.length > 0) client.act();
      else client.say({ type: 'ready' });
      await until(() => {
        expect(client.states.length).toBeGreaterThan(length);
      });
    }
  };
  await playToEnd();
  const steps = await countSteps(created.table);
  client.say({ type: 'start' });
  await until(() => {
    expect(client.snapshot.view.matchWinner).toBeNull();
    expect(client.snapshot.actions.length).toBeGreaterThan(0);
  });
  client.act();
  await until(() => {
    expect(client.snapshot.actions.length).toBeGreaterThan(0);
  });
  const before = client.snapshot;
  await evictDurableObject(stubOf(created.table), { webSockets: 'close' });
  client = await Client.open(created, 'south');
  await until(() => {
    expect(client.snapshot).toEqual(before);
  });
  expect(await countSteps(created.table)).toBeGreaterThan(steps);
});

test.each<[string, readonly Seat[]]>([
  // With several players a clock is running, which keeps the table awake (TIME-1).
  ['stopped', SEATS],
  ['asleep', ['south']],
])('a table goes on after it was %s, at every stage of a deal', async (how, people) => {
  const created = await create(people);
  let clients = await openAll(created, people);
  const stages = new Set<string>();
  let interruptions = 0;
  for (let moves = 0; moves < 80; moves++) {
    await until(() => {
      const done = [...clients.values()].some(
        ({ snapshot }) => snapshot.view.deal?.stage.name === 'finished' && !snapshot.trickWinner,
      );
      expect(done || actorOf(clients)).toBeTruthy();
    });
    const actor = actorOf(clients);
    if (!actor) break;
    stages.add(actor.snapshot.view.deal?.stage.name ?? '');
    if (actor.snapshot.trickWinner) {
      // A pair can be declared for 50 ms at this speed, too short to compare before and after.
      const { length } = actor.states;
      actor.act();
      await until(() => {
        expect(actor.states.length).toBeGreaterThan(length);
      });
      continue;
    }
    const before = [...clients.values()].map(({ snapshot }) => snapshot);
    const isInterrupted = moves % 2 === 1;
    if (isInterrupted) interruptions++;
    if (isInterrupted && how === 'stopped') {
      // Every connection is lost.
      await abortAllDurableObjects();
      clients = await openAll(created, people);
      await until(() => {
        // A finished trick may be shown again first.
        expect([...clients.values()].map(({ snapshot }) => snapshot)).toEqual(before);
      });
    }
    const next = actorOf(clients);
    if (!next) throw new Error('Nobody can act');
    const { length } = next.states;
    const steps = await countSteps(created.table);
    // Out of memory, with the connections still open.
    if (isInterrupted && how === 'asleep') await evictDurableObject(stubOf(created.table), { webSockets: 'hibernate' });
    next.act();
    await until(() => {
      expect(next.states.length).toBeGreaterThan(length);
    });
    // The move itself arrived, also when it was what woke the table.
    // A bot may have played since then.
    const stored = await runInDurableObject(stubOf(created.table), (_, { storage }) =>
      storage.sql.exec<{ step: string }>('SELECT step FROM steps WHERE number = ?', steps + 1).one().step,
    );
    expect(JSON.parse(stored)).toMatchObject({ seat: next.snapshot.view.seat });
  }
  if (how === 'stopped') expect(stages).toEqual(new Set(['auction', 'choosing-trump', 'playing']));
  expect(interruptions).toBeGreaterThan(how === 'stopped' ? 10 : 3);
  expect([...clients.values()].map(({ closed }) => closed)).toEqual(people.map(() => null));
});

test('a table is deleted 24 hours after its last move, and not before', async () => {
  const created = await create(['south']);
  const stub = stubOf(created.table);
  const client = await Client.open(created, 'south');
  await until(() => {
    expect(client.snapshot.actions.length).toBeGreaterThan(0);
  });
  const countRows = () =>
    runInDurableObject(stub, (_, { storage }) =>
      storage.sql.exec("SELECT count(*) AS count FROM sqlite_master WHERE name IN ('info', 'steps')").one().count,
    );

  // The first alarm comes an hour after it was created, but the match has started.
  expect(await runDurableObjectAlarm(stub)).toBe(true);
  expect(await countRows()).toBe(2);
  expect(client.closed).toBeNull();
  const alarm = await runInDurableObject(stub, (_, { storage }) => storage.getAlarm());
  expect(Math.abs((alarm ?? 0) - Date.now() - DAY)).toBeLessThan(60_000);

  await runInDurableObject(stub, (_, { storage }) => {
    storage.sql.exec('UPDATE steps SET at = ?', Date.now() - DAY);
    const { json } = storage.sql.exec<{ json: string }>('SELECT json FROM info').one();
    storage.sql.exec('UPDATE info SET json = ?', json.replace(/"startedAt":\d+/, '"startedAt":0'));
  });
  // What it remembers itself is gone after sleeping.
  await evictDurableObject(stub, { webSockets: 'hibernate' });
  expect(await runDurableObjectAlarm(stub)).toBe(true);
  expect(await countRows()).toBe(0);
  await until(() => {
    expect(client.closed).toBe(CLOSE.gone);
  });
  expect(await closeCode(await connect(created.table, `game-29, ${created.keys.get('south') ?? ''}`))).toBe(CLOSE.gone);
  // Nothing comes back when the table is started again either.
  await abortAllDurableObjects();
  expect(await closeCode(await connect(created.table, `game-29, ${created.keys.get('south') ?? ''}`))).toBe(CLOSE.gone);
});

test('a table that nobody starts is deleted after an hour', async () => {
  const table = await createTable();
  const stub = stubOf(table);
  const alarm = await runInDurableObject(stub, (_, { storage }) => storage.getAlarm());
  expect(Math.abs((alarm ?? 0) - Date.now() - HOUR)).toBeLessThan(60_000);
  await runInDurableObject(stub, (_, { storage }) => {
    const { json } = storage.sql.exec<{ json: string }>('SELECT json FROM info').one();
    storage.sql.exec('UPDATE info SET json = ?', json.replace(/"createdAt":\d+/, '"createdAt":0'));
  });
  await evictDurableObject(stub);
  expect(await runDurableObjectAlarm(stub)).toBe(true);
  expect(await closeCode(await connect(table, `game-29, ${newKey()}`))).toBe(CLOSE.gone);
});

test('a table whose match was ended is kept for another hour, and knows nothing of the match', async () => {
  const created = await create(['south', 'north']);
  // A new one each time, because stopping the server breaks it.
  const stub = () => stubOf(created.table);
  // As if it had been created long ago.
  await runInDurableObject(stub(), async (_, { storage }) => {
    const { json } = storage.sql.exec<{ json: string }>('SELECT json FROM info').one();
    storage.sql.exec('UPDATE info SET json = ?', json.replace(/"createdAt":\d+/, '"createdAt":0'));
    await storage.setAlarm(Date.now() + DAY);
  });
  await abortAllDurableObjects();
  const again = await openAll(created, ['south', 'north']);
  const host = again.get('south');
  host?.say({ type: 'end-match' });
  await until(() => {
    expect(again.get('north')?.room?.started).toBe(false);
  });
  const alarm = await runInDurableObject(stub(), (_, { storage }) => storage.getAlarm());
  expect(Math.abs((alarm ?? 0) - Date.now() - HOUR)).toBeLessThan(60_000);
  expect(await runDurableObjectAlarm(stub())).toBe(true);
  // It was not deleted, and after a stop it is still in the waiting room.
  await abortAllDurableObjects();
  const later = await Client.open(created, 'south');
  await until(() => {
    expect(later.room).toMatchObject({ started: false, host: 'south' });
  });
  expect(later.states).toEqual([]);
  later.say({ type: 'start' });
  await until(() => {
    expect(later.snapshot.view.gamePoints).toEqual({ 'south-north': 0, 'east-west': 0 });
  });
});

test('WATCH-1, WATCH-2: a spectator keeps watching while the table sleeps', async () => {
  const created = await create(['south']);
  const host = await Client.open(created, 'south');
  const response = await connect(created.table, `game-29, ${newKey()}, late`);
  if (!response.webSocket) throw new Error('No connection');
  const spectator = new Client(response.webSocket);
  spectator.say({ type: 'ask-to-watch', name: 'Eva' });
  await until(() => {
    expect(host.room?.asking?.[0]?.name).toBe('Eva');
  });
  host.say({ type: 'answer-watch', id: host.room?.asking?.[0]?.id ?? '', yes: true });
  await until(() => {
    expect(spectator.room?.watching?.status).toBe('watching');
  });
  spectator.say({ type: 'watch', seat: 'south' });
  await until(() => {
    expect(spectator.states.length).toBeGreaterThan(0);
  });
  await evictDurableObject(stubOf(created.table), { webSockets: 'hibernate' });
  const before = spectator.states.length;
  host.act();
  await until(() => {
    expect(spectator.states.length).toBeGreaterThan(before);
    expect(host.room?.spectators).toEqual([{ id: expect.any(String) as string, name: 'Eva', seat: 'south' }]);
  });
  expect(spectator.snapshot.view.seat).toBe('south');
  expect(spectator.snapshot.actions).toEqual([]);
});

test('JOIN-2: a newcomer who waits for the next deal is stored as such', async () => {
  const created = await create(['south']);
  const host = await Client.open(created, 'south');
  await until(() => {
    expect(host.snapshot.view.deal?.stage.name).toBe('auction');
  });
  const response = await connect(created.table, `game-29, ${newKey()}, late`);
  if (!response.webSocket) throw new Error('No connection');
  const eva = new Client(response.webSocket);
  eva.say({ type: 'sit', name: 'Eva', seat: 'east' });
  await until(() => {
    expect(eva.room?.members.find(({ seat }) => seat === 'east')).toMatchObject({ name: 'Eva', waits: true });
  });
  await abortAllDurableObjects();
  const back = await Client.open(created, 'south');
  await until(() => {
    expect(back.room?.members.find(({ seat }) => seat === 'east')).toMatchObject({ name: 'Eva', bot: true, waits: true });
  });
  expect(eva.states).toEqual([]);
});

test('a removed player and changed house rules are remembered after a stop', async () => {
  const created = await create(['south', 'north']);
  const host = await Client.open(created, 'south');
  const other = await Client.open(created, 'north');
  host.say({ type: 'remove', seat: 'north' });
  await until(() => {
    expect(other.closed).toBe(CLOSE.removed);
  });
  host.say({ type: 'end-match' });
  const settings = { ...DEFAULT_SETTINGS, minimumBid: 17, doubling: true } as const;
  host.say({ type: 'change-settings', settings });
  await until(() => {
    expect(host.room?.settings).toEqual(settings);
  });
  await abortAllDurableObjects();
  const key = created.keys.get('north') ?? '';
  expect(await closeCode(await connect(created.table, `game-29, ${key}`))).toBe(CLOSE.removed);
  const back = await Client.open(created, 'south');
  await until(() => {
    expect(back.room).toMatchObject({ settings, members: [{ seat: 'south' }] });
  });
  back.say({ type: 'start' });
  await until(() => {
    expect(back.snapshot.view.settings).toEqual(settings);
  });
  // Only the hash of the key is kept.
  const stored = await runInDurableObject(stubOf(created.table), (_, { storage }) =>
    storage.sql.exec<{ json: string }>('SELECT json FROM info').one().json);
  expect(stored).not.toContain(key);
});

test('a table stored by an older version is closed instead of played wrongly', async () => {
  const created = await create(['south']);
  const stub = stubOf(created.table);
  const client = await Client.open(created, 'south');
  await until(() => {
    expect(client.snapshot.actions.length).toBeGreaterThan(0);
  });
  await runInDurableObject(stub, (_, { storage }) => {
    const { json } = storage.sql.exec<{ json: string }>('SELECT json FROM info').one();
    storage.sql.exec('UPDATE info SET json = ?', JSON.stringify({ ...JSON.parse(json) as object, version: '1' }));
  });
  await evictDurableObject(stub, { webSockets: 'hibernate' });
  client.act();
  await until(() => {
    expect(client.closed).toBe(CLOSE.gone);
  });
  expect(await closeCode(await connect(created.table, `game-29, ${created.keys.get('south') ?? ''}`))).toBe(CLOSE.gone);
  // Its time still comes, although it cannot be read.
  expect(await runDurableObjectAlarm(stub)).toBe(true);
  const left = await runInDurableObject(stub, (_, { storage }) =>
    storage.sql.exec("SELECT count(*) AS count FROM sqlite_master WHERE name IN ('info', 'steps')").one().count,
  );
  expect(left).toBe(0);
});

test('each move writes one row', async () => {
  const created = await create(['south']);
  const client = await Client.open(created, 'south');
  for (let moves = 0; moves < 12; moves++) {
    await until(() => {
      expect(client.snapshot.actions.length).toBeGreaterThan(0);
    });
    const { length } = client.states;
    client.act();
    await until(() => {
      expect(client.states.length).toBeGreaterThan(length);
    });
  }
  const { rows, last } = await runInDurableObject(stubOf(created.table), (_, { storage }) => ({
    rows: storage.sql.exec('SELECT count(*) AS count FROM steps').one().count,
    last: storage.sql.exec('SELECT max(number) AS number FROM steps').one().number,
  }));
  expect(rows).toBe(last);
});

test('TIME-3, TIME-5: a table sleeps when nobody is playing, and wakes up knowing who only watches', async () => {
  const created = await create(['south', 'east']);
  const clients = await openAll(created, ['south', 'east']);
  const [south, east] = [clients.get('south'), clients.get('east')];
  if (!south || !east) throw new Error('Nobody came');
  // South lets a bot play, but stays to watch.
  south.say({ type: 'leave' });
  await until(() => {
    expect(east.room?.members[0]).toMatchObject({ away: false, bot: true });
  });
  east.socket.close();
  await until(() => {
    expect(south.room?.members[1]).toMatchObject({ away: true });
  });
  await evictDurableObject(stubOf(created.table), { webSockets: 'hibernate' });
  const steps = await countSteps(created.table);
  await new Promise((resolve) => setTimeout(resolve, 300));
  expect(await countSteps(created.table)).toBe(steps);
  expect(south.snapshot.actions).toEqual([]);
  south.say({ type: 'resume' });
  await until(() => {
    expect(south.room?.members[0]).toMatchObject({ bot: false });
    expect(south.snapshot.actions.length).toBeGreaterThan(0);
  });
});

test('who is talking is known after the table has slept, and is never stored', async () => {
  const created = await create(['south', 'north']);
  const clients = await openAll(created, ['south', 'north']);
  const [south, north] = [clients.get('south'), clients.get('north')];
  if (!south || !north) throw new Error('Nobody came');
  // A bot plays for both, so that the table can sleep.
  for (const client of [south, north]) client.say({ type: 'leave' });
  south.say({ type: 'talk', muted: true });
  north.say({ type: 'talk', muted: false });
  await until(() => {
    expect(south.room?.talkers).toHaveLength(2);
  });
  const before = south.room?.talkers;
  const stub = stubOf(created.table);
  await evictDurableObject(stub, { webSockets: 'hibernate' });
  const [id] = before?.flatMap((talker) => (talker.seat === 'north' ? [talker.id] : [])) ?? [];
  south.say({ type: 'signal', to: id ?? '', signal: { kind: 'offer', sdp: 'SECRET-SDP' } });
  await until(() => {
    expect(north.all.at(-1)).toContain('SECRET-SDP');
  });
  north.say({ type: 'stop-talking' });
  await until(() => {
    expect(south.room?.talkers).toEqual(before?.filter(({ seat }) => seat === 'south'));
  });
  const stored = await runInDurableObject(stub, (_, { storage }) =>
    JSON.stringify([
      storage.sql.exec('SELECT * FROM info').toArray(),
      storage.sql.exec('SELECT * FROM steps').toArray(),
    ]),
  );
  for (const secret of ['SECRET-SDP', 'talk', ...(before ?? []).map((talker) => talker.id)]) {
    expect(stored).not.toContain(secret);
  }
});

test('TIME-3: a connection that only answers tests of the connection still counts as alive', async () => {
  const created = await create(['south']);
  const client = await Client.open(created, 'south');
  client.socket.send('ping');
  await until(() => {
    expect(client.all).toContain('pong');
  });
  const age = await runInDurableObject(stubOf(created.table), (_, ctx) => {
    const [socket] = ctx.getWebSockets();
    const heard = socket && ctx.getWebSocketAutoResponseTimestamp(socket);
    return heard ? Date.now() - heard.getTime() : null;
  });
  expect(age).not.toBeNull();
  expect(age).toBeLessThan(10_000);
});

test('SET-6, SET-7: a table from before there was a time for a turn, or doubling, goes on', async () => {
  const created = await create(['south']);
  const stub = stubOf(created.table);
  await runInDurableObject(stub, (_, { storage }) => {
    const { json } = storage.sql.exec<{ json: string }>('SELECT json FROM info').one();
    expect(json).toContain('"turnTime":30');
    expect(json).toContain('"doubling":false');
    const older = json.replace(',"turnTime":30', '').replace(',"doubling":false', '');
    storage.sql.exec('UPDATE info SET json = ?', older);
  });
  await abortAllDurableObjects();
  const client = await Client.open(created, 'south');
  await until(() => {
    expect(client.room?.settings).toMatchObject({ turnTime: 30, doubling: false });
    expect(client.snapshot.actions.length).toBeGreaterThan(0);
  });
});

test('the server stores nothing that "What is stored?" does not name', async () => {
  const created = await create(['south', 'east']);
  const clients = await openAll(created, ['south', 'east']);
  const south = clients.get('south');
  south?.say({ type: 'say', phrase: 'well-played' });
  await until(() => {
    expect(clients.get('east')?.all.some((text) => text.includes('well-played'))).toBe(true);
  });
  const stored = await runInDurableObject(stubOf(created.table), async (_, { storage }) => {
    const { json } = storage.sql.exec<{ json: string }>('SELECT json FROM info').one();
    return {
      tables: storage.sql
        .exec<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_cf%' ESCAPE '\\' ORDER BY name")
        .toArray()
        .map(({ name }) => name),
      columns: storage.sql.exec('SELECT * FROM steps').columnNames,
      info: JSON.parse(json) as { members: object[]; match: object },
      steps: JSON.stringify(storage.sql.exec('SELECT * FROM steps').toArray()),
      others: [...(await storage.list()).keys()],
    };
  });
  // Cards, moves and the score after them, with the time.
  expect(stored.tables).toEqual(['info', 'steps']);
  expect(stored.columns).toEqual(['number', 'step', 'score', 'at']);
  expect(stored.others).toEqual([]);
  // House rules, and for each player a name, a seat and a code.
  expect(Object.keys(stored.info).sort()).toEqual(['createdAt', 'match', 'members', 'settings', 'version']);
  expect(Object.keys(stored.info.match).sort()).toEqual(['firstDealer', 'startedAt', 'stepsBefore']);
  for (const member of stored.info.members) {
    expect(Object.keys(member).sort()).toEqual(['keyHash', 'name', 'seat']);
  }
  expect(JSON.stringify(stored)).not.toMatch(/well-played|address/);
});
