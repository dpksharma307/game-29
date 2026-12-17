import { expect, test } from 'vitest';
import { DECK } from '../../src/engine/cards';
import { applyAction, newMatch, startDeal } from '../../src/engine/match';
import { SEATS, type Seat } from '../../src/engine/seats';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { MatchState } from '../../src/engine/state';
import { viewFor } from '../../src/engine/view';
import { shuffle } from '../../src/match/shuffle';
import { checkViewHidesSecrets, scrambleHidden } from '../support/hidden';
import {
  act,
  call,
  dealOf,
  finishQuietly,
  move,
  position,
  seatToAct,
  WRITTEN_DECK,
  WRITTEN_TRICKS,
} from '../support/play';
import { seededSource } from '../support/seeded';

const chosenByEast = () => {
  const start = startDeal(newMatch(DEFAULT_SETTINGS, 'south'), WRITTEN_DECK);
  const won = call(start, 'east 20', 'north pass', 'west pass', 'south pass');
  return act(won, 'east', { type: 'choose-trump', trump: '♠' });
};

const trumpSeenBy = (state: MatchState) =>
  SEATS.map((seat) => {
    const stage = viewFor(state, seat).deal?.stage;
    if (stage?.name !== 'playing' && stage?.name !== 'finished') throw new Error('Not in play');
    return stage.trump;
  });

const others = (seat: Seat) => SEATS.filter((other) => other !== seat);

test('a view shows the seat its own hand, hand sizes and the public facts', () => {
  const state = move(chosenByEast(), 'east 8♥', 'north A♥');
  expect(viewFor(state, 'west')).toEqual({
    seat: 'west',
    settings: DEFAULT_SETTINGS,
    dealer: 'south',
    gamePoints: { 'south-north': 0, 'east-west': 0 },
    matchWinner: null,
    deal: {
      hand: dealOf(state).hands.west,
      handSizes: { south: 8, east: 7, north: 7, west: 8 },
      stage: {
        name: 'playing',
        bidder: 'east',
        bid: 20,
        stakes: 1,
        target: 20,
        trump: null,
        trumpRevealed: false,
        pairDeclaredBy: null,
        tricks: [],
        points: { 'south-north': 0, 'east-west': 0 },
        turn: 'west',
        mustPlayTrump: false,
        pairOffered: false,
        trick: [
          { seat: 'east', card: '8♥', trumpPower: false },
          { seat: 'north', card: 'A♥', trumpPower: false },
        ],
      },
    },
  });
});

test('TRUMP-3: until trump is revealed, only the bidder’s view names it', () => {
  // In the order South, East, North, West. West is the bidder's partner.
  const state = chosenByEast();
  expect(trumpSeenBy(state)).toEqual([null, '♠', null, null]);
  const beforeAsking = move(state, ...WRITTEN_TRICKS.flat().slice(0, 7));
  expect(trumpSeenBy(beforeAsking)).toEqual([null, '♠', null, null]);
  expect(trumpSeenBy(move(beforeAsking, 'west ask'))).toEqual(['♠', '♠', '♠', '♠']);
});

test('TRUMP-3: a cancelled deal does not give the suit away', () => {
  expect(trumpSeenBy(finishQuietly(chosenByEast()))).toEqual([null, '♠', null, null]);
});

test('REVEAL-5: discarding a hidden trump looks like discarding any other card', () => {
  const discard = (trump: '♠' | '♣') => {
    const start = position({
      trump,
      hands: { south: '7♥ 8♦', east: 'J♠ 7♦', north: '8♥ 9♦', west: 'Q♥ 8♣' },
    });
    const result = applyAction(move(start, 'south 7♥'), 'east', { type: 'play', card: 'J♠' });
    if (!result.ok) throw new Error('refused');
    return result;
  };
  const trump = discard('♠');
  const plain = discard('♣');
  expect(trump.events).toEqual([{ type: 'card-played', seat: 'east', card: 'J♠' }]);
  expect(trump.events).toEqual(plain.events);
  for (const seat of ['east', 'north', 'west'] as const) {
    expect(viewFor(trump.state, seat)).toEqual(viewFor(plain.state, seat));
  }
});

test('PAIR-7: the others cannot tell that a pair is offered, or that it was declined', () => {
  const afterTrick = (east: string) =>
    move(
      position({
        trump: '♠',
        hands: { south: '7♥ 8♣', east, north: 'Q♥ 7♣', west: 'J♥ 9♣' },
        stage: { trumpRevealed: true },
      }),
      'south 7♥',
      'east 8♥',
      'north Q♥',
      'west J♥',
    );
  const offered = afterTrick('8♥ K♠ Q♠');
  const noPair = afterTrick('8♥ K♠ 7♠');
  expect(seatToAct(offered)).toBe('east');
  expect(seatToAct(noPair)).toBe('west');

  const declined = applyAction(offered, 'east', { type: 'decline-pair' });
  if (!declined.ok) throw new Error('refused');
  expect(declined.events).toEqual([]);
  for (const seat of others('east')) {
    expect(viewFor(offered, seat)).toEqual(viewFor(noPair, seat));
    expect(viewFor(declined.state, seat)).toEqual(viewFor(noPair, seat));
  }

  const own = (state: MatchState) => viewFor(state, 'east').deal?.stage;
  expect(own(offered)).toMatchObject({ pairOffered: true });
  expect(own(declined.state)).toMatchObject({ pairOffered: false });
});

test('INV-5: changing what a seat cannot see never changes its view', () => {
  const random = seededSource(5);
  const start = startDeal(newMatch(DEFAULT_SETTINGS, 'south'), shuffle(DECK, random));
  const played = chosenByEast();
  const states = [
    start,
    call(start, 'east 28'),
    played,
    move(played, ...WRITTEN_TRICKS.flat().slice(0, 6)),
    move(played, ...WRITTEN_TRICKS.flat().slice(0, 9)), // a pair is offered to East
    move(played, ...WRITTEN_TRICKS.flat()),
    finishQuietly(played),
  ];
  for (const state of states) {
    for (const seat of SEATS) {
      checkViewHidesSecrets(state, viewFor(state, seat));
      for (let i = 0; i < 20; i++) {
        expect(viewFor(scrambleHidden(state, seat, random), seat)).toEqual(viewFor(state, seat));
      }
    }
  }
});

test('the INV-5 check notices a leaked card and a leaked trump', () => {
  const state = chosenByEast();
  const view = viewFor(state, 'west');
  expect(() => {
    checkViewHidesSecrets(state, { ...view, extra: ['9♠'] } as typeof view);
  }).toThrow('west can see 9♠');
  expect(() => {
    checkViewHidesSecrets(state, { ...view, extra: '♠' } as typeof view);
  }).toThrow('choice of trump');
});
