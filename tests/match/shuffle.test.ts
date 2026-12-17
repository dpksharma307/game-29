import { expect, test } from 'vitest';
import { DECK, pointsOf } from '../../src/engine/cards';
import { isDealable } from '../../src/engine/match';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import { MatchRunner } from '../../src/match/runner';
import { nextSeat, SEATS } from '../../src/engine/seats';
import { cryptoSource, randomBelow, type RandomSource } from '../../src/match/random';
import { chooseFirstDealer, dealDeck, shuffle } from '../../src/match/shuffle';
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

test('DEAL-6: with a scripted source, the first shuffle is thrown away and the second dealt', () => {
  // Taking the last card left each time deals the deck in reverse: 7♣ 8♣ Q♣ K♣ first, no points.
  const last = Array.from({ length: 32 }, (_, index) => 31 - index);
  const first = Array.from({ length: 32 }, () => 0);
  expect(isDealable(shuffle(DECK, scripted(...last)))).toBe(false);
  expect(dealDeck(scripted(...last, ...first))).toEqual(DECK);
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

test('DEAL-6: a shuffle without points for the first player is thrown away, and the next one dealt', () => {
  const seeded = seededSource(6);
  let used = 0;
  const random: RandomSource = () => {
    used++;
    return seeded();
  };
  let refused = 0;
  for (let deal = 0; deal < 4000; deal++) {
    const before = used;
    const deck = dealDeck(random);
    expect(isDealable(deck)).toBe(true);
    if (used - before > 32) refused++;
  }
  // About one shuffle in twenty is thrown away: 16 of 32 cards are worth nothing.
  expect(refused).toBeGreaterThan(100);
  expect(refused).toBeLessThan(320);
});

test('DEAL-3, DEAL-6: among the decks dealt, every card is equally likely in every allowed way', () => {
  const random = seededSource(22);
  const deals = 20_000;
  const valuable = DECK.filter((card) => pointsOf(card) > 0);
  const worthless = DECK.filter((card) => pointsOf(card) === 0);
  const firstCounts = new Map<string, number>();
  const laterCounts = new Map<string, number>();
  for (let i = 0; i < deals; i++) {
    const deck = dealDeck(random);
    deck.slice(0, 4).forEach((card) => firstCounts.set(card, (firstCounts.get(card) ?? 0) + 1));
    deck.slice(4).forEach((card, position) => {
      const key = `${card} at ${String(position)}`;
      laterCounts.set(key, (laterCounts.get(key) ?? 0) + 1);
    });
  }
  // In the first four, all point cards are equally likely, and so are all others.
  const spread = (group: readonly string[]) => {
    const counts = group.map((card) => firstCounts.get(card) ?? 0);
    return (Math.max(...counts) - Math.min(...counts)) / (counts.reduce((a, b) => a + b) / counts.length);
  };
  expect(spread(valuable)).toBeLessThan(0.1);
  expect(spread(worthless)).toBeLessThan(0.15);
  // After them, each card is as likely in one position as in another.
  for (const card of DECK) {
    const counts = Array.from({ length: 28 }, (_, position) => laterCounts.get(`${card} at ${String(position)}`) ?? 0);
    expect((Math.max(...counts) - Math.min(...counts)) / (counts.reduce((a, b) => a + b) / 28)).toBeLessThan(0.35);
  }
});

test('DEAL-6: the first player always holds points, in either direction', () => {
  for (const direction of ['counter-clockwise', 'clockwise'] as const) {
    const random = seededSource(9);
    for (let deal = 0; deal < 300; deal++) {
      const runner = new MatchRunner({ settings: { ...DEFAULT_SETTINGS, direction }, random, bots: {} });
      runner.startDeal();
      const { dealer } = runner.view('south');
      const first = nextSeat(dealer, direction);
      expect(runner.view(first).deal?.hand.some((card) => pointsOf(card) > 0)).toBe(true);
    }
  }
});
