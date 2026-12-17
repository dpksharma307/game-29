import { expect, test } from 'vitest';
import type { Action } from '../../src/engine/actions';
import { DECK, TRUMPS } from '../../src/engine/cards';
import { applyAction, legalActions, newMatch, startDeal } from '../../src/engine/match';
import { dealWorth, matchWinner } from '../../src/engine/scoring';
import { SEATS, type Direction, type Seat } from '../../src/engine/seats';
import { DEFAULT_SETTINGS, type Settings } from '../../src/engine/settings';
import type { MatchState } from '../../src/engine/state';
import { viewFor } from '../../src/engine/view';
import { shuffle } from '../../src/match/shuffle';
import { scrambleHidden } from '../support/hidden';
import { act, call, dealOf, finishedOf, finishQuietly, move, playingOf, seatToAct, WRITTEN_DECK, WRITTEN_TRICKS } from '../support/play';
import { seededSource } from '../support/seeded';

const DOUBLE: Action = { type: 'double' };
const REDOUBLE: Action = { type: 'redouble' };
const NO: Action = { type: 'decline-double' };

/** South deals. The bidder gets the bid, and has chosen trump. */
function asked(bidder: Seat, bid = 20, settings: Partial<Settings> = {}, gamePoints = { 'south-north': 0, 'east-west': 0 }) {
  const fresh = newMatch({ ...DEFAULT_SETTINGS, doubling: true, ...settings }, 'south');
  let state = startDeal({ ...fresh, gamePoints }, WRITTEN_DECK);
  while (dealOf(state).stage.name === 'auction') {
    const seat = seatToAct(state);
    state = call(state, `${seat} ${seat === bidder ? String(bid) : 'pass'}`);
  }
  return act(state, bidder, { type: 'choose-trump', trump: '♠' });
}

/** Gives the answers in turn, and returns who was asked for each. */
function answer(state: MatchState, ...answers: Action[]) {
  const seats: Seat[] = [];
  let current = state;
  for (const action of answers) {
    const seat = seatToAct(current);
    seats.push(seat);
    current = act(current, seat, action);
  }
  return { state: current, seats };
}

// Written out by hand: the two defenders in order, for each bidder.
const DEFENDERS: Record<Direction, Record<Seat, [Seat, Seat]>> = {
  'counter-clockwise': { south: ['east', 'west'], east: ['north', 'south'], north: ['west', 'east'], west: ['south', 'north'] },
  clockwise: { south: ['west', 'east'], west: ['north', 'south'], north: ['east', 'west'], east: ['south', 'north'] },
};
const PARTNER: Record<Seat, Seat> = { south: 'north', north: 'south', east: 'west', west: 'east' };

test.each(['counter-clockwise', 'clockwise'] as const)(
  'DOUBLE-1, DOUBLE-2, DOUBLE-3: %s, every bidder and every order of answers',
  (direction) => {
    for (const bidder of SEATS) {
      const [first, second] = DEFENDERS[direction][bidder];
      const partner = PARTNER[bidder];
      const orders: [answers: Action[], seats: Seat[], stakes: number][] = [
        [[NO, NO], [first, second], 1],
        [[DOUBLE, NO, NO], [first, bidder, partner], 2],
        [[DOUBLE, REDOUBLE], [first, bidder], 4],
        [[DOUBLE, NO, REDOUBLE], [first, bidder, partner], 4],
        [[NO, DOUBLE, NO, NO], [first, second, bidder, partner], 2],
        [[NO, DOUBLE, REDOUBLE], [first, second, bidder], 4],
        [[NO, DOUBLE, NO, REDOUBLE], [first, second, bidder, partner], 4],
      ];
      for (const [answers, seats, stakes] of orders) {
        let state = asked(bidder, 20, { direction });
        for (const [index, action] of answers.entries()) {
          const { stage, hands, undealt } = dealOf(state);
          expect(stage.name).toBe('doubling');
          expect(SEATS.map((seat) => hands[seat].length)).toEqual([4, 4, 4, 4]);
          expect(undealt).toHaveLength(16);
          // Exactly this seat, with exactly one question.
          expect(seatToAct(state)).toBe(seats[index]);
          const isDefender = [first, second].includes(seats[index] as Seat);
          expect(legalActions(state, seats[index] as Seat)).toEqual([isDefender ? DOUBLE : REDOUBLE, NO]);
          expect(() => applyAction(state, seats[index] as Seat, isDefender ? REDOUBLE : DOUBLE)).toThrow();
          state = act(state, seats[index] as Seat, action);
        }
        // As the dealer, South is left with the minimum bid (BID-5).
        const bid = bidder === 'south' ? 16 : 20;
        expect(playingOf(state)).toMatchObject({ bidder, bid, target: bid, trump: '♠', stakes });
        expect(SEATS.map((seat) => dealOf(state).hands[seat].length)).toEqual([8, 8, 8, 8]);
      }
    }
  },
);

test('SET-7: with doubling off, nobody is asked', () => {
  expect(playingOf(asked('east', 20, { doubling: false })).stakes).toBe(1);
});

test('DOUBLE-7: every answer is an event for everyone, and the cards follow the last one', () => {
  const start = asked('east');
  const steps: [Action, unknown[]][] = [
    [NO, [{ type: 'double-declined', seat: 'north' }]],
    [DOUBLE, [{ type: 'doubled', seat: 'south' }]],
    [NO, [{ type: 'redouble-declined', seat: 'east' }]],
    [REDOUBLE, [{ type: 'redoubled', seat: 'west' }, { type: 'cards-dealt' }]],
  ];
  let state = start;
  for (const [action, events] of steps) {
    const result = applyAction(state, seatToAct(state), action);
    if (!result.ok) throw new Error('Refused');
    expect(result.events).toEqual(events);
    state = result.state;
  }
});

test('BID-5, DOUBLE-1: a dealer who had to take the bid can be doubled', () => {
  const forced = asked('south', 16);
  expect(dealOf(forced).stage).toMatchObject({ name: 'doubling', bidder: 'south', bid: 16, turn: 'east' });
  const start = startDeal(newMatch({ ...DEFAULT_SETTINGS, doubling: true }, 'south'), WRITTEN_DECK);
  const passed = call(start, 'east pass', 'north pass', 'west pass');
  expect(dealOf(act(passed, 'south', { type: 'choose-trump', trump: 'joker' })).stage.name).toBe('doubling');
});

/** The complete deal in rules.md: East and West take 17, South and North 11. */
function written(bidder: Seat, bid: number, declare: boolean, answers: Action[], settings: Partial<Settings> = {}, gamePoints?: MatchState['gamePoints']) {
  const { state } = answer(asked(bidder, bid, settings, gamePoints), ...answers);
  const moves = WRITTEN_TRICKS.flatMap((trick, index) =>
    declare ? trick : [...trick.filter((text) => text !== 'east declare'), ...([1, 2, 3].includes(index) ? ['east decline'] : [])],
  );
  return move(state, ...moves);
}

test.each([
  ['EX-22', 20, 2, 20, 20, 0, 6, 2, null],
  ['EX-23', 20, 2, 20, 15, 0, 6, -2, null],
  ['EX-24', 20, 2, 20, 9, 0, 6, -2, null],
  ['EX-25', 20, 4, 20, 21, 0, 6, 4, null],
  ['EX-26', 20, 4, 20, 9, 0, 6, -4, null],
  ['EX-27', 20, 2, 16, 17, 0, 6, 2, null],
  ['EX-28', 20, 2, 20, 22, 5, 6, 6, 'east-west'],
  ['EX-29', 20, 4, 20, 19, 0, 3, -3, 'south-north'],
] as const)('%s: a bid of %i, worth %i', (_, bid, stakes, target, points, before, length, after, winner) => {
  // The worth comes from the points, and a real deal shows that it reaches the score.
  const worth = dealWorth(points, target, bid, stakes);
  expect(Math.min(Math.max(before + worth, -length), length)).toBe(after);
  const made = points >= target;
  const answers = stakes === 2 ? [DOUBLE, NO, NO] : [DOUBLE, REDOUBLE];
  // East and West take 17: enough for a bid of 17, not for one of 18.
  const end = written('east', made ? 17 : 18, false, answers, { matchLength: length }, { 'south-north': 1, 'east-west': before });
  expect(end.gamePoints).toEqual({ 'south-north': 1, 'east-west': after });
  expect(matchWinner(end)).toBe(winner);
  expect(finishedOf(end)).toMatchObject({ stakes, gamePoints: worth });
});

test('EX-27: a pair lowers the target, and the deal is worth no more', () => {
  const end = written('east', 20, true, [DOUBLE, NO, NO]);
  expect(finishedOf(end)).toMatchObject({ target: 16, gamePoints: 2, outcome: 'made' });
});

test('DOUBLE-4, DOUBLE-5: what every result is worth', () => {
  for (let points = 0; points <= 29; points++) {
    const made = points >= 20;
    expect(dealWorth(points, 20, 20, 1)).toBe(made ? 1 : points >= 10 ? -1 : -2);
    expect(dealWorth(points, 20, 20, 2)).toBe(made ? 2 : -2);
    expect(dealWorth(points, 20, 20, 4)).toBe(made ? 4 : -4);
  }
  // In a real deal: South and North take 11, less than half of 23.
  expect(written('north', 23, false, [NO, NO]).gamePoints).toEqual({ 'south-north': -2, 'east-west': 0 });
  expect(written('north', 23, false, [DOUBLE, NO, NO]).gamePoints).toEqual({ 'south-north': -2, 'east-west': 0 });
  expect(written('north', 23, false, [DOUBLE, REDOUBLE]).gamePoints).toEqual({ 'south-north': -4, 'east-west': 0 });
});

test('DOUBLE-6: a score stops at plus the match length', () => {
  for (const [before, length, after] of [[5, 6, 6], [3, 6, 6], [1, 6, 5], [0, 3, 3], [2, 3, 3]] as const) {
    const end = written('east', 17, false, [DOUBLE, REDOUBLE], { matchLength: length }, { 'south-north': 0, 'east-west': before });
    expect(end.gamePoints).toEqual({ 'south-north': 0, 'east-west': after });
  }
});

test('EX-30, DOUBLE-7: a cancelled deal does not count, and the next deal starts without a double', () => {
  const { state } = answer(asked('east'), DOUBLE, REDOUBLE);
  const cancelled = finishQuietly(state);
  expect(finishedOf(cancelled)).toMatchObject({ outcome: 'cancelled', gamePoints: 0, stakes: 4 });
  expect(cancelled.gamePoints).toEqual({ 'south-north': 0, 'east-west': 0 });
  for (const end of [cancelled, written('east', 17, false, [DOUBLE, NO, NO])]) {
    let next = startDeal(end, WRITTEN_DECK);
    next = call(next, `${seatToAct(next)} 28`);
    next = act(next, seatToAct(next), { type: 'choose-trump', trump: '♥' });
    expect(dealOf(next).stage).toMatchObject({ name: 'doubling', stakes: 1 });
    expect(playingOf(answer(next, NO, NO).state).stakes).toBe(1);
  }
});

test('INV-5, TRUMP-3, DOUBLE-1: whoever is asked learns neither trump nor a card to come', () => {
  const random = seededSource(18);
  for (let round = 0; round < 40; round++) {
    const fresh = newMatch({ ...DEFAULT_SETTINGS, doubling: true }, 'south');
    const dealt = call(startDeal(fresh, shuffle(DECK, random)), 'east 20', 'north pass', 'west pass', 'south pass');
    const views = TRUMPS.map((trump) => {
      const start = act(dealt, 'east', { type: 'choose-trump', trump });
      return [start, answer(start, NO).state, answer(start, DOUBLE).state, answer(start, DOUBLE, NO).state];
    });
    for (const states of views) {
      for (const [moment, state] of states.entries()) {
        for (const seat of ['south', 'north', 'west'] as const) {
          const view = viewFor(state, seat);
          expect(view).toEqual(viewFor(views[0]?.[moment] as MatchState, seat));
          expect(view).toEqual(viewFor(scrambleHidden(state, seat, random), seat));
        }
      }
    }
    // The bidder still knows it.
    expect(viewFor(views[4]?.[0] as MatchState, 'east').deal?.stage).toMatchObject({ trump: TRUMPS[4] });
  }
});
