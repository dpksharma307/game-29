import { expect, test } from 'vitest';
import type { Bot } from '../../src/bots/bot';
import { randomBot } from '../../src/bots/random';
import type { SeatView } from '../../src/engine/view';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import { randomBelow } from '../../src/match/random';
import { MatchRunner } from '../../src/match/runner';
import { seededSource } from '../support/seeded';

const random = seededSource(6);
const bot = randomBot((limit) => randomBelow(limit, random));
const passes: Bot = () => ({ type: 'pass' });

test('a person is asked when it is their turn, and told why a move is illegal', () => {
  const runner = new MatchRunner({
    settings: DEFAULT_SETTINGS,
    random: seededSource(1),
    bots: { east: passes, north: passes, west: passes },
  });
  expect(runner.seatToAct).toBeNull();
  runner.startDeal();
  while (runner.seatToAct !== 'south') runner.playBot();
  expect(runner.isBot('south')).toBe(false);
  expect(() => runner.playBot()).toThrow('not a bot’s turn');

  if (runner.legalActions('south').some((action) => action.type === 'bid')) {
    expect(runner.act('south', { type: 'bid', bid: 3 })).toEqual({
      refusal: { id: 'MSG-5', lowestBid: 16 },
    });
    expect(runner.act('south', { type: 'bid', bid: 17 })).toEqual({
      refusal: null,
      events: expect.arrayContaining([{ type: 'bid', seat: 'south', bid: 17 }]) as unknown,
    });
  }
});

test('a bot gets its own view and only that', () => {
  const seen: SeatView[] = [];
  const spy: Bot = (view, actions) => {
    seen.push(view);
    return bot(view, actions);
  };
  const runner = new MatchRunner({
    settings: DEFAULT_SETTINGS,
    random: seededSource(2),
    bots: { south: spy, east: bot, north: bot, west: bot },
  });
  runner.startDeal();
  while (runner.seatToAct) runner.playBot();
  expect(seen.length).toBeGreaterThanOrEqual(8);
  expect(new Set(seen.map((view) => view.seat))).toEqual(new Set(['south']));
});

test('a bot that breaks the rules stops the match', () => {
  const cheat: Bot = () => ({ type: 'bid', bid: 99 });
  const runner = new MatchRunner({
    settings: DEFAULT_SETTINGS,
    random: seededSource(3),
    bots: { south: cheat, east: cheat, north: cheat, west: cheat },
  });
  runner.startDeal();
  expect(() => runner.playBot()).toThrow('illegal move: MSG-6');
});
