import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { Action, Refusal } from '../../src/engine/actions';
import { applyAction, newMatch, startDeal } from '../../src/engine/match';
import type { Seat } from '../../src/engine/seats';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import { messageText } from '../../src/ui/messages';
import { deepFreeze } from '../support/freeze';
import type { MatchState } from '../../src/engine/state';
import { call, move, position, WRITTEN_DECK } from '../support/play';

const rules = readFileSync('specs/rules.md', 'utf8');

/** The wording in the messages table of rules.md. */
function writtenMessage(id: string): string {
  const row = rules.split('\n').find((line) => line.startsWith(`| ${id} |`));
  const text = row?.match(/"(.*)"/)?.[1];
  if (!text) throw new Error(`rules.md has no message ${id}`);
  return text;
}

const opened = (lastTrickPoint = false) =>
  startDeal(newMatch({ ...DEFAULT_SETTINGS, lastTrickPoint }, 'south'), WRITTEN_DECK);

/** The refusal of an action in a frozen state, so a change to the state would throw. */
function refused(state: MatchState, seat: Seat, action: Action): Refusal {
  const result = applyAction(deepFreeze(state), seat, action);
  if (result.ok) throw new Error('The action was accepted');
  return result.refusal;
}

const refusalOf = (state: MatchState, bid: number) => refused(state, 'west', { type: 'bid', bid });

test('MSG-1: playing off-suit names the suit led', () => {
  const state = move(position({ trump: '♠', hands: { south: '7♥', east: '8♥ J♠' } }), 'south 7♥');
  const refusal = refused(state, 'east', { type: 'play', card: 'J♠' });
  expect(refusal).toEqual({ id: 'MSG-1', suitLed: '♥' });
  expect(messageText(refusal)).toBe(writtenMessage('MSG-1'));
  expect(messageText({ id: 'MSG-1', suitLed: '♣' })).toContain('♣');
});

test('MSG-2: playing a non-trump after asking names trump', () => {
  const start = position({ trump: '♠', hands: { south: '7♥', east: '8♦ J♠' } });
  const refusal = refused(move(start, 'south 7♥', 'east ask'), 'east', { type: 'play', card: '8♦' });
  expect(refusal).toEqual({ id: 'MSG-2', trump: '♠' });
  expect(messageText(refusal)).toBe(writtenMessage('MSG-2'));
});

test('MSG-3: asking for trump while able to follow', () => {
  const state = move(position({ trump: '♠', hands: { south: '7♥', east: '8♥ J♠' } }), 'south 7♥');
  const refusal = refused(state, 'east', { type: 'ask-for-trump' });
  expect(messageText(refusal)).toBe(writtenMessage('MSG-3'));
});

test('MSG-4: asking for trump when leading', () => {
  const state = position({ trump: '♠', hands: { south: '7♥' } });
  const refusal = refused(state, 'south', { type: 'ask-for-trump' });
  expect(messageText(refusal)).toBe(writtenMessage('MSG-4'));
});

test('MSG-5: a bid that is too low names the lowest legal bid', () => {
  const after18 = call(opened(), 'east 16', 'north 18');
  for (const bid of [-1, 0, 16, 18]) {
    expect(refusalOf(after18, bid)).toEqual({ id: 'MSG-5', lowestBid: 19 });
  }
  expect(messageText({ id: 'MSG-5', lowestBid: 19 })).toBe(writtenMessage('MSG-5'));

  const noBid = call(opened(), 'east pass', 'north pass');
  expect(messageText(refusalOf(noBid, 15))).toBe('Your bid must be at least 16.');
});

test('MSG-6: a bid that is too high names the maximum', () => {
  const state = call(opened(), 'east 16', 'north 18');
  expect(refusalOf(state, 29)).toEqual({ id: 'MSG-6', highestBid: 28 });
  expect(messageText(refusalOf(state, 29))).toBe(writtenMessage('MSG-6'));

  const withLastTrickPoint = call(opened(true), 'east 16', 'north 18');
  expect(messageText(refusalOf(withLastTrickPoint, 30))).toBe('The highest possible bid is 29.');
});
