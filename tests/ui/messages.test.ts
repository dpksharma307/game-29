import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { Refusal } from '../../src/engine/actions';
import { applyAction, newMatch, startDeal } from '../../src/engine/match';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import { messageText } from '../../src/ui/messages';
import { deepFreeze } from '../support/freeze';
import { call, WRITTEN_DECK } from '../support/play';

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

function refusalOf(state: ReturnType<typeof opened>, bid: number): Refusal {
  const result = applyAction(deepFreeze(state), 'west', { type: 'bid', bid });
  if (result.ok) throw new Error('The bid was accepted');
  return result.refusal;
}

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
