import { expect, test } from 'vitest';
import type { Action } from '../../src/engine/actions';
import { TRUMPS, suitOf } from '../../src/engine/cards';
import { applyAction, legalActions, newMatch, startDeal } from '../../src/engine/match';
import { SEATS, type Direction, type Seat } from '../../src/engine/seats';
import { DEFAULT_SETTINGS, type Settings } from '../../src/engine/settings';
import type { MatchState } from '../../src/engine/state';
import { deepFreeze } from '../support/freeze';
import { act, call, cards, dealOf, finishAuction, seatToAct, WRITTEN_DECK } from '../support/play';

/** A deal at the start of its auction. Every state is frozen, so a change in place would throw. */
const opened = (changes: Partial<Settings> = {}, dealer: Seat = 'south') =>
  deepFreeze(startDeal(newMatch({ ...DEFAULT_SETTINGS, ...changes }, dealer), WRITTEN_DECK));

const bids = (state: MatchState) =>
  legalActions(state, seatToAct(state)).flatMap((action) =>
    action.type === 'bid' ? [action.bid] : [],
  );

const bid = (value: number): Action => ({ type: 'bid', bid: value });

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => from + index);

const handSizes = (state: MatchState) => SEATS.map((seat) => dealOf(state).hands[seat].length);

test.each<[Seat, Direction, Seat[]]>([
  ['south', 'counter-clockwise', ['east', 'north', 'west', 'south', 'east']],
  ['east', 'counter-clockwise', ['north', 'west', 'south', 'east', 'north']],
  ['north', 'counter-clockwise', ['west', 'south', 'east', 'north', 'west']],
  ['west', 'counter-clockwise', ['south', 'east', 'north', 'west', 'south']],
  ['south', 'clockwise', ['west', 'north', 'east', 'south', 'west']],
  ['east', 'clockwise', ['south', 'west', 'north', 'east', 'south']],
  ['north', 'clockwise', ['east', 'south', 'west', 'north', 'east']],
  ['west', 'clockwise', ['north', 'east', 'south', 'west', 'north']],
])('BID-1: when %s deals %s, the turns are %j', (dealer, direction, expected) => {
  let state = opened({ direction }, dealer);
  const turns: Seat[] = [];
  for (const value of range(16, 20)) {
    const seat = seatToAct(state);
    turns.push(seat);
    state = act(state, seat, bid(value));
  }
  expect(turns).toEqual(expected);
});

test('BID-2: every bid from the minimum to the maximum is offered, and a pass', () => {
  expect(bids(opened())).toEqual(range(16, 28));
  expect(bids(opened({ minimumBid: 17 }))).toEqual(range(17, 28));
  expect(bids(opened({ lastTrickPoint: true }))).toEqual(range(16, 29));
  expect(legalActions(opened(), 'east')).toContainEqual({ type: 'pass' });
});

test('BID-2: a bid must be higher than the current bid, and may skip numbers', () => {
  const state = call(opened(), 'east 16', 'north 20');
  expect(bids(state)).toEqual(range(21, 28));
  expect(applyAction(state, 'west', bid(20)).ok).toBe(false);
  expect(applyAction(state, 'west', bid(21)).ok).toBe(true);
});

test('BID-3: a player who passed gets no more turns', () => {
  const state = call(opened(), 'east pass', 'north 16', 'west 17', 'south 18');
  expect(legalActions(state, 'east')).toEqual([]);
  expect(seatToAct(state)).toBe('north');
  expect(() => applyAction(state, 'east', bid(19))).toThrow('east cannot bid now');
});

test('BID-4: a player may outbid their own partner', () => {
  const state = call(opened({}, 'west'), 'south 16', 'east pass', 'north 17');
  expect(dealOf(state).stage).toMatchObject({
    name: 'auction',
    turn: 'west',
    highest: { seat: 'north', bid: 17 },
  });
});

test.each([16, 17] as const)(
  'BID-5: after three opening passes the dealer is bidder at the minimum of %i',
  (minimumBid) => {
    const beforeLast = call(opened({ minimumBid }), 'east pass', 'north pass');
    const result = applyAction(beforeLast, 'west', { type: 'pass' });
    if (!result.ok) throw new Error('refused');
    expect(dealOf(result.state).stage).toEqual({
      name: 'choosing-trump',
      bidder: 'south',
      bid: minimumBid,
    });
    expect(result.events).toEqual([
      { type: 'passed', seat: 'west' },
      { type: 'auction-won', seat: 'south', bid: minimumBid },
    ]);
    // The dealer cannot pass or bid higher.
    expect(() => applyAction(result.state, 'south', { type: 'pass' })).toThrow('cannot pass now');
    expect(() => applyAction(result.state, 'south', bid(20))).toThrow('cannot bid now');
  },
);

test('BID-6: the auction ends on the third pass, and the highest bid wins', () => {
  const before = call(opened(), 'east 18', 'north pass', 'west pass');
  expect(dealOf(before).stage.name).toBe('auction');
  expect(dealOf(call(before, 'south pass')).stage).toEqual({
    name: 'choosing-trump',
    bidder: 'east',
    bid: 18,
  });
});

test('BID-6: two passes and a bid leave the dealer free to bid or pass', () => {
  const state = call(opened(), 'east pass', 'north pass', 'west 16');
  expect(seatToAct(state)).toBe('south');
  expect(dealOf(call(state, 'south pass')).stage).toMatchObject({ bidder: 'west', bid: 16 });
  expect(dealOf(call(state, 'south 17', 'west pass')).stage).toMatchObject({
    bidder: 'south',
    bid: 17,
  });
});

test('BID-6: a bid of the maximum ends the auction at once', () => {
  expect(dealOf(call(opened(), 'east 28')).stage).toMatchObject({
    name: 'choosing-trump',
    bidder: 'east',
    bid: 28,
  });
  const upTo28 = call(opened({ lastTrickPoint: true }), 'east 28');
  expect(dealOf(upTo28).stage.name).toBe('auction');
  expect(bids(upTo28)).toEqual([29]);
  expect(dealOf(call(upTo28, 'north 29')).stage).toMatchObject({
    name: 'choosing-trump',
    bidder: 'north',
    bid: 29,
  });
});

test('TRUMP-1: the bidder picks any suit, held or not, or Joker, after seeing four cards', () => {
  // East's first four cards are 9♠ K♠ 8♥ J♠, with no diamond or club.
  const state = call(opened(), 'east 28');
  expect(dealOf(state).hands.east).toHaveLength(4);
  expect(dealOf(state).hands.east.map(suitOf)).not.toContain('♦');
  expect(legalActions(state, 'east')).toEqual(
    ['♠', '♥', '♦', '♣', 'joker'].map((trump) => ({ type: 'choose-trump', trump })),
  );
  for (const trump of TRUMPS) {
    const chosen = act(state, 'east', { type: 'choose-trump', trump });
    expect(dealOf(chosen).stage).toMatchObject({
      name: 'playing',
      bidder: 'east',
      bid: 28,
      trump,
    });
  }
});

test('TRUMP-1: nobody but the bidder may choose', () => {
  const state = call(opened(), 'east 28');
  for (const seat of ['south', 'north', 'west'] as const) {
    expect(legalActions(state, seat)).toEqual([]);
    expect(() => applyAction(state, seat, { type: 'choose-trump', trump: '♠' })).toThrow(
      'cannot choose-trump now',
    );
  }
});

test('TRUMP-2: the choice cannot be changed', () => {
  const chosen = act(call(opened(), 'east 28'), 'east', { type: 'choose-trump', trump: '♠' });
  expect(legalActions(chosen, 'east')).not.toContainEqual(
    expect.objectContaining({ type: 'choose-trump' }),
  );
  expect(() => applyAction(chosen, 'east', { type: 'choose-trump', trump: '♥' })).toThrow(
    'cannot choose-trump now',
  );
});

test('TRUMP-4: the bidder plays from a full hand of eight', () => {
  const state = call(opened(), 'east 28');
  const chosen = act(state, 'east', { type: 'choose-trump', trump: '♠' });
  expect(dealOf(chosen).hands.east).toHaveLength(8);
  expect(dealOf(chosen).hands.east.slice(0, 4)).toEqual(dealOf(state).hands.east);
});

test('DEAL-4: the second four cards come only when trump is chosen', () => {
  let state = opened();
  for (const next of ['east 16', 'north 17', 'west pass', 'south pass', 'east pass']) {
    expect(handSizes(state)).toEqual([4, 4, 4, 4]);
    expect(() => applyAction(state, seatToAct(state), { type: 'choose-trump', trump: '♠' })).toThrow(
      'cannot choose-trump now',
    );
    state = call(state, next);
  }
  expect(dealOf(state).stage.name).toBe('choosing-trump');
  expect(handSizes(state)).toEqual([4, 4, 4, 4]);
  state = act(state, 'north', { type: 'choose-trump', trump: '♠' });
  expect(handSizes(state)).toEqual([8, 8, 8, 8]);
  expect(dealOf(state).undealt).toEqual([]);
});

test('the written auction in rules.md ends with East at 20', () => {
  const state = call(
    opened(),
    'east 16',
    'north 17',
    'west pass',
    'south 19',
    'east 20',
    'north pass',
    'south pass',
  );
  expect(dealOf(state).stage).toEqual({ name: 'choosing-trump', bidder: 'east', bid: 20 });
  const result = applyAction(state, 'east', { type: 'choose-trump', trump: '♠' });
  if (!result.ok) throw new Error('refused');
  expect(result.events).toEqual([{ type: 'trump-chosen', seat: 'east' }, { type: 'cards-dealt' }]);
  expect(dealOf(result.state)).toMatchObject({
    hands: {
      east: cards('9♠ K♠ 8♥ J♠ Q♠ K♥ 10♦ A♣'),
      north: cards('A♥ 10♥ J♦ A♠ 8♦ 10♣ 7♥ K♦'),
      west: cards('8♣ A♦ Q♣ 8♠ K♣ Q♥ J♣ 7♣'),
      south: cards('9♥ J♥ 7♠ 9♣ Q♦ 7♦ 9♦ 10♠'),
    },
    undealt: [],
    stage: { name: 'playing', bidder: 'east', bid: 20, trump: '♠' },
  });
});

test('nothing can be done before the first deal, out of turn, or with a broken bid', () => {
  const noDeal = newMatch(DEFAULT_SETTINGS, 'south');
  for (const seat of SEATS) expect(legalActions(noDeal, seat)).toEqual([]);
  expect(() => applyAction(noDeal, 'east', { type: 'pass' })).toThrow('no deal');
  expect(() => applyAction(opened(), 'north', bid(16))).toThrow('north cannot bid now');
  expect(() => applyAction(opened(), 'east', bid(16.5))).toThrow('whole number');
  expect(() => applyAction(opened(), 'east', bid(NaN))).toThrow('whole number');
  expect(() => applyAction(finishAuction(opened()), 'east', bid(17))).toThrow('cannot bid now');
});
