import { expect, test } from 'vitest';
import { sixesFor } from '../../src/ui/sixes';

const uncovered = (gamePoints: number) =>
  sixesFor('south-north', gamePoints).map((six) => six.uncovered);

test('MATCH-5: one symbol is uncovered for each game point, red for plus and black for minus', () => {
  expect(uncovered(0)).toEqual([0, 0]);
  for (let points = 1; points <= 6; points++) {
    expect(uncovered(points)).toEqual([points, 0]);
    expect(uncovered(-points)).toEqual([0, points]);
  }
});

test('MATCH-6: South and North have 6♥ and 6♠, East and West have 6♦ and 6♣', () => {
  expect(sixesFor('south-north', 0).map((six) => six.suit)).toEqual(['♥', '♠']);
  expect(sixesFor('east-west', 0).map((six) => six.suit)).toEqual(['♦', '♣']);
});
