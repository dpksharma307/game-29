import { createHash } from 'node:crypto';
import { expect, test } from 'vitest';
import { randomBot } from '../../src/bots/random';
import { strategicBot } from '../../src/bots/strategic';
import { randomBelow } from '../../src/match/random';
import { MatchRunner } from '../../src/match/runner';
import { ALL_SETTINGS } from '../support/random-play';
import { seededSource } from '../support/seeded';

/**
 * Recorded with the version before doubling existed. It may change only together
 * with the bots or the rules, never because of a setting that is off.
 */
const BEFORE = '7b912516bb30dab8a11e8756e4b4658144ef27f4191e9757524a028b81f588eb';

const WITHOUT = ALL_SETTINGS.filter(({ doubling }) => !doubling);

test('SET-7: with doubling off, whole matches go exactly as they did before it existed', () => {
  const hash = createHash('sha256');
  for (let seed = 1; seed <= 80; seed++) {
    const random = seededSource(seed);
    const bot = seed % 2 ? strategicBot : randomBot((limit) => randomBelow(limit, random));
    const settings = WITHOUT[Math.floor(seed / 2) % WITHOUT.length];
    if (!settings) throw new Error('No settings');
    const runner = new MatchRunner({
      settings,
      random,
      bots: { south: bot, east: bot, north: bot, west: bot },
    });
    while (!runner.view('south').matchWinner) {
      runner.startDeal();
      while (runner.seatToAct) hash.update(JSON.stringify(runner.playBot()));
    }
    const { steps, gamePoints } = runner.record;
    hash.update(JSON.stringify({ steps, gamePoints }));
  }
  expect(hash.digest('hex')).toBe(BEFORE);
});
