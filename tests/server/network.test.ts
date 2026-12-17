import { afterAll, beforeAll, expect, test } from 'vitest';
import { unstable_startWorker } from 'wrangler';
import { SEATS, type Seat } from '../../src/engine/seats';
import { DEFAULT_SETTINGS, type Settings } from '../../src/engine/settings';
import type { ServerMessage } from '../../src/match/protocol';
import { pick } from '../support/random-play';
import { seededSource } from '../support/seeded';
import { playOnline } from '../support/online-players';

const ORIGIN = 'https://game.test';

let worker: Awaited<ReturnType<typeof unstable_startWorker>>;
let address: string;

beforeAll(async () => {
  // The server as it is published, listening on this computer only.
  worker = await unstable_startWorker({
    config: 'wrangler.jsonc',
    bindings: {
      ORIGINS: { type: 'plain_text', value: ORIGIN },
      LIMITS: { type: 'plain_text', value: 'off' },
      SPEED: { type: 'plain_text', value: '500' },
    },
    dev: {
      server: { hostname: '127.0.0.1', port: 0 },
      inspector: false,
      persist: false,
      logLevel: 'error',
      watch: false,
    },
  });
  address = (await worker.url).href;
});
afterAll(async () => {
  await worker.dispose();
});

test.each<[readonly Seat[]]>([[['west']], [['south', 'north']], [['south', 'east', 'north']], [SEATS]])(
  'people in %j finish a match over real connections',
  async (people) => {
    const random = seededSource(people.length);
    const settings: Settings = { ...DEFAULT_SETTINGS, matchLength: people.length > 2 ? 3 : 6, doubling: people.length % 2 === 0 };
    const received: ServerMessage[] = [];
    const result = await playOnline({
      address,
      origin: ORIGIN,
      settings,
      people,
      choose: (actions) => pick(actions, random),
      onMessage: (message) => received.push(message),
    });
    expect(result.winner).toMatch(/south-north|east-west/);
    expect(result.reconnections).toBe(0);
    // The result can still be seen by connecting again.
    expect(await result.rejoin()).toBeGreaterThanOrEqual(0);
    expect(received.filter((message) => message.type === 'refused')).toEqual([]);
    const seats = received.flatMap((message) => (message.type === 'state' ? [message.snapshot.view.seat] : []));
    expect(new Set(seats)).toEqual(new Set(people));
    const last = received.filter((message) => message.type === 'state').at(-1);
    const scores = Object.values(last?.snapshot.view.gamePoints ?? {}).map(Math.abs);
    expect(Math.max(...scores)).toBe(settings.matchLength);
  },
);
