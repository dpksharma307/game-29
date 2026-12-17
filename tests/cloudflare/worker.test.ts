import {
  abortAllDurableObjects,
  evictDurableObject,
  runDurableObjectAlarm,
  runInDurableObject,
} from 'cloudflare:test';
import { env, exports } from 'cloudflare:workers';
import { expect, test } from 'vitest';
import { SEATS, type Seat } from '../../src/engine/seats';
import { CLOSE, type ServerMessage } from '../../src/match/protocol';

const SETTINGS = { minimumBid: 16, direction: 'counter-clockwise', lastTrickPoint: false };
const DAY = 24 * 60 * 60 * 1000;

type State = Extract<ServerMessage, { type: 'state' }>;

interface Created {
  table: string;
  keys: Partial<Record<Seat, string>>;
}

const post = (body: string, password = 'test password') =>
  exports.default.fetch('https://tables.test/tables', {
    method: 'POST',
    headers: { Authorization: `Bearer ${password}` },
    body,
  });

async function create(people: readonly Seat[]): Promise<Created> {
  const response = await post(JSON.stringify({ settings: SETTINGS, people }));
  expect(response.status).toBe(201);
  return response.json();
}

const connect = (table: string, protocols: string) =>
  exports.default.fetch(`https://tables.test/tables/${table}`, {
    headers: { Upgrade: 'websocket', 'Sec-WebSocket-Protocol': protocols },
  });

/** A player with an open connection. */
class Client {
  readonly states: State[] = [];
  closed: number | null = null;
  readonly socket: WebSocket;

  constructor(socket: WebSocket) {
    this.socket = socket;
    socket.accept();
    socket.addEventListener('message', ({ data }) => {
      const message = JSON.parse(data as string) as ServerMessage;
      if (message.type === 'state') this.states.push(message);
    });
    socket.addEventListener('close', ({ code }) => {
      this.closed = code;
      socket.close();
    });
  }

  static async open({ table, keys }: Created, seat: Seat): Promise<Client> {
    const response = await connect(table, `game-29, ${keys[seat] ?? ''}`);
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

const actorOf = (clients: Map<Seat, Client>) =>
  [...clients.values()].find((client) => client.states.length > 0 && client.snapshot.actions.length > 0);

const stubOf = (table: string) => env.TABLES.get(env.TABLES.idFromString(table));

const countSteps = (table: string) =>
  runInDurableObject(stubOf(table), (_, { storage }) =>
    storage.sql.exec<{ count: number }>('SELECT count(*) AS count FROM steps').one().count,
  );

test('creating a table needs the password and a proper request', async () => {
  const good = JSON.stringify({ settings: SETTINGS, people: ['south'] });
  expect((await post(good, 'wrong')).status).toBe(401);
  expect((await post(good, '')).status).toBe(401);
  for (const body of [
    '', 'null', '{}', '[]',
    JSON.stringify({ settings: SETTINGS, people: [] }),
    JSON.stringify({ settings: SETTINGS, people: ['south', 'south'] }),
    JSON.stringify({ settings: SETTINGS, people: ['up'] }),
    JSON.stringify({ settings: { ...SETTINGS, minimumBid: 1 }, people: ['south'] }),
    JSON.stringify({ settings: SETTINGS, people: ['south'], x: 'x'.repeat(2000) }),
  ]) {
    expect((await post(body)).status, body.slice(0, 80)).toBe(400);
  }
  expect((await exports.default.fetch('https://tables.test/tables')).status).toBe(404);
  expect((await exports.default.fetch('https://tables.test/')).status).toBe(404);
});

test('keys are long, different, stored only as hashes, and never sent', async () => {
  const created = await create(SEATS);
  const keys = Object.values(created.keys);
  expect(new Set(keys).size).toBe(4);
  for (const key of keys) expect(key).toMatch(/^[0-9a-f]{64}$/);
  expect(created.table).toMatch(/^[0-9a-f]{64}$/);

  const clients = await openAll(created, SEATS);
  await until(() => {
    expect(actorOf(clients)).toBeDefined();
  });
  const stored = await runInDurableObject(stubOf(created.table), (_, { storage }) =>
    JSON.stringify(['info', 'steps'].map((name) => storage.sql.exec(`SELECT * FROM ${name}`).toArray())),
  );
  const sent = JSON.stringify([...clients.values()].map(({ states }) => states));
  expect(stored).toContain('keyHashes');
  for (const key of keys) {
    expect(stored).not.toContain(key);
    expect(sent).not.toContain(key);
  }
  expect(sent).not.toContain('keyHashes');
});

test('only the right key opens a seat, and everything else looks like no table at all', async () => {
  const [one, other] = [await create(['south', 'north']), await create(['south', 'north'])];
  const missing = env.TABLES.newUniqueId().toString();
  const key = one.keys.south ?? '';
  const refused: [string, string][] = [
    [one.table, 'game-29'],
    [one.table, 'game-29, '],
    [one.table, 'game-29, wrong'],
    [one.table, 'game-29, undefined'],
    [one.table, `game-29, ${other.keys.south ?? ''}`],
    [one.table, `other, ${key}`],
    [one.table, `game-29, ${key}, more`],
    [other.table, `game-29, ${key}`],
    [missing, `game-29, ${key}`],
    ['0'.repeat(64), `game-29, ${key}`],
    ['x', `game-29, ${key}`],
  ];
  for (const [table, protocols] of refused) {
    const response = await connect(table, protocols);
    expect([response.status, await response.text()]).toEqual([404, 'Not found']);
  }
  expect((await exports.default.fetch(`https://tables.test/tables/${one.table}`)).status).toBe(426);
  const client = await Client.open(one, 'south');
  await until(() => {
    expect(client.snapshot.view.seat).toBe('south');
  });
});

test('a table goes on after it was stopped or asleep, at every stage of a deal', async () => {
  const created = await create(SEATS);
  let clients = await openAll(created, SEATS);
  const stages = new Set<string>();
  let sleeps = 0;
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
    const before = [...clients.values()].map(({ snapshot }) => snapshot);
    if (moves % 3 === 1) {
      // Asleep below: out of memory, with the connections still open.
      sleeps++;
    } else if (moves % 3 === 2) {
      // Stopped: every connection is lost.
      await evictDurableObject(stubOf(created.table), { webSockets: 'close' });
      clients = await openAll(created, SEATS);
      await until(() => {
        // A finished trick may be shown again first.
        expect([...clients.values()].map(({ snapshot }) => snapshot)).toEqual(before);
      });
    }
    const next = actorOf(clients);
    if (!next) throw new Error('Nobody can act');
    const { length } = next.states;
    const steps = await countSteps(created.table);
    if (moves % 3 === 1) await evictDurableObject(stubOf(created.table), { webSockets: 'hibernate' });
    next.act();
    await until(() => {
      expect(next.states.length).toBeGreaterThan(length);
    });
    // The move itself arrived, also when it was what woke the table.
    expect(await countSteps(created.table)).toBe(steps + 1);
  }
  expect(stages).toEqual(new Set(['auction', 'choosing-trump', 'playing']));
  expect(sleeps).toBeGreaterThan(10);
  expect([...clients.values()].map(({ closed }) => closed)).toEqual([null, null, null, null]);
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

  // The first alarm comes a day after it was created, but there has been a move since.
  expect(await runDurableObjectAlarm(stub)).toBe(true);
  expect(await countRows()).toBe(2);
  expect(client.closed).toBeNull();
  const alarm = await runInDurableObject(stub, (_, { storage }) => storage.getAlarm());
  expect(Math.abs((alarm ?? 0) - Date.now() - DAY)).toBeLessThan(60_000);

  await runInDurableObject(stub, (_, { storage }) => {
    storage.sql.exec('UPDATE steps SET at = ?', Date.now() - DAY);
  });
  expect(await runDurableObjectAlarm(stub)).toBe(true);
  expect(await countRows()).toBe(0);
  await until(() => {
    expect(client.closed).toBe(CLOSE.gone);
  });
  expect((await connect(created.table, `game-29, ${created.keys.south ?? ''}`)).status).toBe(404);
  // Nothing comes back when the table is started again either.
  await abortAllDurableObjects();
  expect((await connect(created.table, `game-29, ${created.keys.south ?? ''}`)).status).toBe(404);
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
    storage.sql.exec('UPDATE info SET json = ?', JSON.stringify({ ...JSON.parse(json) as object, version: 1 }));
  });
  await evictDurableObject(stub, { webSockets: 'hibernate' });
  client.act();
  await until(() => {
    expect(client.closed).toBe(CLOSE.gone);
  });
  expect((await connect(created.table, `game-29, ${created.keys.south ?? ''}`)).status).toBe(404);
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
