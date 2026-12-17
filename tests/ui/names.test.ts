import { expect, test } from 'vitest';
import { PHRASES } from '../../src/match/protocol';
import { eventText, phraseText, seatLabel, seatName, spokenText, teamName } from '../../src/ui/text';

const names = { south: 'Asha', east: 'Ben', north: 'عائشة' };
const asha = { seat: 'south', names } as const;
const ben = { seat: 'east', names } as const;

test('a seat shows the name and the compass seat, and a bot its seat', () => {
  expect(seatLabel('south', names)).toBe('Asha, South');
  expect(seatLabel('west', names)).toBe('West, Bot');
  expect(seatLabel('west')).toBe('West');
});

test('messages and teams use the names', () => {
  expect(seatName('east', asha)).toBe('Ben');
  expect(eventText({ type: 'bid', seat: 'east', bid: 18 }, asha)).toBe('Ben bids 18.');
  expect(eventText({ type: 'bid', seat: 'east', bid: 18 }, ben)).toBe('You bid 18.');
  expect(eventText({ type: 'passed', seat: 'west' }, asha)).toBe('West passes.');
  expect(teamName('east-west', asha)).toBe('Ben and West');
  expect(teamName('east-west', ben)).toBe('You and West');
  expect(spokenText({ type: 'match-won', team: 'south-north' }, ben)).toContain('Asha and ');
});

test('a name written from right to left does not turn the words around it', () => {
  expect(eventText({ type: 'bid', seat: 'north', bid: 18 }, asha)).toBe('\u2068عائشة\u2069 bids 18.');
});

test('the ready-made messages say nothing about cards', () => {
  for (const phrase of PHRASES) {
    expect(phraseText(phrase)).not.toMatch(/card|trump|suit|pair|bid|point|[♠♥♦♣]/i);
  }
});
