import { expect, test } from 'vitest';
import { DECK } from '../../src/engine/cards';
import { SEATS } from '../../src/engine/seats';
import { cryptoSource, randomBelow, type RandomSource } from '../../src/match/random';
import { chooseFirstDealer, shuffle } from '../../src/match/shuffle';
import { deepFreeze } from '../support/freeze';
import { seededSource } from '../support/seeded';

/** Supplies these values in order, and fails if asked for more. */
function scripted(...values: number[]): RandomSource {
  const rest = [...values];
  return () => {
    const value = rest.shift();
    if (value === undefined) throw new Error('The script has no more values');
    return value;
  };
}

test('DEAL-3: a value that would cause rounding bias is discarded', () => {
  // 2^32 = 3 * 1431655765 + 1, so with a limit of 3 only the very last value is unusable.
  const last = 2 ** 32 - 1;
  expect(randomBelow(3, scripted(last - 1))).toBe(2);
  expect(randomBelow(3, scripted(last, 1))).toBe(1);
  expect(randomBelow(3, scripted(last, last, 2))).toBe(2);
  // 2^32 divides evenly by 4, so nothing is discarded.
  expect(randomBelow(4, scripted(last))).toBe(3);
});

test('DEAL-3: the shuffle itself discards such a value', () => {
  const last = 2 ** 32 - 1;
  const cards = ['a', 'b', 'c'];
  expect(shuffle(cards, scripted(last, 1, 0, 0))).toEqual(shuffle(cards, scripted(1, 0, 0)));
});

test('DEAL-3: every card is equally likely in every position', () => {
  const random = seededSource(29);
  const shuffles = 32_000;
  const size = DECK.length;
  const counts = new Map<string, number>();
  for (let i = 0; i < shuffles; i++) {
    shuffle(DECK, random).forEach((card, position) => {
      const key = `${card} at ${String(position)}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });
  }

  const expected = shuffles / size;
  let sum = 0;
  for (const card of DECK) {
    for (let position = 0; position < size; position++) {
      const count = counts.get(`${card} at ${String(position)}`) ?? 0;
      sum += (count - expected) ** 2 / expected;
    }
  }
  // Every card and every position appears once per shuffle, so the scaled sum follows
  // a chi-square distribution with 31 * 31 = 961 degrees of freedom. A fair shuffle
  // stays below 1100 about 999 times in 1000.
  const chiSquare = (sum * (size - 1)) / size;
  expect(chiSquare).toBeLessThan(1100);
});

test('a seeded shuffle repeats exactly, and another seed differs', () => {
  expect(shuffle(DECK, seededSource(7))).toEqual(shuffle(DECK, seededSource(7)));
  expect(shuffle(DECK, seededSource(7))).not.toEqual(shuffle(DECK, seededSource(8)));
});

test('a shuffle keeps the same cards and leaves the original deck unchanged', () => {
  const deck = deepFreeze([...DECK]);
  const shuffled = shuffle(deck, cryptoSource);
  expect(deck).toEqual(DECK);
  expect([...shuffled].sort()).toEqual([...DECK].sort());
});

test('DEAL-1: every seat is equally likely to deal first', () => {
  expect(new Set([0, 1, 2, 3].map((value) => chooseFirstDealer(scripted(value))))).toEqual(
    new Set(SEATS),
  );
  const random = seededSource(29);
  const counts = { south: 0, east: 0, north: 0, west: 0 };
  for (let i = 0; i < 4000; i++) counts[chooseFirstDealer(random)]++;
  // The standard deviation is about 27, so 110 is four of them.
  for (const seat of SEATS) expect(Math.abs(counts[seat] - 1000)).toBeLessThan(110);
});
