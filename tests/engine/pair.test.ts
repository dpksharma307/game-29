import { expect, test } from 'vitest';
import { applyAction, legalActions } from '../../src/engine/match';
import type { Seat } from '../../src/engine/seats';
import type { Playing } from '../../src/engine/state';
import { dealOf, move, playingOf, position, seatToAct } from '../support/play';

const OFFER = [{ type: 'declare-pair' }, { type: 'decline-pair' }];

/** East holds the K and Q of trump. West can win the first trick, and South the second. */
const eastHasPair = (stage: Partial<Playing> = {}) =>
  position({
    trump: '♠',
    hands: {
      south: '7♥ J♦ 8♣',
      east: '8♥ 7♦ K♠ Q♠',
      north: 'Q♥ 8♦ 7♣',
      west: 'J♥ 9♦ 9♣ J♣',
    },
    stage: { trumpRevealed: true, bid: 20, bidder: 'east', ...stage },
  });

const TRICK_WON_BY_WEST = ['south 7♥', 'east 8♥', 'north Q♥', 'west J♥'];

test('PAIR-1: both the K and Q of trump must still be in one hand', () => {
  const split = position({
    trump: '♠',
    hands: { south: '7♥ 7♣', east: '8♥ K♠', north: 'Q♥ 8♣', west: 'J♥ Q♠ 9♣' },
    stage: { trumpRevealed: true },
  });
  expect(seatToAct(move(split, ...TRICK_WON_BY_WEST))).toBe('west');
  expect(playingOf(move(split, ...TRICK_WON_BY_WEST)).pairOfferedTo).toBeNull();

  // East plays the K in the trick that their partner wins.
  const played = position({
    trump: '♠',
    hands: { south: '7♠ 7♣', east: 'K♠ Q♠', north: '8♠ 8♣', west: 'J♠ 9♣' },
    stage: { trumpRevealed: true },
  });
  const after = move(played, 'south 7♠', 'east K♠', 'north 8♠', 'west J♠');
  expect(playingOf(after).pairOfferedTo).toBeNull();

  // The K and Q of another suit are not a pair.
  const otherSuit = position({
    trump: '♣',
    hands: { south: '7♥ 7♦', east: '8♥ K♠ Q♠', north: 'Q♥ 8♦', west: 'J♥ 9♦' },
    stage: { trumpRevealed: true },
  });
  expect(playingOf(move(otherSuit, ...TRICK_WON_BY_WEST)).pairOfferedTo).toBeNull();
});

test('PAIR-2: the holder may declare after their team wins a trick, before the next lead', () => {
  const state = move(eastHasPair(), ...TRICK_WON_BY_WEST);
  expect(legalActions(state, 'east')).toEqual(OFFER);
  // West won the trick but cannot lead until East has chosen.
  expect(legalActions(state, 'west')).toEqual([]);
  expect(() => applyAction(state, 'west', { type: 'play', card: '9♣' })).toThrow('cannot play now');
  expect(() => applyAction(state, 'west', { type: 'declare-pair' })).toThrow('now');
  expect(seatToAct(move(state, 'east declare'))).toBe('west');
});

test('PAIR-2: there is no offer before a trick is won, or after the other team wins one', () => {
  const start = eastHasPair({ turn: 'east' });
  expect(legalActions(start, 'east')).not.toContainEqual({ type: 'declare-pair' });
  const southWins = move(eastHasPair(), 'south J♦', 'east 7♦', 'north 8♦', 'west 9♦');
  expect(playingOf(southWins).pairOfferedTo).toBeNull();
  expect(seatToAct(southWins)).toBe('south');
});

test('PAIR-2: there is no offer while trump is hidden, but the revealing trick counts', () => {
  const hidden = move(eastHasPair({ trumpRevealed: false }), ...TRICK_WON_BY_WEST);
  expect(playingOf(hidden).pairOfferedTo).toBeNull();

  const start = position({
    trump: '♠',
    hands: { south: '7♥ 7♦', east: '8♥ K♠ Q♠', north: 'Q♥ 8♦', west: '7♠ 9♦' },
  });
  const revealed = move(start, 'south 7♥', 'east 8♥', 'north Q♥', 'west ask', 'west 7♠');
  expect(legalActions(revealed, 'east')).toEqual(OFFER);
});

test('PAIR-3: declining is allowed, and the offer returns after a later trick', () => {
  const declined = move(eastHasPair(), ...TRICK_WON_BY_WEST, 'east decline');
  expect(playingOf(declined).target).toBe(20);
  expect(playingOf(declined).pairDeclaredBy).toBeNull();
  expect(seatToAct(declined)).toBe('west');

  const later = move(declined, 'west J♣', 'south 8♣', 'east 7♦', 'north 7♣');
  expect(legalActions(later, 'east')).toEqual(OFFER);
  expect(playingOf(move(later, 'east declare')).target).toBe(16);
});

test.each<[string, 16 | 17, number, Seat, Seat, number]>([
  ['EX-7', 16, 21, 'east', 'east', 17],
  ['EX-8', 16, 18, 'east', 'east', 16],
  ['EX-9', 16, 16, 'east', 'east', 16],
  ['EX-10', 16, 20, 'south', 'east', 24],
  ['EX-11', 16, 26, 'south', 'east', 28],
  ['EX-12', 17, 20, 'east', 'east', 17],
  ['PAIR-4: declared by the bidder’s partner', 16, 24, 'west', 'east', 20],
  ['PAIR-5: declared against the bidder’s partner', 16, 20, 'north', 'east', 24],
])('%s: minimum %i, bid %i by %s, pair by %s, target %i', (_, minimumBid, bid, bidder, holder, target) => {
  const start = position({
    trump: '♠',
    hands: { east: 'K♠ Q♠' },
    settings: { minimumBid },
    stage: { trumpRevealed: true, bidder, bid, target: bid, pairOfferedTo: holder },
  });
  expect(playingOf(move(start, `${holder} declare`)).target).toBe(target);
});

test('PAIR-5: with the last-trick point, the target can rise to 29', () => {
  const start = position({
    trump: '♠',
    hands: { east: 'K♠ Q♠' },
    settings: { lastTrickPoint: true },
    stage: { trumpRevealed: true, bid: 26, target: 26, pairOfferedTo: 'east' },
  });
  expect(playingOf(move(start, 'east declare')).target).toBe(29);
});

test('PAIR-6: a declaration is public, and the K and Q stay in the hand', () => {
  const offered = move(eastHasPair(), ...TRICK_WON_BY_WEST);
  const declared = applyAction(offered, 'east', { type: 'declare-pair' });
  if (!declared.ok) throw new Error('refused');
  expect(declared.events).toEqual([{ type: 'pair-declared', seat: 'east', target: 16 }]);
  expect(playingOf(declared.state).pairDeclaredBy).toBe('east');
  expect(playingOf(declared.state).bid).toBe(20);
  expect(dealOf(declared.state).hands.east).toEqual(['7♦', 'K♠', 'Q♠']);

  // They play like any other cards, and the pair is not offered again.
  const next = move(declared.state, 'west J♣', 'south 8♣', 'east Q♠', 'north 7♣');
  expect(playingOf(next).tricks.at(-1)?.winner).toBe('east');
  expect(playingOf(next).pairOfferedTo).toBeNull();
});

test('a declared pair is not offered a second time while both cards are still held', () => {
  const state = move(
    position({
      trump: '♠',
      hands: { south: '8♣ 8♦', east: '7♦ K♠ Q♠', north: '7♣ Q♦', west: 'J♣ 9♦' },
      stage: { trumpRevealed: true, turn: 'west', pairDeclaredBy: 'east' },
    }),
    'west J♣',
    'south 8♣',
    'east 7♦',
    'north 7♣',
  );
  expect(playingOf(state).pairOfferedTo).toBeNull();
});
