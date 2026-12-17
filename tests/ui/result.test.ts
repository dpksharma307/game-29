import { expect, test } from 'vitest';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { FinishedView } from '../../src/engine/view';
import { resultText } from '../../src/ui/text';

const finished = (changes: Partial<FinishedView>): FinishedView => ({
  name: 'finished',
  bidder: 'east',
  bid: 20,
  stakes: 1,
  target: 20,
  trump: '♠',
  trumpRevealed: true,
  pairDeclaredBy: null,
  tricks: [],
  points: { 'south-north': 7, 'east-west': 21 },
  outcome: 'made',
  gamePoints: 1,
  ...changes,
});

const textOf = (changes: Partial<FinishedView>, lastTrickPoint = false) =>
  resultText({ ...DEFAULT_SETTINGS, lastTrickPoint }, finished(changes), { seat: 'south' });

test('a result explains the score, and names the team it belongs to', () => {
  expect(textOf({})).toBe(
    'East and West needed 20 and took 21 points, so they gain 1 game point. You and North took 7.',
  );
  expect(textOf({ bidder: 'south', outcome: 'failed', gamePoints: -2 })).toBe(
    'You and North needed 20 and took 7 points. That is less than half of their bid of 20, so they lose 2 game points. East and West took 21.',
  );
  expect(
    textOf({ points: { 'south-north': 10, 'east-west': 18 }, outcome: 'failed', gamePoints: -1 }),
  ).toContain('took 18 points, so they lose 1 game point.');
});

test('a result mentions the last-trick point and what a pair changed', () => {
  expect(textOf({}, true)).toContain('The last trick counted 1 extra.');
  expect(textOf({})).not.toContain('last trick');
  expect(textOf({ pairDeclaredBy: 'west', target: 16 })).toContain(
    'West declared a pair, which changed the target from 20 to 16.',
  );
  expect(textOf({ pairDeclaredBy: 'south', bid: 28, target: 28 })).toContain(
    'You declared a pair, but the target was already at its limit.',
  );
});

test('a cancelled deal says why', () => {
  expect(textOf({ outcome: 'cancelled', gamePoints: 0 })).toContain('Nobody asked for trump');
});
