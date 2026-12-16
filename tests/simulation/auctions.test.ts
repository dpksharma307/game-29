import { expect, test } from 'vitest';
import type { Action } from '../../src/engine/actions';
import { DECK } from '../../src/engine/cards';
import { applyAction, legalActions, newMatch, startDeal } from '../../src/engine/match';
import { SEATS } from '../../src/engine/seats';
import { maximumBid } from '../../src/engine/settings';
import { randomBelow, type RandomSource } from '../../src/match/random';
import { shuffle } from '../../src/match/shuffle';
import { deepFreeze } from '../support/freeze';
import { checkAllCardsPresent } from '../support/invariants';
import { dealOf, seatToAct } from '../support/play';
import { ALL_SETTINGS, checkActionsAgree, pick } from '../support/random-play';
import { seededSource } from '../support/seeded';

/** Random bids are mostly high, which ends auctions early. Half the time, choose between
 * passing and the lowest bid, so that long auctions happen too. */
const pickAction = (actions: readonly Action[], random: RandomSource) =>
  pick(randomBelow(2, random) === 0 ? actions.slice(0, 2) : actions, random);

test('5,000 random auctions all end, with no illegal step or leaked secret', () => {
  const random = seededSource(29);
  let longest = 0;
  let forcedDealers = 0;

  for (let game = 0; game < 5000; game++) {
    const settings = ALL_SETTINGS[game % ALL_SETTINGS.length];
    if (!settings) throw new Error('No settings');
    const dealer = pick(SEATS, random);
    let state = deepFreeze(startDeal(newMatch(settings, dealer), shuffle(DECK, random)));
    let steps = 0;
    let bidsMade = 0;

    while (dealOf(state).stage.name !== 'playing') {
      checkAllCardsPresent(dealOf(state));
      if (game < 200) checkActionsAgree(state);

      // Throws unless exactly one seat can act.
      const seat = seatToAct(state);
      const action = pickAction(legalActions(state, seat), random);
      const result = applyAction(state, seat, action);
      if (!result.ok) throw new Error(`A legal action was refused: ${JSON.stringify(action)}`);

      const events = JSON.stringify(result.events);
      if (/[♠♥♦♣]/.test(events)) throw new Error(`An event names a suit or card: ${events}`);

      if (action.type === 'bid') bidsMade++;
      state = deepFreeze(result.state);
      if (++steps > 20) throw new Error('The auction does not end');
    }

    checkAllCardsPresent(dealOf(state));
    const { stage } = dealOf(state);
    if (stage.name !== 'playing') throw new Error('Not playing');
    if (stage.bid < settings.minimumBid || stage.bid > maximumBid(settings)) {
      throw new Error(`The winning bid was ${String(stage.bid)}`);
    }
    if (bidsMade === 0) {
      forcedDealers++;
      expect(stage).toMatchObject({ bidder: dealer, bid: settings.minimumBid });
    }
    longest = Math.max(longest, steps);
  }

  // The run is only worth something if it reached the unusual auctions.
  expect(forcedDealers).toBeGreaterThan(50);
  expect(longest).toBeGreaterThan(8);
});
