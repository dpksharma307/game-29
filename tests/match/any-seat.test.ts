import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { applyAction, legalActions, newMatch, startDeal } from '../../src/engine/match';
import { SEATS, type Direction, type Seat } from '../../src/engine/seats';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { MatchState } from '../../src/engine/state';
import type { MatchRecord } from '../../src/match/record';
import { Saves } from '../../src/match/saves';
import { GameSession, openSavedMatch } from '../../src/match/session';
import { checkHidesSecrets } from '../support/hidden';
import { pick } from '../support/random-play';
import { seededSource } from '../support/seeded';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

/** Follows a session by its saves, to know the full state that its screen must not show. */
class Follower extends Saves {
  state: MatchState | undefined;
  readonly actors = new Set<Seat>();
  #done = 0;

  constructor() {
    super(() => ({ getItem: () => null, setItem: () => undefined, removeItem: () => undefined }));
  }

  override saveMatch({ settings, firstDealer, steps }: MatchRecord): void {
    this.state ??= newMatch(settings, firstDealer);
    for (const step of steps.slice(this.#done)) {
      if ('deck' in step) {
        this.state = startDeal(this.state, step.deck);
      } else {
        const result = applyAction(this.state, step.seat, step.action);
        if (!result.ok) throw new Error('The session saved an illegal action');
        this.state = result.state;
        this.actors.add(step.seat);
      }
    }
    this.#done = steps.length;
  }
}

const DIRECTIONS: readonly Direction[] = ['counter-clockwise', 'clockwise'];

test.each(SEATS.flatMap((seat) => DIRECTIONS.map((direction) => [seat, direction] as const)))(
  'TABLE-1, INV-5: a person in %s plays a match, %s, and their screen never gets a secret',
  (seat, direction) => {
    const random = seededSource(40);
    const follower = new Follower();
    const session = new GameSession({
      seat,
      settings: { ...DEFAULT_SETTINGS, direction },
      saves: follower,
      random: seededSource(4),
    });
    let checked = 0;
    session.subscribe(() => {
      const { state } = follower;
      if (!state) throw new Error('Nothing was saved');
      // The last trick may be from the deal before, and its cards are dealt again since.
      const shown = { ...session.getSnapshot(), lastTrick: null };
      expect(shown.view.seat).toBe(seat);
      checkHidesSecrets(state, seat, shown);
      if (shown.actions.length > 0) expect(shown.actions).toEqual(legalActions(state, seat));
      checked++;
    });

    session.start();
    for (let steps = 0; !session.getSnapshot().view.matchWinner; steps++) {
      if (steps > 100_000) throw new Error('The match does not end');
      const { actions, view, trickWinner } = session.getSnapshot();
      if (actions.length > 0) expect(session.act(pick(actions, random))).toBeNull();
      else if (view.deal?.stage.name === 'finished' && !trickWinner) session.startDeal();
      else vi.advanceTimersToNextTimer();
    }
    session.stop();
    expect(checked).toBeGreaterThan(100);
    expect(follower.actors).toEqual(new Set(SEATS));
  },
);

test('a saved match goes on from the same seat', () => {
  const texts = new Map<string, string>();
  const saves = new Saves(() => ({
    getItem: (key) => texts.get(key) ?? null,
    setItem: (key, text) => texts.set(key, text),
    removeItem: (key) => texts.delete(key),
  }));
  const session = new GameSession({ seat: 'west', saves, random: seededSource(4) });
  session.start();
  for (let steps = 0; steps < 100 && session.getSnapshot().actions.length === 0; steps++) {
    vi.advanceTimersToNextTimer();
  }
  expect(session.getSnapshot().actions).not.toEqual([]);
  session.stop();
  const resumed = openSavedMatch(saves, 'west').session?.getSnapshot();
  expect(resumed?.view).toEqual(session.getSnapshot().view);
  expect(resumed?.hand).toEqual(session.getSnapshot().hand);
});
