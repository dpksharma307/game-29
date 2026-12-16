import { expect, test } from 'vitest';
import { DECK, pointsOf, ranksAbove, suitOf, type Card } from '../../src/engine/cards';

test('CARD-1: the deck has 32 different cards, 7 to A in each suit', () => {
  expect(DECK).toHaveLength(32);
  const expected = ['♠', '♥', '♦', '♣'].flatMap((suit) =>
    ['7', '8', '9', '10', 'J', 'Q', 'K', 'A'].map((rank) => `${rank}${suit}`),
  );
  expect(new Set<string>(DECK)).toEqual(new Set(expected));
  expect(DECK.filter((card) => suitOf(card) === '♥')).toHaveLength(8);
});

test.each(['♠', '♥', '♦', '♣'] as const)(
  'CARD-2: in %s the rank from high to low is J, 9, A, 10, K, Q, 8, 7',
  (suit) => {
    const highToLow = (['J', '9', 'A', '10', 'K', 'Q', '8', '7'] as const).map(
      (rank): Card => `${rank}${suit}`,
    );
    highToLow.forEach((a, i) => {
      highToLow.forEach((b, j) => {
        expect(ranksAbove(a, b), `${a} above ${b}`).toBe(i < j);
      });
    });
  },
);

test.each(['♠', '♥', '♦', '♣'] as const)(
  'CARD-3: in %s J is worth 3, 9 is 2, A and 10 are 1, the rest 0',
  (suit) => {
    const points = (['J', '9', 'A', '10', 'K', 'Q', '8', '7'] as const).map((rank) =>
      pointsOf(`${rank}${suit}`),
    );
    expect(points).toEqual([3, 2, 1, 1, 0, 0, 0, 0]);
  },
);

test('CARD-3: the deck totals 28 points', () => {
  expect(DECK.reduce((total, card) => total + pointsOf(card), 0)).toBe(28);
});
