import { expect, test } from 'vitest';
import type { Trump } from '../../src/engine/cards';
import { applyAction } from '../../src/engine/match';
import type { Seat } from '../../src/engine/seats';
import { move, playingOf, position } from '../support/play';

// "Who wins the trick" in rules.md. Each hand holds just the card played, so a
// player is void, or holds no trump, whenever the example needs it.
test.each<[string, Trump, 'hidden' | 'revealed', string[], Seat, number]>([
  ['EX-1', '♠', 'hidden', ['south 10♥', 'east K♥', 'north A♥', 'west 8♥'], 'north', 2],
  ['EX-2', '♠', 'hidden', ['south A♥', 'east J♠', 'north 7♥', 'west K♥'], 'south', 4],
  ['EX-3', '♠', 'hidden', ['south J♥', 'east ask', 'east 7♠', 'north 9♥', 'west 8♥'], 'east', 5],
  ['EX-4', '♠', 'hidden', ['south A♥', 'east J♠', 'north ask', 'north 7♠', 'west 8♥'], 'north', 4],
  ['EX-5', '♠', 'revealed', ['south J♦', 'east 10♠', 'north 9♠', 'west 8♦'], 'north', 6],
  ['EX-6', '♠', 'hidden', ['south 9♥', 'east ask', 'east K♣', 'north 8♥', 'west 10♥'], 'south', 3],
  ['EX-19', 'joker', 'hidden', ['south 10♥', 'east ask', 'east J♠', 'north 7♥', 'west K♥'], 'south', 4],
  ['EX-20', '♣', 'hidden', ['south J♣', 'east ask', 'east K♥', 'north 7♠', 'west 8♣'], 'south', 3],
  ['EX-21', '♣', 'hidden', ['south 8♣', 'east ask', 'east K♥', 'north 7♠', 'west 9♣'], 'west', 2],
])('%s: trump %s, %s: %j', (_, trump, shown, moves, winner, points) => {
  const hands: Partial<Record<Seat, string>> = {};
  for (const [seat, card] of moves.map((text) => text.split(' ') as [Seat, string])) {
    if (card !== 'ask') hands[seat] = card;
  }
  const start = position({ trump, hands, stage: { trumpRevealed: shown === 'revealed' } });
  const beforeLast = move(start, ...moves.slice(0, -1));
  const [seat, card] = (moves.at(-1) ?? '').split(' ') as [Seat, '8♥'];
  const result = applyAction(beforeLast, seat, { type: 'play', card });
  if (!result.ok) throw new Error('refused');
  expect(result.events).toContainEqual({ type: 'trick-won', seat: winner, points });
  expect(playingOf(result.state).turn).toBe(winner);
});

test('TRICK-6: when hidden trump is led, its highest card wins, whoever asks and in any order', () => {
  const hands = { south: 'J♣ 7♦', east: 'K♥ 8♦', north: '7♠ 9♦', west: '8♣ 10♦' };
  for (const asker of ['east', 'north'] as const) {
    const moves = ['south J♣', 'east K♥', 'north 7♠', 'west 8♣'].flatMap((text) =>
      text.startsWith(asker) ? [`${asker} ask`, text] : [text],
    );
    expect(playingOf(move(position({ trump: '♣', hands }), ...moves)).tricks[0]?.winner).toBe('south');
  }
  // The same J has no power when it is discarded on another suit.
  const discarded = position({
    trump: '♣',
    hands: { south: '7♠ 7♦', east: 'J♣ 8♦', north: '8♣ 9♦', west: 'A♠ 10♦' },
  });
  const after = move(discarded, 'south 7♠', 'east J♣', 'north ask', 'north 8♣', 'west A♠');
  expect(playingOf(after).tricks[0]?.winner).toBe('north');
});
