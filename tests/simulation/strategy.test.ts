import { expect, test } from 'vitest';
import type { Bot } from '../../src/bots/bot';
import { randomBot } from '../../src/bots/random';
import { strategicBot } from '../../src/bots/strategic';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { SeatView } from '../../src/engine/view';
import { randomBelow } from '../../src/match/random';
import { MatchRunner } from '../../src/match/runner';
import { seededSource } from '../support/seeded';

// The bots were tuned on other seeds, so these measure them on deals they have not met.
const FIRST_SEED = 1;

/** Plays one match to the end, and passes on South's view of each finished deal. */
function playMatch(seed: number, southNorth: Bot, eastWest: Bot, onDeal?: (view: SeatView) => void) {
  const runner = new MatchRunner({
    settings: DEFAULT_SETTINGS,
    random: seededSource(seed),
    bots: { south: southNorth, north: southNorth, east: eastWest, west: eastWest },
  });
  for (;;) {
    const { matchWinner } = runner.view('south');
    if (matchWinner) return matchWinner;
    runner.startDeal();
    while (runner.seatToAct) runner.playBot();
    onDeal?.(runner.view('south'));
  }
}

test('strategic bots win at least 90% of 1,000 matches against random bots', () => {
  let wins = 0;
  for (let i = 0; i < 1000; i++) {
    const random = seededSource(FIRST_SEED + 100_000 + i);
    const opponent = randomBot((limit) => randomBelow(limit, random));
    const sitsSouth = i % 2 === 0;
    const winner = sitsSouth
      ? playMatch(FIRST_SEED + i, strategicBot, opponent)
      : playMatch(FIRST_SEED + i, opponent, strategicBot);
    if (winner === (sitsSouth ? 'south-north' : 'east-west')) wins++;
  }
  console.log(`Strategic bots won ${String(wins)} of 1,000 matches against random bots.`);
  expect(wins).toBeGreaterThanOrEqual(900);
});

test('strategic bots make at least half their bids against each other, and choose quickly', () => {
  const seen = { made: 0, failed: 0, cancelled: 0 };
  let choices = 0;
  let time = 0;
  const timed: Bot = (view, actions) => {
    const start = performance.now();
    const action = strategicBot(view, actions);
    time += performance.now() - start;
    choices++;
    return action;
  };
  for (let i = 0; i < 300; i++) {
    playMatch(FIRST_SEED + i, timed, timed, ({ deal }) => {
      if (deal?.stage.name === 'finished') seen[deal.stage.outcome]++;
    });
  }
  const rate = seen.made / (seen.made + seen.failed);
  const average = time / choices;
  console.log(`Bids made: ${(rate * 100).toFixed(1)}%.`, seen, `${average.toFixed(3)} ms a choice.`);
  expect(rate).toBeGreaterThanOrEqual(0.5);
  expect(average).toBeLessThan(5);
});
