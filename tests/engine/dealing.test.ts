import { expect, test } from 'vitest';
import { DECK, pointsOf, type Card } from '../../src/engine/cards';
import { isDealable, newMatch, startDeal } from '../../src/engine/match';
import { nextSeat, SEATS } from '../../src/engine/seats';
import { DEFAULT_SETTINGS, type Settings } from '../../src/engine/settings';
import { shuffle } from '../../src/match/shuffle';
import { deepFreeze } from '../support/freeze';
import { checkAllCardsPresent } from '../support/invariants';
import { cards, dealOf, finishAuction, WRITTEN_DECK } from '../support/play';
import { seededSource } from '../support/seeded';

const southDeals = (changes: Partial<Settings> = {}) =>
  newMatch({ ...DEFAULT_SETTINGS, ...changes }, 'south');

test('a new match has its settings, its dealer, no deal and no game points', () => {
  const settings: Settings = { minimumBid: 17, direction: 'clockwise', lastTrickPoint: true, matchLength: 3, doubling: true, turnTime: 60 };
  expect(newMatch(settings, 'west')).toEqual({
    settings,
    dealer: 'west',
    gamePoints: { 'south-north': 0, 'east-west': 0 },
    deal: null,
  });
});

test('DEAL-4: four cards each, then four more, starting next to the dealer', () => {
  const first = startDeal(southDeals(), WRITTEN_DECK);
  expect(dealOf(first).hands).toEqual({
    east: cards('9♠ K♠ 8♥ J♠'),
    north: cards('A♥ 10♥ J♦ A♠'),
    west: cards('8♣ A♦ Q♣ 8♠'),
    south: cards('9♥ J♥ 7♠ 9♣'),
  });
  expect(dealOf(first).undealt).toHaveLength(16);

  const second = finishAuction(first);
  expect(dealOf(second).hands).toEqual({
    east: cards('9♠ K♠ 8♥ J♠ Q♠ K♥ 10♦ A♣'),
    north: cards('A♥ 10♥ J♦ A♠ 8♦ 10♣ 7♥ K♦'),
    west: cards('8♣ A♦ Q♣ 8♠ K♣ Q♥ J♣ 7♣'),
    south: cards('9♥ J♥ 7♠ 9♣ Q♦ 7♦ 9♦ 10♠'),
  });
  expect(dealOf(second).undealt).toEqual([]);
});

test('DEAL-4: clockwise, the player on the other side is served first', () => {
  const { hands } = dealOf(
    finishAuction(startDeal(southDeals({ direction: 'clockwise' }), WRITTEN_DECK)),
  );
  expect(hands).toEqual({
    west: cards('9♠ K♠ 8♥ J♠ Q♠ K♥ 10♦ A♣'),
    north: cards('A♥ 10♥ J♦ A♠ 8♦ 10♣ 7♥ K♦'),
    east: cards('8♣ A♦ Q♣ 8♠ K♣ Q♥ J♣ 7♣'),
    south: cards('9♥ J♥ 7♠ 9♣ Q♦ 7♦ 9♦ 10♠'),
  });
});

test('DEAL-5: a deal goes ahead when a player gets no points at all', () => {
  const worthless = DECK.filter((card) => pointsOf(card) === 0);
  const others = DECK.filter((card) => !worthless.slice(0, 8).includes(card));
  const deck = [
    ...worthless.slice(0, 4),
    ...others.slice(0, 12),
    ...worthless.slice(4, 8),
    ...others.slice(12),
  ];
  const { hands } = dealOf(finishAuction(startDeal(southDeals(), deck)));
  expect(hands.east).toEqual(worthless.slice(0, 8));
  expect(SEATS.map((seat) => hands[seat].length)).toEqual([8, 8, 8, 8]);
});

test('INV-1: all 32 cards are present after each part of 100 shuffled deals', () => {
  const random = seededSource(1);
  for (let deal = 0; deal < 100; deal++) {
    const first = startDeal(southDeals(), shuffle(DECK, random));
    checkAllCardsPresent(dealOf(first));
    checkAllCardsPresent(dealOf(finishAuction(first)));
  }
});

test('the INV-1 check notices a missing card and a repeated card', () => {
  const deal = dealOf(startDeal(southDeals(), WRITTEN_DECK));
  expect(() => {
    checkAllCardsPresent({ ...deal, undealt: deal.undealt.slice(1) });
  }).toThrow('Missing: Q♠');
  expect(() => {
    checkAllCardsPresent({ ...deal, undealt: [...deal.undealt, '9♠'] });
  }).toThrow('Repeated: 9♠');
});

test.each([
  ['too few cards', WRITTEN_DECK.slice(1)],
  ['too many cards', [...WRITTEN_DECK, ...cards('9♠')]],
  ['a repeated card', [...WRITTEN_DECK.slice(1), ...cards('10♠')]],
])('a deal refuses a deck with %s', (_, deck) => {
  expect(() => startDeal(southDeals(), deck)).toThrow('exactly the 32 different cards');
});

test('dealing never changes the state or deck it was given', () => {
  const deck = deepFreeze([...WRITTEN_DECK]);
  const first = deepFreeze(startDeal(deepFreeze(southDeals()), deck));
  expect(() => finishAuction(first)).not.toThrow();
  expect(dealOf(first).undealt).toHaveLength(16);
});

test('DEAL-6: only a deck whose first four cards hold points may be dealt', () => {
  const worthless = DECK.filter((card) => pointsOf(card) === 0);
  const valuable = DECK.filter((card) => pointsOf(card) > 0);
  const rest = (first: readonly Card[]) => [...first, ...DECK.filter((card) => !first.includes(card))];
  expect(isDealable(rest(worthless.slice(0, 4)))).toBe(false);
  // The four cards after them do not count, however many points they hold.
  expect(isDealable(rest([...worthless.slice(0, 4), ...valuable.slice(0, 4)]))).toBe(false);
  for (const card of valuable) expect(isDealable(rest([...worthless.slice(0, 3), card]))).toBe(true);
  expect(isDealable(rest(cards('7♠ 8♠ Q♠ 10♣')))).toBe(true);
});

test('DEAL-6: a match stored with an older deck without points still replays', () => {
  const worthless = DECK.filter((card) => pointsOf(card) === 0);
  const deck = [...worthless.slice(0, 4), ...DECK.filter((card) => !worthless.slice(0, 4).includes(card))];
  const state = startDeal(southDeals(), deck);
  const first = nextSeat(state.dealer, state.settings.direction);
  expect(dealOf(state).hands[first]).toEqual(worthless.slice(0, 4));
});
