import { expect, test } from 'vitest';
import { nextSeat, SEATS, teamOf, type Direction, type Seat } from '../../src/engine/seats';
import { DEFAULT_SETTINGS, maximumBid } from '../../src/engine/settings';

test('TABLE-1: South and North are one team, East and West the other', () => {
  expect(new Set(SEATS)).toEqual(new Set(['south', 'east', 'north', 'west']));
  expect(teamOf('south')).toBe(teamOf('north'));
  expect(teamOf('east')).toBe(teamOf('west'));
  expect(teamOf('south')).not.toBe(teamOf('east'));
});

test.each<[Direction, Seat[]]>([
  ['counter-clockwise', ['south', 'east', 'north', 'west', 'south']],
  ['clockwise', ['south', 'west', 'north', 'east', 'south']],
])('TABLE-2: %s play goes %j', (direction, expected) => {
  const order: Seat[] = ['south'];
  let seat: Seat = 'south';
  for (let turn = 0; turn < 4; turn++) {
    seat = nextSeat(seat, direction);
    order.push(seat);
  }
  expect(order).toEqual(expected);
});

test('SET-1: the minimum bid is 16 by default', () => {
  expect(DEFAULT_SETTINGS.minimumBid).toBe(16);
});

test('SET-2: the direction is counter-clockwise by default', () => {
  expect(DEFAULT_SETTINGS.direction).toBe('counter-clockwise');
});

test('SET-3: the last-trick point is off by default', () => {
  expect(DEFAULT_SETTINGS.lastTrickPoint).toBe(false);
});

test('SET-4: the maximum bid is 28, or 29 with the last-trick point', () => {
  expect(maximumBid({ ...DEFAULT_SETTINGS, lastTrickPoint: false })).toBe(28);
  expect(maximumBid({ ...DEFAULT_SETTINGS, lastTrickPoint: true })).toBe(29);
});
