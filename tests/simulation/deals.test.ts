import { expect, test } from 'vitest';
import { DECK } from '../../src/engine/cards';
import { applyAction, legalActions, newMatch, startDeal } from '../../src/engine/match';
import { SEATS } from '../../src/engine/seats';
import { pointsTaken } from '../../src/engine/tricks';
import { shuffle } from '../../src/match/shuffle';
import { deepFreeze } from '../support/freeze';
import { checkAllCardsPresent } from '../support/invariants';
import { dealOf, finishAuction, playingOf, seatToAct } from '../support/play';
import { ALL_SETTINGS, checkActionsAgree, pick } from '../support/random-play';
import { seededSource } from '../support/seeded';

test('2,000 random deals each take eight legal tricks and share out every point', () => {
  const random = seededSource(4);
  let revealed = 0;
  for (let game = 0; game < 2000; game++) {
    const settings = pick(ALL_SETTINGS, random);
    const start = startDeal(newMatch(settings, pick(SEATS, random)), shuffle(DECK, random));
    let state = deepFreeze(finishAuction(start));
    while (playingOf(state).tricks.length < 8) {
      checkAllCardsPresent(dealOf(state));
      if (game < 50) checkActionsAgree(state);
      const seat = seatToAct(state);
      const result = applyAction(state, seat, pick(legalActions(state, seat), random));
      if (!result.ok) throw new Error('A legal action was refused');
      state = deepFreeze(result.state);
    }
    const { tricks, trumpRevealed } = playingOf(state);
    const points = pointsTaken(tricks, settings);
    const total = points['south-north'] + points['east-west'];
    if (total !== (settings.lastTrickPoint ? 29 : 28)) throw new Error(`Total ${String(total)}`);
    for (const seat of SEATS) {
      if (legalActions(state, seat).length > 0) throw new Error('Someone can still act');
    }
    if (trumpRevealed) revealed++;
  }
  // Both kinds of deal must be common for this to mean anything.
  expect(revealed).toBeGreaterThan(200);
  expect(revealed).toBeLessThan(1950);
});
