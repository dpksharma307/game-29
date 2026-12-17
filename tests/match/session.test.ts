import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { DECK } from '../../src/engine/cards';
import { GameSession, REVEAL_PAUSE, type Snapshot } from '../../src/match/session';
import { pick } from '../support/random-play';
import { seededSource } from '../support/seeded';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

/** Plays until the match is won, with South choosing at random. */
function playMatch(seed: number, onChange: (snapshot: Snapshot) => void) {
  const random = seededSource(seed + 5000);
  const session = new GameSession({ random: seededSource(seed) });
  session.subscribe(() => {
    onChange(session.getSnapshot());
  });
  session.start();
  for (let steps = 0; steps < 100_000; steps++) {
    const { view, actions, trickWinner } = session.getSnapshot();
    if (actions.length > 0) {
      expect(session.act(pick(actions, random))).toBeNull();
    } else if (view.deal?.stage.name === 'finished' && !trickWinner) {
      if (view.matchWinner) return session;
      session.startDeal();
    } else {
      vi.advanceTimersToNextTimer();
    }
  }
  throw new Error('The match does not end');
}

test('20 matches can be played to the end', () => {
  for (let seed = 1; seed <= 20; seed++) {
    let finishedTricks = 0;
    const session = playMatch(seed, ({ trickWinner, trick }) => {
      if (!trickWinner) return;
      finishedTricks++;
      expect(trick).toHaveLength(4);
    });
    expect(finishedTricks % 8).toBe(0);
    expect(session.getSnapshot().actions).toEqual([]);
  }
});

test('the screen never shows that nothing happened, which would betray a declined pair', () => {
  for (let seed = 1; seed <= 20; seed++) {
    playMatch(seed, (snapshot) => {
      const stage = snapshot.view.deal?.stage;
      if (stage?.name === 'playing' && stage.tricks.length > 0) {
        expect(snapshot.events.length).toBeGreaterThan(0);
      }
    });
  }
});

test('LOOK-1: the last finished trick stays available, also after a new deal starts', () => {
  let finished: Snapshot['lastTrick'] = null;
  let duringAuction = 0;
  playMatch(1, ({ view, trick, trickWinner, lastTrick }) => {
    if (trickWinner) finished = { winner: trickWinner, cards: trick };
    expect(lastTrick).toEqual(finished);
    if (view.deal?.stage.name === 'auction' && lastTrick) duringAuction++;
  });
  expect(duringAuction).toBeGreaterThan(0);
  expect(new GameSession({ random: seededSource(1) }).getSnapshot().lastTrick).toBeNull();
});

test('the hand is sorted by suit, then from high to low', () => {
  const session = new GameSession({ random: seededSource(1) });
  session.start();
  vi.advanceTimersToNextTimer();
  const { hand } = session.getSnapshot();
  expect(hand).toHaveLength(4);
  // The deck is listed in the same order.
  expect(hand).toEqual(DECK.filter((card) => hand.includes(card)));
});

test('a stopped session does nothing until it is started again', () => {
  const session = new GameSession({ random: seededSource(1) });
  session.start();
  session.stop();
  vi.advanceTimersByTime(60_000);
  expect(session.getSnapshot().view.deal).toBeNull();
  session.start();
  vi.advanceTimersByTime(0);
  expect(session.getSnapshot().view.deal).not.toBeNull();
});

test('an illegal action is refused and changes nothing', () => {
  for (let seed = 1; ; seed++) {
    const session = new GameSession({ random: seededSource(seed) });
    session.start();
    while (session.getSnapshot().actions.length === 0) vi.advanceTimersToNextTimer();
    if (!session.getSnapshot().actions.some((action) => action.type === 'bid')) continue;
    const before = session.getSnapshot();
    expect(session.act({ type: 'bid', bid: 40 })).toEqual({ id: 'MSG-6', highestBid: 28 });
    expect(session.getSnapshot()).toBe(before);
    return;
  }
});

test('a stopped session goes on where it was, and no bot acts in between', () => {
  const session = new GameSession({ random: seededSource(4) });
  session.start();
  for (let steps = 0; steps < 12; steps++) {
    const { actions } = session.getSnapshot();
    if (actions[0]) session.act(actions[0]);
    const before = session.getSnapshot();
    session.stop();
    vi.advanceTimersByTime(60_000);
    expect(session.getSnapshot()).toBe(before);
    session.start();
    vi.advanceTimersToNextTimer();
  }
  expect(session.getSnapshot().view.deal).not.toBeNull();
});

test('REVEAL-2: the game waits while trump is revealed, whoever asked', () => {
  const askers = new Set<string>();
  for (let seed = 1; seed <= 10; seed++) {
    const random = seededSource(seed);
    const session = new GameSession({ random: seededSource(seed) });
    session.start();
    for (let steps = 0; steps < 2000; steps++) {
      const { actions, reveal, view, trickWinner } = session.getSnapshot();
      if (reveal) {
        const before = session.getSnapshot();
        expect(actions).toEqual([]);
        expect(view.deal?.stage).toMatchObject({ trump: reveal.trump, trumpRevealed: true });
        vi.advanceTimersByTime(REVEAL_PAUSE - 1);
        expect(session.getSnapshot()).toBe(before);
        vi.advanceTimersByTime(1);
        expect(session.getSnapshot().reveal).toBeNull();
        askers.add(reveal.seat);
      } else if (actions.length > 0) {
        const ask = actions.find((action) => action.type === 'ask-for-trump');
        expect(session.act(ask ?? pick(actions, random))).toBeNull();
      } else if (view.deal?.stage.name === 'finished' && !trickWinner) {
        if (view.matchWinner) break;
        session.startDeal();
      } else vi.advanceTimersToNextTimer();
    }
    session.stop();
  }
  expect([...askers].sort()).toEqual(['east', 'north', 'south', 'west']);
});
