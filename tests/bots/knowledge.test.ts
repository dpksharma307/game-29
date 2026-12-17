import { expect, test } from 'vitest';
import { chanceToBeat, knowledgeFrom, winning } from '../../src/bots/knowledge';
import { DECK, suitOf, TRUMPS } from '../../src/engine/cards';
import type { PlayedCard } from '../../src/engine/state';
import { trickWinner } from '../../src/engine/tricks';
import { viewFor } from '../../src/engine/view';
import { shuffle } from '../../src/match/shuffle';
import { move, position } from '../support/play';
import { pick } from '../support/random-play';
import { seededSource } from '../support/seeded';

test('bots and the engine always agree on who wins a trick', () => {
  const random = seededSource(21);
  let ledWhileHidden = 0;
  for (let i = 0; i < 20_000; i++) {
    const trump = pick(TRUMPS, random);
    const revealedAt = pick([0, 1, 2, 3, 4], random);
    const [a, b, c, d] = shuffle(DECK, random);
    if (!a || !b || !c || !d) throw new Error('No cards');
    const seats = ['south', 'east', 'north', 'west'] as const;
    const trick = [a, b, c, d].map((card, index): PlayedCard => ({
      seat: seats[index] ?? 'south',
      card,
      trumpPower: index >= revealedAt && suitOf(card) === trump,
    }));
    if (suitOf(a) === trump && revealedAt > 0) ledWhileHidden++;
    expect(winning(trick)?.seat).toBe(trickWinner(trick));
  }
  expect(ledWhileHidden).toBeGreaterThan(1000);
});

test('bots know that nobody can beat a J of trump that was led before the reveal', () => {
  const state = move(
    position({
      trump: '♣',
      hands: { south: 'J♣ 8♦', east: 'K♥ 7♦', north: '7♠ 9♦', west: '8♣ 9♣' },
    }),
    'south J♣',
    'east ask',
    'east K♥',
  );
  const { deal } = viewFor(state, 'north');
  if (deal?.stage.name !== 'playing') throw new Error('Not in play');
  const best = winning(deal.stage.trick);
  if (!best) throw new Error('No card');
  expect(best.card).toBe('J♣');
  expect(chanceToBeat(knowledgeFrom('north', deal, deal.stage), 'west', best, '♣')).toBe(0);
});
