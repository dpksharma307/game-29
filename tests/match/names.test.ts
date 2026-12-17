import { expect, test } from 'vitest';
import { isNameTaken, usableName } from '../../src/match/names';

test.each([
  ['Asha', 'Asha'],
  ['  Asha   B ', 'Asha B'],
  ['A\n\tB', 'A B'],
  ['दीपक शर्मा', 'दीपक शर्मा'],
  ['عائشة', 'عائشة'],
  ['👩‍👩‍👧‍👦', '👩‍👩‍👧‍👦'],
  ['👩‍👩‍👧‍👦'.repeat(5), '👩‍👩‍👧‍👦'.repeat(5)],
  ['<b>Asha</b>', '<b>Asha</b>'],
  ['A\u202eshaB', 'AshaB'],
  ['A\u0000B', 'AB'],
  ['Twelve chars', 'Twelve chars'],
])('%j can be used, as %j', (text, name) => {
  expect(usableName(text)).toBe(name);
  expect(usableName(name)).toBe(name);
});

test.each(['', '   ', '​', '‍‍', '\u202e', 'ㅤ', 'Thirteen char', 'x'.repeat(100_000), `a${'́'.repeat(80)}`])(
  '%j cannot be used',
  (text) => {
    expect(usableName(text)).toBeNull();
  },
);

test('names that look the same, and what the game calls the players, are taken', () => {
  for (const name of ['Asha', 'ASHA', 'a s h a', 'Ａsha', 'As‍ha']) {
    expect(isNameTaken(name, ['Ben', 'Asha']), name).toBe(true);
  }
  for (const name of ['You', 'north', 'Bot']) expect(isNameTaken(name, []), name).toBe(true);
  expect(isNameTaken('Asha', ['Ben', 'Ash'])).toBe(false);
});
