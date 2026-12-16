import { expect, test } from 'vitest';
import { applyAction, legalActions, newMatch, startDeal } from '../../src/engine/match';
import { SEATS } from '../../src/engine/seats';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { MatchState } from '../../src/engine/state';
import { viewFor } from '../../src/engine/view';
import {
  act,
  call,
  finishedOf,
  finishQuietly,
  move,
  playingOf,
  position,
  seatToAct,
  WRITTEN_DECK,
} from '../support/play';

const jokerByEast = (): MatchState => {
  const start = startDeal(newMatch(DEFAULT_SETTINGS, 'south'), WRITTEN_DECK);
  return act(call(start, 'east 28'), 'east', { type: 'choose-trump', trump: 'joker' });
};

const trumpSeenBy = (state: MatchState) =>
  SEATS.map((seat) => {
    const stage = viewFor(state, seat).deal?.stage;
    return stage?.name === 'playing' || stage?.name === 'finished' ? stage.trump : undefined;
  });

test('TRUMP-5: with Joker the highest card of the suit led wins, whatever else is played', () => {
  const state = position({
    trump: 'joker',
    hands: { south: '8♥ 7♦', east: 'J♠ 8♦', north: 'J♦ 9♦', west: 'J♣ 10♦' },
    stage: { trumpRevealed: true },
  });
  const after = move(state, 'south 8♥', 'east J♠', 'north J♦', 'west J♣');
  expect(playingOf(after).tricks[0]?.winner).toBe('south');
  expect(playingOf(after).tricks[0]?.cards.map((played) => played.trumpPower)).toEqual([
    false,
    false,
    false,
    false,
  ]);
});

test('TRUMP-6: Joker is hidden until a player asks, and that player may play any card', () => {
  const start = position({
    trump: 'joker',
    hands: { south: '7♥ 7♦', east: 'J♠ 8♦', north: '8♥ 9♦', west: 'Q♥ 10♦' },
  });
  expect(trumpSeenBy(start)).toEqual(['joker', null, null, null]);

  const asked = applyAction(move(start, 'south 7♥'), 'east', { type: 'ask-for-trump' });
  if (!asked.ok) throw new Error('refused');
  expect(asked.events).toEqual([{ type: 'trump-revealed', seat: 'east', trump: 'joker' }]);
  expect(trumpSeenBy(asked.state)).toEqual(['joker', 'joker', 'joker', 'joker']);
  expect(legalActions(asked.state, 'east')).toEqual([
    { type: 'play', card: 'J♠' },
    { type: 'play', card: '8♦' },
  ]);
});

test('TRUMP-6: a Joker deal in which nobody asks is cancelled, and Joker stays secret', () => {
  const end = finishQuietly(jokerByEast());
  expect(finishedOf(end)).toMatchObject({ outcome: 'cancelled', gamePoints: 0 });
  expect(end.gamePoints).toEqual({ 'south-north': 0, 'east-west': 0 });
  expect(trumpSeenBy(end)).toEqual([null, 'joker', null, null]);
});

test('PAIR-8: no K and Q can be declared in a Joker deal', () => {
  const state = position({
    trump: 'joker',
    hands: { south: '7♥ 8♣', east: '8♥ K♠ Q♠', north: 'Q♥ 7♣', west: 'J♥ 9♣' },
    stage: { trumpRevealed: true, bid: 20, bidder: 'east' },
  });
  const after = move(state, 'south 7♥', 'east 8♥', 'north Q♥', 'west J♥');
  expect(playingOf(after).pairOfferedTo).toBeNull();
  expect(seatToAct(after)).toBe('west');
});
