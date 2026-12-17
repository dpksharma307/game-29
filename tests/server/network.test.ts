import { afterAll, beforeAll, expect, test } from 'vitest';
import { unstable_startWorker } from 'wrangler';
import { SEATS, type Seat } from '../../src/engine/seats';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { ServerMessage } from '../../src/match/protocol';
import { pick } from '../support/random-play';
import { seededSource } from '../support/seeded';
import { playOnline } from '../support/online-players';

let worker: Awaited<ReturnType<typeof unstable_startWorker>>;
let address: string;

beforeAll(async () => {
  // The server as it is published, listening on this computer only.
  worker = await unstable_startWorker({
    config: 'wrangler.jsonc',
    bindings: {
      CREATE_PASSWORD: { type: 'plain_text', value: 'test password' },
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
    const received: ServerMessage[] = [];
    const result = await playOnline({
      address,
      password: 'test password',
      settings: DEFAULT_SETTINGS,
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
  },
);
