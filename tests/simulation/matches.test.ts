import { expect, test } from 'vitest';
import type { Bot } from '../../src/bots/bot';
import { randomBot } from '../../src/bots/random';
import { strategicBot } from '../../src/bots/strategic';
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

const randomBots = (random: RandomSource) => randomBot((limit) => randomBelow(limit, random));

// "npm run simulate" sets the number of matches to 10,000. BOTS picks one kind of bot.
const KINDS: [name: string, matches: number, makeBot: (random: RandomSource) => Bot][] = [
  ['random', Number(process.env.MATCHES ?? 50), randomBots],
  ['strategic', Number(process.env.MATCHES ?? 20), () => strategicBot],
];
const kinds = KINDS.filter(([name]) => !process.env.BOTS || process.env.BOTS === name);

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

test.each(kinds)(
  'INV-1, INV-2, INV-3, INV-4, INV-5: matches between %s bots finish (%i)',
  { timeout: 7_200_000 },
  (name, matches, makeBot) => {
    const wins = { 'south-north': 0, 'east-west': 0 };
    const seen = { made: 0, failed: 0, cancelled: 0, pairs: 0, joker: 0, lostTwo: 0 };
    const raised = { 1: 0, 2: 0, 4: 0 };
    let mostDeals = 0;

    for (let seed = 1; seed <= matches; seed++) {
      const random = seededSource(seed);
      const checks = seededSource(seed + 1_000_000);
      const settings = ALL_SETTINGS[seed % ALL_SETTINGS.length];
      if (!settings) throw new Error('No settings');
      const bot = makeBot(random);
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
          raised[stage.stakes]++;
          if (stage.pairDeclaredBy) seen.pairs++;
          const bidderSees = runner.view(stage.bidder).deal?.stage;
          if (bidderSees?.name === 'finished' && bidderSees.trump === 'joker') seen.joker++;
          if (stage.gamePoints === -2) seen.lostTwo++;
        }
        mostDeals = Math.max(mostDeals, deals);
      } catch (error) {
        throw new Error(`Match with seed ${String(seed)} failed`, { cause: error });
      }
      const winner = runner.view('south').matchWinner;
      if (winner) wins[winner]++;
    }

    console.log(`${String(matches)} ${name} matches:`, wins, seen, `longest match: ${String(mostDeals)} deals`, 'deals by what they were worth:', raised);
    expect(wins['south-north'] + wins['east-west']).toBe(matches);
    // Every kind of deal and either winner must turn up for this to mean anything.
    const { cancelled, ...common } = seen;
    for (const count of [...Object.values(common), ...Object.values(wins)]) {
      expect(count).toBeGreaterThan(0);
    }
    if (name === 'random') for (const count of Object.values(raised)) expect(count).toBeGreaterThan(0);
    // Bots that play well almost always ask for trump.
    if (name === 'random') expect(cancelled).toBeGreaterThan(0);
  },
);
