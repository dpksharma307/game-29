import { expect, test } from 'vitest';
import { strategicBot } from '../../src/bots/strategic';
import { applyAction, legalActions, newMatch, startDeal } from '../../src/engine/match';
import { DECK } from '../../src/engine/cards';
import { dealWorth } from '../../src/engine/scoring';
import { SEATS, teamOf } from '../../src/engine/seats';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { MatchState } from '../../src/engine/state';
import { pointsTaken } from '../../src/engine/tricks';
import { viewFor } from '../../src/engine/view';
import { shuffle } from '../../src/match/shuffle';
import { dealOf, finishedOf, seatToAct } from '../support/play';
import { seededSource } from '../support/seeded';

// The bots' limits were chosen with other seeds, so this measures them on deals they have
// not met. DEALS=600000 also gives redoubles enough cases to judge them.
const DEALS = Number(process.env.DEALS ?? 20_000);
const FIRST_SEED = 40_000_000;

/** Plays one step as our bots do. */
function botStep(state: MatchState): MatchState {
  const seat = seatToAct(state);
  const result = applyAction(state, seat, strategicBot(viewFor(state, seat), legalActions(state, seat)));
  if (!result.ok) throw new Error('A bot made an illegal move');
  return result.state;
}

test('bots double when the bidding team then loses more, and redouble when it mostly makes its bid', { timeout: 1_800_000 }, () => {
  // For 2 and 4: how many deals, how many were made, and the points with and without the double.
  const seen = { 2: { deals: 0, made: 0, worth: 0, without: 0 }, 4: { deals: 0, made: 0, worth: 0, without: 0 } };
  for (let deal = 0; deal < DEALS; deal++) {
    const random = seededSource(FIRST_SEED + deal);
    const dealer = SEATS[deal % 4] ?? 'south';
    let state = startDeal(
      newMatch({ ...DEFAULT_SETTINGS, doubling: true, minimumBid: deal % 8 < 4 ? 16 : 17 }, dealer),
      shuffle(DECK, random),
    );
    while (['auction', 'choosing-trump', 'doubling'].includes(dealOf(state).stage.name)) state = botStep(state);
    const { stage } = dealOf(state);
    if (stage.name !== 'playing' || stage.stakes === 1) continue;
    while (dealOf(state).stage.name === 'playing') state = botStep(state);
    const { bid, bidder, outcome, stakes, target, tricks, gamePoints } = finishedOf(state);
    if (outcome === 'cancelled' || stakes === 1) continue;
    const points = pointsTaken(tricks, state.settings)[teamOf(bidder)];
    const sum = seen[stakes];
    sum.deals++;
    if (outcome === 'made') sum.made++;
    sum.worth += gamePoints;
    // What the last raise changed: against a normal deal, or against a doubled one.
    sum.without += dealWorth(points, target, bid, stakes === 2 ? 1 : 2);
  }
  for (const [stakes, { deals, made, worth, without }] of Object.entries(seen)) {
    console.log(
      `Worth ${stakes}: ${String(deals)} of ${String(DEALS)} deals, ${((made / deals) * 100).toFixed(0)}% made,`,
      `${(worth / deals).toFixed(2)} points for the bidding team instead of ${(without / deals).toFixed(2)}.`,
    );
  }
  expect(seen[2].deals).toBeGreaterThan(DEALS / 100);
  expect(seen[2].worth).toBeLessThan(seen[2].without);
  if (DEALS >= 500_000) expect(seen[4].made * 2).toBeGreaterThan(seen[4].deals);
});
