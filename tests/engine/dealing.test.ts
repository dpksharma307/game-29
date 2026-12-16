import { expect, test } from 'vitest';
import { DECK, pointsOf, type Card } from '../../src/engine/cards';
import {
  dealSecondPart,
  newMatch,
  startDeal,
  type Deal,
  type MatchState,
} from '../../src/engine/match';
import { SEATS } from '../../src/engine/seats';
import { DEFAULT_SETTINGS, type Settings } from '../../src/engine/settings';
import { shuffle } from '../../src/match/shuffle';
import { deepFreeze } from '../support/freeze';
import { checkAllCardsPresent } from '../support/invariants';
import { seededSource } from '../support/seeded';

const cards = (text: string) => text.split(' ') as Card[];

// Packets of four, in the order they are dealt. These are the hands of the
// complete deal in rules.md, where South deals and East is served first.
const PACKETS = [
  '9♠ K♠ 8♥ J♠',
  'A♥ 10♥ J♦ A♠',
  '8♣ A♦ Q♣ 8♠',
  '9♥ J♥ 7♠ 9♣',
  'Q♠ K♥ 10♦ A♣',
  '8♦ 10♣ 7♥ K♦',
  'K♣ Q♥ J♣ 7♣',
  'Q♦ 7♦ 9♦ 10♠',
].map(cards);
const WRITTEN_DECK = PACKETS.flat();

function dealOf(state: MatchState): Deal {
  if (!state.deal) throw new Error('There is no deal');
  return state.deal;
}

const southDeals = (changes: Partial<Settings> = {}) =>
  newMatch({ ...DEFAULT_SETTINGS, ...changes }, 'south');

test('a new match has its settings, its dealer, no deal and no game points', () => {
  const settings: Settings = { minimumBid: 15, direction: 'clockwise', lastTrickPoint: true };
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

  const second = dealSecondPart(first);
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
    dealSecondPart(startDeal(southDeals({ direction: 'clockwise' }), WRITTEN_DECK)),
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
  const { hands } = dealOf(dealSecondPart(startDeal(southDeals(), deck)));
  expect(hands.east).toEqual(worthless.slice(0, 8));
  expect(SEATS.map((seat) => hands[seat].length)).toEqual([8, 8, 8, 8]);
});

test('INV-1: all 32 cards are present after each part of 100 shuffled deals', () => {
  const random = seededSource(1);
  for (let deal = 0; deal < 100; deal++) {
    const first = startDeal(southDeals(), shuffle(DECK, random));
    checkAllCardsPresent(dealOf(first));
    checkAllCardsPresent(dealOf(dealSecondPart(first)));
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

test('the second part cannot come first or twice', () => {
  const message = 'must come once, after the first part';
  expect(() => dealSecondPart(southDeals())).toThrow(message);
  const complete = dealSecondPart(startDeal(southDeals(), WRITTEN_DECK));
  expect(() => dealSecondPart(complete)).toThrow(message);
});

test('dealing never changes the state or deck it was given', () => {
  const deck = deepFreeze([...WRITTEN_DECK]);
  const first = deepFreeze(startDeal(deepFreeze(southDeals()), deck));
  expect(() => dealSecondPart(first)).not.toThrow();
  expect(dealOf(first).undealt).toHaveLength(16);
});
