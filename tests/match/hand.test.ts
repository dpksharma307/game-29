import { expect, test } from 'vitest';
import { SUITS, type Suit } from '../../src/engine/cards';
import { cards } from '../support/play';
import { sortHand, suitOrder } from '../../src/match/live';

const isRed = (suit: Suit) => suit === '♥' || suit === '♦';

test('a full hand goes black, red, black, red, from high to low in each suit', () => {
  expect(sortHand(cards('7♦ J♣ 9♥ Q♠ A♦ 8♥ J♠ 10♣'))).toEqual(cards('J♠ Q♠ 9♥ 8♥ J♣ 10♣ A♦ 7♦'));
});

test.each<[string, string]>([
  ['♥ ♦ ♣', '♥ ♣ ♦'],
  ['♠ ♣ ♥', '♠ ♥ ♣'],
  ['♠ ♦', '♠ ♦'],
  ['♥ ♦', '♥ ♦'],
  ['♠ ♣ ♦', '♠ ♦ ♣'],
  ['♣', '♣'],
])('the suits %s are shown as %s', (held, shown) => {
  expect(suitOrder(held.split(' ') as Suit[])).toEqual(shown.split(' '));
});

test('every set of suits alternates colours as often as it can', () => {
  for (let mask = 1; mask < 16; mask++) {
    const held = SUITS.filter((_, index) => mask & (1 << index));
    const order = suitOrder(held);
    expect([...order].sort()).toEqual([...held].sort());
    const reds = held.filter(isRed).length;
    const best = Math.min(2 * Math.min(reds, held.length - reds), held.length - 1);
    const changes = order.filter((suit, index) => index > 0 && isRed(suit) !== isRed(order[index - 1] ?? suit)).length;
    expect(changes).toBe(best);
  }
});
