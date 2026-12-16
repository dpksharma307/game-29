import { expect, test } from 'vitest';
import { randomBot } from '../../src/bots/random';
import { legalActions } from '../../src/engine/match';
import { SEATS } from '../../src/engine/seats';
import type { MatchState } from '../../src/engine/state';
import { viewFor } from '../../src/engine/view';
import { randomBelow, type RandomSource } from '../../src/match/random';
import { MatchRunner } from '../../src/match/runner';
import { deepFreeze } from '../support/freeze';
import { checkViewHidesSecrets, scrambleHidden } from '../support/hidden';
import { checkAllCardsPresent, checkPointsTotal, checkTarget } from '../support/invariants';
import { ALL_SETTINGS, pick } from '../support/random-play';
import { seededSource } from '../support/seeded';

// "npm run simulate" sets this to 10,000.
const MATCHES = Number(process.env.MATCHES ?? 200);

/** INV-3: exactly one seat can act, until the deal is finished. */
function checkSomeoneCanAct(state: MatchState) {
  const able = SEATS.filter((seat) => legalActions(state, seat).length > 0);
  const expected = state.deal && state.deal.stage.name !== 'finished' ? 1 : 0;
  if (able.length !== expected) throw new Error(`INV-3 broken. Able to act: ${able.join() || 'none'}.`);
}

function checkEverything(state: MatchState, random: RandomSource) {
  if (!state.deal) return;
  deepFreeze(state);
  checkAllCardsPresent(state.deal); // INV-1
  checkPointsTotal(state); // INV-2
  checkSomeoneCanAct(state); // INV-3
  checkTarget(state); // INV-4
  for (const seat of SEATS) checkViewHidesSecrets(state, viewFor(state, seat)); // INV-5
  const seat = pick(SEATS, random);
  const before = JSON.stringify(viewFor(state, seat));
  if (JSON.stringify(viewFor(scrambleHidden(state, seat, random), seat)) !== before) {
    throw new Error(`INV-5 broken. The view of ${seat} depends on hidden cards.`);
  }
}

test(
  `INV-1, INV-2, INV-3, INV-4, INV-5: ${String(MATCHES)} random matches finish`,
  { timeout: 3_600_000 },
  () => {
    const wins = { 'south-north': 0, 'east-west': 0 };
    const seen = { made: 0, failed: 0, cancelled: 0, pairs: 0 };
    let mostDeals = 0;

    for (let seed = 1; seed <= MATCHES; seed++) {
      const random = seededSource(seed);
      const checks = seededSource(seed + 1_000_000);
      const settings = ALL_SETTINGS[seed % ALL_SETTINGS.length];
      if (!settings) throw new Error('No settings');
      const bot = randomBot((limit) => randomBelow(limit, random));
      const runner = new MatchRunner({
        settings,
        random,
        bots: { south: bot, east: bot, north: bot, west: bot },
        observe: (state) => {
          checkEverything(state, checks);
        },
      });

      try {
        let deals = 0;
        while (!runner.view('south').matchWinner) {
          if (++deals > 2000) throw new Error('The match does not end');
          runner.startDeal();
          while (runner.seatToAct) runner.playBot();
          const stage = runner.view('south').deal?.stage;
          if (stage?.name !== 'finished') throw new Error('The deal is stuck');
          seen[stage.outcome]++;
          if (stage.pairDeclaredBy) seen.pairs++;
        }
        mostDeals = Math.max(mostDeals, deals);
      } catch (error) {
        throw new Error(`Match with seed ${String(seed)} failed`, { cause: error });
      }
      const winner = runner.view('south').matchWinner;
      if (winner) wins[winner]++;
    }

    console.log(`${String(MATCHES)} matches:`, wins, seen, `longest match: ${String(mostDeals)} deals`);
    expect(wins['south-north'] + wins['east-west']).toBe(MATCHES);
    // Every kind of deal and either winner must turn up for this to mean anything.
    for (const count of [...Object.values(seen), ...Object.values(wins)]) {
      expect(count).toBeGreaterThan(0);
    }
  },
);
