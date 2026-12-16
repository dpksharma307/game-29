import { expect, test } from 'vitest';
import { applyAction, legalActions, startDeal, newMatch } from '../../src/engine/match';
import type { Seat } from '../../src/engine/seats';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { MatchState } from '../../src/engine/state';
import { pointsTaken } from '../../src/engine/tricks';
import {
  call,
  act,
  dealOf,
  finishAuction,
  finishedOf,
  move,
  playingOf,
  position,
  seatToAct,
  WRITTEN_DECK,
  WRITTEN_TRICKS,
} from '../support/play';

const playable = (state: MatchState, seat: Seat) =>
  legalActions(state, seat).flatMap((action) => (action.type === 'play' ? [action.card] : []));

const mayAsk = (state: MatchState, seat: Seat) =>
  legalActions(state, seat).some((action) => action.type === 'ask-for-trump');

const lastWinner = (state: MatchState) => playingOf(state).tricks.at(-1)?.winner;

const points = (state: MatchState) => pointsTaken(playingOf(state).tricks, state.settings);

test.each([
  ['counter-clockwise', 'east'],
  ['clockwise', 'west'],
] as const)('PLAY-1: %s, with South dealing, %s leads the first trick', (direction, leader) => {
  const start = startDeal(newMatch({ ...DEFAULT_SETTINGS, direction }, 'south'), WRITTEN_DECK);
  expect(seatToAct(finishAuction(start))).toBe(leader);
});

test('PLAY-1: the winner of each trick leads the next', () => {
  const state = move(
    position({
      trump: '♠',
      hands: { south: '7♥ 7♦', east: '8♥ 8♦', north: 'J♥ Q♦', west: 'Q♥ K♦' },
    }),
    'south 7♥',
    'east 8♥',
    'north J♥',
    'west Q♥',
  );
  expect(seatToAct(state)).toBe('north');
  expect(playingOf(move(state, 'north Q♦', 'west K♦', 'south 7♦', 'east 8♦')).turn).toBe('west');
});

test('PLAY-2: the leader may play any card, even hidden trump by the bidder', () => {
  const state = position({ trump: '♠', hands: { south: '7♥ J♠ 9♣', east: '8♥' } });
  expect(playingOf(state).bidder).toBe('south');
  expect(playable(state, 'south')).toEqual(['7♥', 'J♠', '9♣']);
  // Leading trump does not reveal it or give it power.
  const led = move(state, 'south J♠');
  expect(playingOf(led).trumpRevealed).toBe(false);
  expect(playingOf(led).trick[0]?.trumpPower).toBe(false);
});

test('PLAY-3: a player must follow the suit led if they can', () => {
  const state = move(position({ trump: '♠', hands: { south: '7♥', east: '8♥ K♥ J♠ 9♣' } }), 'south 7♥');
  expect(playable(state, 'east')).toEqual(['8♥', 'K♥']);
});

test('PLAY-3: following suit comes first even when trump is revealed', () => {
  const start = position({
    trump: '♠',
    hands: { south: '7♥', east: '8♥ J♠' },
    stage: { trumpRevealed: true },
  });
  expect(playable(move(start, 'south 7♥'), 'east')).toEqual(['8♥']);
});

test('PLAY-4: a void player may play anything, and need not beat a trump', () => {
  const start = position({
    trump: '♠',
    hands: { south: '7♥', east: '8♠', north: 'J♠ 7♠ 9♣ 7♦' },
    stage: { trumpRevealed: true },
  });
  const state = move(start, 'south 7♥', 'east 8♠');
  expect(playable(state, 'north')).toEqual(['J♠', '7♠', '9♣', '7♦']);
});

test('PLAY-5: each player plays one card, and the trick ends after four', () => {
  const start = position({
    trump: '♠',
    hands: { south: '7♥ 7♦', east: '8♥ 8♦', north: 'J♥ Q♦', west: 'Q♥ K♦' },
  });
  let state = start;
  const order: Seat[] = [];
  for (const next of ['south 7♥', 'east 8♥', 'north J♥', 'west Q♥']) {
    expect(playingOf(state).tricks).toHaveLength(0);
    order.push(seatToAct(state));
    state = move(state, next);
  }
  expect(order).toEqual(['south', 'east', 'north', 'west']);
  expect(playingOf(state).trick).toEqual([]);
  expect(playingOf(state).tricks).toHaveLength(1);
  expect(Object.values(dealOf(state).hands).map((hand) => hand.length)).toEqual([1, 1, 1, 1]);
});

test('REVEAL-1: only a void player may ask, on their turn, while trump is hidden', () => {
  const hands = { south: '7♥', east: '7♠ 9♣', north: '8♥ J♠', west: '7♦' };
  const start = position({ trump: '♠', hands });
  expect(mayAsk(start, 'south')).toBe(false); // leading
  const led = move(start, 'south 7♥');
  expect(mayAsk(led, 'east')).toBe(true);
  expect(mayAsk(led, 'west')).toBe(false); // void, but not their turn
  // Asking is optional: every card is still allowed without it.
  expect(playable(led, 'east')).toEqual(['7♠', '9♣']);
  expect(mayAsk(move(led, 'east 9♣'), 'north')).toBe(false); // can follow

  const revealed = move(position({ trump: '♠', hands, stage: { trumpRevealed: true } }), 'south 7♥');
  expect(mayAsk(revealed, 'east')).toBe(false);
  expect(() => applyAction(revealed, 'east', { type: 'ask-for-trump' })).toThrow('already');
});

test('REVEAL-2: asking shows the suit to everyone and lasts for the rest of the deal', () => {
  const start = move(
    position({
      trump: '♠',
      hands: { south: '7♥ 8♦', east: '7♠ 7♦', north: '8♥ 9♦', west: 'Q♥ 8♣' },
    }),
    'south 7♥',
  );
  const asked = applyAction(start, 'east', { type: 'ask-for-trump' });
  if (!asked.ok) throw new Error('refused');
  expect(asked.events).toEqual([{ type: 'trump-revealed', seat: 'east', trump: '♠' }]);
  expect(playingOf(asked.state).trumpRevealed).toBe(true);
  expect(seatToAct(asked.state)).toBe('east');
  // It cannot be taken back, and it is still revealed in the next trick.
  expect(legalActions(asked.state, 'east')).toEqual([{ type: 'play', card: '7♠' }]);
  const next = move(asked.state, 'east 7♠', 'north 8♥', 'west Q♥', 'east 7♦', 'north 9♦');
  expect(playingOf(next).trumpRevealed).toBe(true);
  expect(mayAsk(next, 'west')).toBe(false);
});

test('REVEAL-3: after asking, a player must play a trump if they hold one', () => {
  const asked = move(
    position({ trump: '♠', hands: { south: '7♥', east: '7♠ 9♣ J♠ 8♦' } }),
    'south 7♥',
    'east ask',
  );
  expect(playable(asked, 'east')).toEqual(['7♠', 'J♠']);
});

test('REVEAL-3: after asking, a player with no trump may play any card', () => {
  const asked = move(
    position({ trump: '♠', hands: { south: '7♥', east: '9♣ 8♦' } }),
    'south 7♥',
    'east ask',
  );
  expect(playable(asked, 'east')).toEqual(['9♣', '8♦']);
});

test('REVEAL-3: the duty is only for the player who asked, and only for that card', () => {
  const asked = move(
    position({
      trump: '♠',
      hands: { south: '7♥ 8♥', east: '7♠ 9♣ 9♠', north: '8♠ 8♦', west: 'Q♥ K♥' },
    }),
    'south 7♥',
    'east ask',
    'east 7♠',
  );
  expect(playable(asked, 'north')).toEqual(['8♠', '8♦']);
  const eastLeads = move(asked, 'north 8♦', 'west Q♥');
  expect(playable(eastLeads, 'east')).toEqual(['9♣', '9♠']);
});

test('REVEAL-4: a void bidder may ask and must then play trump, or may discard quietly', () => {
  const state = move(
    position({
      trump: '♠',
      hands: { south: '7♥', east: '7♠ 9♣' },
      stage: { bidder: 'east' },
    }),
    'south 7♥',
  );
  expect(legalActions(state, 'east')).toEqual([
    { type: 'ask-for-trump' },
    { type: 'play', card: '7♠' },
    { type: 'play', card: '9♣' },
  ]);
  expect(playable(move(state, 'east ask'), 'east')).toEqual(['7♠']);
  const quiet = move(state, 'east 7♠');
  expect(playingOf(quiet).trumpRevealed).toBe(false);
  expect(playingOf(quiet).trick[1]?.trumpPower).toBe(false);
});

test('TRICK-1: a trump played before the request never gains power', () => {
  const state = move(
    position({
      trump: '♠',
      hands: { south: 'A♥', east: 'J♠', north: '7♠', west: '8♥' },
    }),
    'south A♥',
    'east J♠',
    'north ask',
    'north 7♠',
  );
  expect(playingOf(state).trick.map((played) => played.trumpPower)).toEqual([false, false, true]);
});

test('TRICK-2: the highest trump wins, wherever it is in the trick', () => {
  const start = position({
    trump: '♠',
    hands: { south: 'J♥', east: 'A♠', north: '9♠', west: '10♠' },
    stage: { trumpRevealed: true },
  });
  expect(lastWinner(move(start, 'south J♥', 'east A♠', 'north 9♠', 'west 10♠'))).toBe('north');
});

test('TRICK-3: without a trump, the highest card of the suit led wins', () => {
  const start = position({
    trump: '♠',
    hands: { south: '8♥', east: 'J♦', north: 'K♥', west: '9♣' },
    stage: { trumpRevealed: true },
  });
  expect(lastWinner(move(start, 'south 8♥', 'east J♦', 'north K♥', 'west 9♣'))).toBe('north');
});

test('TRICK-4: the winning team collects the points of all four cards', () => {
  const start = position({
    trump: '♠',
    hands: { south: 'J♥', east: '9♥', north: 'A♦', west: 'J♣' },
  });
  const result = move(start, 'south J♥', 'east 9♥', 'north A♦');
  expect(points(result)).toEqual({ 'south-north': 0, 'east-west': 0 });
  const last = applyAction(result, 'west', { type: 'play', card: 'J♣' });
  if (!last.ok) throw new Error('refused');
  expect(points(last.state)).toEqual({ 'south-north': 9, 'east-west': 0 });
  expect(last.events).toContainEqual({ type: 'trick-won', seat: 'south', points: 9 });
});

function writtenDeal(lastTrickPoint: boolean) {
  const start = startDeal(newMatch({ ...DEFAULT_SETTINGS, lastTrickPoint }, 'south'), WRITTEN_DECK);
  const auction = call(start, 'east 20', 'north pass', 'west pass', 'south pass');
  return act(auction, 'east', { type: 'choose-trump', trump: '♠' });
}

test.each([
  [false, 17, 0],
  [true, 18, 1],
])('TRICK-5: with the last-trick point %s, East and West take %i', (on, total, lastPoints) => {
  const before = move(writtenDeal(on), ...WRITTEN_TRICKS.slice(0, 7).flat());
  expect(points(before)).toEqual({ 'south-north': 11, 'east-west': 17 });
  const beforeLastCard = move(before, ...(WRITTEN_TRICKS[7] ?? []).slice(0, 3));
  const end = applyAction(beforeLastCard, 'south', { type: 'play', card: 'Q♦' });
  if (!end.ok) throw new Error('refused');
  expect(end.events).toContainEqual({ type: 'trick-won', seat: 'east', points: lastPoints });
  expect(pointsTaken(finishedOf(end.state).tricks, end.state.settings)).toEqual({
    'south-north': 11,
    'east-west': total,
  });
});

test('a card the player does not hold is an error', () => {
  const state = position({ trump: '♠', hands: { south: '7♥' } });
  expect(() => applyAction(state, 'south', { type: 'play', card: 'J♥' })).toThrow('does not hold');
});
