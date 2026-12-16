import { expect, test } from 'vitest';
import type { Bot } from '../../src/bots/bot';
import { winning } from '../../src/bots/knowledge';
import { strategicBot } from '../../src/bots/strategic';
import { pointsOf, suitOf, type Card } from '../../src/engine/cards';
import { teamOf } from '../../src/engine/seats';
import { MatchRunner } from '../../src/match/runner';
import { ALL_SETTINGS, pick } from '../support/random-play';
import { seededSource } from '../support/seeded';

test('a strategic bot never wastes a trick its partner is winning', () => {
  let partnerWinning = 0;
  const waste: string[] = [];

  const watched: Bot = (view, actions) => {
    const action = strategicBot(view, actions);
    const stage = view.deal?.stage;
    if (stage?.name !== 'playing' || stage.pairOffered) return action;
    const best = winning(stage.trick);
    if (!best || best.seat === view.seat || teamOf(best.seat) !== teamOf(view.seat)) return action;
    partnerWinning++;
    const hand = view.deal?.hand.join(' ') ?? '';
    const table = stage.trick.map(({ card }) => card).join(' ');
    if (action.type === 'ask-for-trump') waste.push(`${table}, holding ${hand}: asked for trump`);
    if (action.type !== 'play' || stage.trick.length < 3) return action;

    // Playing last, beating the partner is a waste if a card that does not
    // beat them would have added at least as many points.
    const beatsPartner = (card: Card) => {
      const trumpPower = stage.trumpRevealed && suitOf(card) === stage.trump;
      return winning([...stage.trick, { seat: view.seat, card, trumpPower }])?.seat === view.seat;
    };
    const better = actions.some(
      (other) =>
        other.type === 'play' &&
        !beatsPartner(other.card) &&
        pointsOf(other.card) >= pointsOf(action.card),
    );
    if (beatsPartner(action.card) && better) {
      waste.push(`${table}, holding ${hand}: played ${action.card}, trump ${stage.trump ?? '?'}`);
    }
    return action;
  };

  const random = seededSource(88);
  for (let seed = 1; seed <= 100; seed++) {
    const runner = new MatchRunner({
      settings: pick(ALL_SETTINGS, random),
      random: seededSource(seed),
      bots: { south: watched, east: watched, north: watched, west: watched },
    });
    while (!runner.view('south').matchWinner) {
      runner.startDeal();
      while (runner.seatToAct) runner.playBot();
    }
  }
  expect(partnerWinning).toBeGreaterThan(1000);
  expect(waste.slice(0, 10)).toEqual([]);
});
