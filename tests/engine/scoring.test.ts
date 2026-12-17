import { expect, test } from 'vitest';
import { DECK } from '../../src/engine/cards';
import { applyAction, legalActions, newMatch, startDeal } from '../../src/engine/match';
import { dealWorth, matchWinner } from '../../src/engine/scoring';
import { SEATS, type Seat } from '../../src/engine/seats';
import { DEFAULT_SETTINGS, type Settings } from '../../src/engine/settings';
import type { MatchState } from '../../src/engine/state';
import { pointsTaken } from '../../src/engine/tricks';
import {
  act,
  call,
  dealOf,
  finishAuction,
  finishedOf,
  finishQuietly,
  move,
  playingOf,
  WRITTEN_DECK,
  WRITTEN_TRICKS,
} from '../support/play';

interface Written {
  bidder: Seat;
  bid: number;
  declare: boolean;
  gamePoints?: MatchState['gamePoints'];
  matchLength?: Settings['matchLength'];
}

/**
 * The complete deal in rules.md, with another bidder or bid. The cards fall the
 * same way, so East and West always take 17 points, and South and North 11.
 */
function written({ bidder, bid, declare, gamePoints, matchLength = 6 }: Written): MatchState {
  const fresh = newMatch({ ...DEFAULT_SETTINGS, matchLength }, 'south');
  const start = startDeal({ ...fresh, gamePoints: gamePoints ?? fresh.gamePoints }, WRITTEN_DECK);
  const calls: string[] = [];
  for (const seat of ['east', 'north', 'west', 'south'] as const) {
    calls.push(seat === bidder ? `${seat} ${String(bid)}` : `${seat} pass`);
  }
  const chosen = act(call(start, ...calls), bidder, { type: 'choose-trump', trump: '♠' });
  return move(chosen, ...movesOfDeal(declare));
}

/**
 * East's team wins tricks 2, 3 and 4 while East holds the pair, so an East who
 * does not declare is offered the choice after each of them (PAIR-3).
 */
const movesOfDeal = (declare: boolean) =>
  declare
    ? WRITTEN_TRICKS.flat()
    : WRITTEN_TRICKS.flatMap((trick, index) => [
        ...trick.filter((text) => text !== 'east declare'),
        ...([1, 2, 3].includes(index) ? ['east decline'] : []),
      ]);

test('EX-13: the complete deal plays out as written', () => {
  let state = startDeal(newMatch(DEFAULT_SETTINGS, 'south'), WRITTEN_DECK);
  state = call(
    state,
    'east 16',
    'north 17',
    'west pass',
    'south 19',
    'east 20',
    'north pass',
    'south pass',
  );
  state = act(state, 'east', { type: 'choose-trump', trump: '♠' });

  const expected: [Seat, number][] = [
    ['south', 3],
    ['west', 4],
    ['west', 7],
    ['east', 4],
    ['north', 1],
    ['north', 7],
    ['east', 2],
    ['east', 0],
  ];
  const won: [Seat, number][] = [];
  const scored: unknown[] = [];
  for (const text of WRITTEN_TRICKS.flat()) {
    if (text === 'east declare') expect(playingOf(state).target).toBe(20);
    const [seat, what] = text.split(' ') as [Seat, '8♥' | 'ask' | 'declare'];
    const result = applyAction(
      state,
      seat,
      what === 'ask'
        ? { type: 'ask-for-trump' }
        : what === 'declare'
          ? { type: 'declare-pair' }
          : { type: 'play', card: what },
    );
    if (!result.ok) throw new Error(`${text} was refused`);
    state = result.state;
    if (text === 'east declare') expect(playingOf(state).target).toBe(16);
    for (const event of result.events) {
      if (event.type === 'trick-won') won.push([event.seat, event.points]);
      if (event.type === 'deal-scored') scored.push(event);
    }
  }

  expect(won).toEqual(expected);
  expect(pointsTaken(finishedOf(state).tricks, DEFAULT_SETTINGS)).toEqual({
    'south-north': 11,
    'east-west': 17,
  });
  expect(scored).toEqual([
    { type: 'deal-scored', team: 'east-west', made: true, points: 17, target: 16, gamePoints: 1 },
  ]);
  expect(finishedOf(state).outcome).toBe('made');
  expect(state.gamePoints).toEqual({ 'south-north': 0, 'east-west': 1 });

  // "Without the pair they would have lost 1."
  const without = written({ bidder: 'east', bid: 20, declare: false });
  expect(without.gamePoints).toEqual({ 'south-north': 0, 'east-west': -1 });
});

test('SCORE-1: play goes on after the result is certain', () => {
  const start = startDeal(newMatch(DEFAULT_SETTINGS, 'south'), WRITTEN_DECK);
  const chosen = act(call(start, 'east 28'), 'east', { type: 'choose-trump', trump: '♠' });
  // Losing the first trick already makes 28 impossible.
  const moves = movesOfDeal(false);
  let state = move(chosen, ...moves.slice(0, 4));
  for (const text of moves.slice(4)) {
    expect(dealOf(state).stage.name).toBe('playing');
    state = move(state, text);
  }
  expect(finishedOf(state).tricks).toHaveLength(8);
  expect(finishedOf(state).outcome).toBe('failed');
});

test('SCORE-2: a deal where trump was never revealed is cancelled without score', () => {
  const gamePoints = { 'south-north': 2, 'east-west': -3 };
  const fresh = { ...newMatch(DEFAULT_SETTINGS, 'south'), gamePoints };
  const end = finishQuietly(finishAuction(startDeal(fresh, WRITTEN_DECK)));
  expect(finishedOf(end).trumpRevealed).toBe(false);
  expect(finishedOf(end).outcome).toBe('cancelled');
  expect(end.gamePoints).toEqual(gamePoints);
});

test.each([
  ['equal to the target', 17, false, 'made', 1],
  ['one below the target', 18, false, 'failed', -1],
  ['equal after a pair', 21, true, 'made', 1],
  ['one below after a pair', 22, true, 'failed', -1],
] as const)('SCORE-3: 17 points, %s', (_, bid, declare, outcome, change) => {
  const end = written({ bidder: 'west', bid, declare });
  expect(finishedOf(end).outcome).toBe(outcome);
  expect(end.gamePoints['east-west']).toBe(change);
});

test.each([
  ['EX-14', 20, 20, 10, -1],
  ['EX-15', 20, 20, 9, -2],
  ['EX-16', 17, 17, 8, -2],
  ['EX-17', 20, 16, 9, -2],
  ['EX-18', 18, 22, 10, -1],
] as const)('%s: bid %i, target %i and %i points change the score by %i', (_, bid, target, points, worth) => {
  expect(dealWorth(points, target, bid, 1)).toBe(worth);
});

test('SCORE-5: less than half of the bid loses 2', () => {
  // South and North take 11 points.
  const half = written({ bidder: 'north', bid: 22, declare: false });
  expect(finishedOf(half)).toMatchObject({ outcome: 'failed', gamePoints: -1 });
  expect(half.gamePoints).toEqual({ 'south-north': -1, 'east-west': 0 });
  const less = written({ bidder: 'north', bid: 23, declare: false });
  expect(finishedOf(less)).toMatchObject({ outcome: 'failed', gamePoints: -2 });
  expect(less.gamePoints).toEqual({ 'south-north': -2, 'east-west': 0 });
  // East's pair raises the target to 26, but half of the bid still counts.
  const raised = written({ bidder: 'north', bid: 22, declare: true });
  expect(finishedOf(raised)).toMatchObject({ target: 26, gamePoints: -1 });
});

test('SCORE-6: a team at -5 that loses 2 stops at -6 and loses the match', () => {
  const from = (points: number) =>
    written({
      bidder: 'north',
      bid: 23,
      declare: false,
      gamePoints: { 'south-north': points, 'east-west': 0 },
    });
  expect(from(-5).gamePoints['south-north']).toBe(-6);
  expect(matchWinner(from(-5))).toBe('east-west');
  expect(from(-4).gamePoints['south-north']).toBe(-6);
  expect(from(-3).gamePoints['south-north']).toBe(-5);
});

test('SCORE-4: the defenders’ game points never change', () => {
  const gamePoints = { 'south-north': 3, 'east-west': -2 };
  const made = written({ bidder: 'east', bid: 17, declare: false, gamePoints });
  expect(made.gamePoints).toEqual({ 'south-north': 3, 'east-west': -1 });
  const failed = written({ bidder: 'east', bid: 25, declare: false, gamePoints });
  expect(failed.gamePoints).toEqual({ 'south-north': 3, 'east-west': -3 });
  const northFails = written({ bidder: 'north', bid: 16, declare: false, gamePoints });
  expect(northFails.gamePoints).toEqual({ 'south-north': 2, 'east-west': -2 });
});

test('DEAL-2: the next player deals after a scored deal', () => {
  const end = written({ bidder: 'east', bid: 20, declare: true });
  expect(end.dealer).toBe('south');
  const next = startDeal(end, DECK);
  expect(next.dealer).toBe('east');
  expect(dealOf(next).stage).toMatchObject({ name: 'auction', turn: 'north' });
  expect(next.gamePoints).toEqual(end.gamePoints);
});

test.each(['counter-clockwise', 'clockwise'] as const)(
  'DEAL-2: the same player deals again after a cancelled deal (%s)',
  (direction) => {
    const settings: Settings = { ...DEFAULT_SETTINGS, direction };
    const end = finishQuietly(finishAuction(startDeal(newMatch(settings, 'west'), WRITTEN_DECK)));
    expect(finishedOf(end).outcome).toBe('cancelled');
    expect(startDeal(end, DECK).dealer).toBe('west');
    // Had it been scored, the next player in the direction of play would deal.
    const { stage, ...cards } = dealOf(end);
    const scored = { ...end, deal: { ...cards, stage: { ...stage, outcome: 'made' } } } as MatchState;
    expect(startDeal(scored, DECK).dealer).toBe(direction === 'clockwise' ? 'north' : 'south');
  },
);

test('a deal cannot start before the last one is finished', () => {
  const start = startDeal(newMatch(DEFAULT_SETTINGS, 'south'), WRITTEN_DECK);
  expect(() => startDeal(start, DECK)).toThrow('not finished');
  expect(() => startDeal(finishAuction(start), DECK)).toThrow('not finished');
});

test('MATCH-1: both teams start at 0', () => {
  const { gamePoints } = newMatch(DEFAULT_SETTINGS, 'south');
  expect(gamePoints).toEqual({ 'south-north': 0, 'east-west': 0 });
  expect(matchWinner(newMatch(DEFAULT_SETTINGS, 'south'))).toBeNull();
});

test('MATCH-2: a team that reaches +6 wins, and not before', () => {
  const from = (points: number) =>
    written({
      bidder: 'east',
      bid: 17,
      declare: false,
      gamePoints: { 'south-north': 5, 'east-west': points },
    });
  expect(from(4).gamePoints['east-west']).toBe(5);
  expect(matchWinner(from(4))).toBeNull();
  expect(from(5).gamePoints['east-west']).toBe(6);
  expect(matchWinner(from(5))).toBe('east-west');
  expect(matchWinner({ gamePoints: { 'south-north': 6, 'east-west': 0 }, settings: DEFAULT_SETTINGS })).toBe('south-north');
});

test('MATCH-3: a team that reaches -6 loses, and not before', () => {
  const from = (points: number) =>
    written({
      bidder: 'north',
      bid: 16,
      declare: false,
      gamePoints: { 'south-north': points, 'east-west': -5 },
    });
  expect(matchWinner(from(-4))).toBeNull();
  expect(from(-5).gamePoints['south-north']).toBe(-6);
  expect(matchWinner(from(-5))).toBe('east-west');
  expect(matchWinner({ gamePoints: { 'south-north': 0, 'east-west': -6 }, settings: DEFAULT_SETTINGS })).toBe('south-north');
});

test.each([3, 6] as const)('SET-5, MATCH-2, MATCH-3, SCORE-6: a match to %i ends exactly there', (matchLength) => {
  const after = (bidder: Seat, bid: number, own: number) =>
    written({
      bidder,
      bid,
      declare: false,
      matchLength,
      gamePoints:
        bidder === 'east' ? { 'south-north': 0, 'east-west': own } : { 'south-north': own, 'east-west': 0 },
    });
  // East makes 17 and gains 1.
  expect(matchWinner(after('east', 17, matchLength - 2))).toBeNull();
  expect(after('east', 17, matchLength - 1).gamePoints['east-west']).toBe(matchLength);
  expect(matchWinner(after('east', 17, matchLength - 1))).toBe('east-west');
  // North misses 16 and loses 1.
  expect(matchWinner(after('north', 16, 2 - matchLength))).toBeNull();
  expect(after('north', 16, 1 - matchLength).gamePoints['south-north']).toBe(-matchLength);
  expect(matchWinner(after('north', 16, 1 - matchLength))).toBe('east-west');
  // North misses 23 by far and loses 2, but not below the match length.
  expect(after('north', 23, 1 - matchLength).gamePoints['south-north']).toBe(-matchLength);
  expect(matchWinner(after('north', 23, 1 - matchLength))).toBe('east-west');
});

test('MATCH-4: the match ends at once, and nothing more can happen', () => {
  const fresh = newMatch(DEFAULT_SETTINGS, 'south');
  const start = startDeal(
    { ...fresh, gamePoints: { 'south-north': 0, 'east-west': 5 } },
    WRITTEN_DECK,
  );
  const chosen = act(call(start, 'east 28'), 'east', { type: 'choose-trump', trump: '♠' });
  const stage = { ...playingOf(chosen), bid: 17, target: 17 };
  const lowBid: MatchState = { ...chosen, deal: { ...dealOf(chosen), stage } };
  const beforeLast = move(lowBid, ...movesOfDeal(false).slice(0, -1));
  const last = applyAction(beforeLast, 'south', { type: 'play', card: 'Q♦' });
  if (!last.ok) throw new Error('refused');
  expect(last.events.at(-1)).toEqual({ type: 'match-won', team: 'east-west' });
  for (const seat of SEATS) expect(legalActions(last.state, seat)).toEqual([]);
  expect(() => startDeal(last.state, DECK)).toThrow('The match is over');
});
