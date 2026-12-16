import { expect, test } from 'vitest';
import { DECK } from '../../src/engine/cards';
import { applyAction, legalActions, newMatch, startDeal } from '../../src/engine/match';
import { SEATS } from '../../src/engine/seats';
import { pointsTaken } from '../../src/engine/tricks';
import { shuffle } from '../../src/match/shuffle';
import { deepFreeze } from '../support/freeze';
import { checkAllCardsPresent, checkTarget } from '../support/invariants';
import { dealOf, finishAuction, finishedOf, seatToAct } from '../support/play';
import { ALL_SETTINGS, checkActionsAgree, pick } from '../support/random-play';
import { seededSource } from '../support/seeded';

test('INV-1, INV-2, INV-4: 2,000 random deals are legal, complete and within limits', () => {
  const random = seededSource(4);
  const seen = { made: 0, failed: 0, cancelled: 0, pairs: 0 };
  for (let game = 0; game < 2000; game++) {
    const settings = pick(ALL_SETTINGS, random);
    let state = deepFreeze(startDeal(newMatch(settings, pick(SEATS, random)), shuffle(DECK, random)));
    // Every third auction is left to chance, for high bids. The rest end at the minimum.
    if (game % 3 > 0) state = deepFreeze(finishAuction(state));
    while (dealOf(state).stage.name !== 'finished') {
      checkAllCardsPresent(dealOf(state));
      checkTarget(state);
      if (game < 50) checkActionsAgree(state);
      const seat = seatToAct(state);
      const result = applyAction(state, seat, pick(legalActions(state, seat), random));
      if (!result.ok) throw new Error('A legal action was refused');
      state = deepFreeze(result.state);
    }
    checkAllCardsPresent(dealOf(state));
    checkTarget(state);
    const { tricks, outcome, pairDeclaredBy } = finishedOf(state);
    const points = pointsTaken(tricks, settings);
    const total = points['south-north'] + points['east-west'];
    if (total !== (settings.lastTrickPoint ? 29 : 28)) throw new Error(`Total ${String(total)}`);
    if (tricks.length !== 8) throw new Error(`${String(tricks.length)} tricks`);
    for (const seat of SEATS) {
      if (legalActions(state, seat).length > 0) throw new Error('Someone can still act');
    }
    seen[outcome]++;
    if (pairDeclaredBy) seen.pairs++;
  }
  // Every kind of deal must be reached for this to mean anything.
  for (const count of Object.values(seen)) expect(count).toBeGreaterThan(10);
});
