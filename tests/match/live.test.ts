import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { pairHolder, pairMayExist } from '../../src/engine/pair';
import { TRUMPS } from '../../src/engine/cards';
import { SEATS, type Seat } from '../../src/engine/seats';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import { BOT_PAUSE, LiveMatch, PAIR_WAIT, TRICK_PAUSE } from '../../src/match/live';
import type { MatchRecord } from '../../src/match/record';
import { checkHidesSecrets } from '../support/hidden';
import { Follower } from '../support/follower';
import { pick } from '../support/random-play';
import { seededSource } from '../support/seeded';
import { findTwins } from '../support/twins';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const PLACINGS: readonly (readonly Seat[])[] = [
  ['west'],
  ['south', 'north'],
  ['south', 'east'],
  ['east', 'north', 'west'],
  SEATS,
];

test.each(PLACINGS.map((people) => [people]))(
  'INV-5, PAIR-9: with people in %j, no screen gets a secret and every wait fits what can be seen',
  (people) => {
    const waits = { [TRICK_PAUSE]: 0, [PAIR_WAIT]: 0 };
    for (let seed = 1; seed <= 6; seed++) playMatch(people, seed, waits);
    expect(waits[TRICK_PAUSE]).toBeGreaterThan(100);
    expect(waits[PAIR_WAIT]).toBeGreaterThan(5);
  },
);

/** Plays at random, checks every screen, and counts how long each trick stayed. */
function playMatch(people: readonly Seat[], seed: number, waits: Record<number, number>) {
  const random = seededSource(seed);
  const follower = new Follower();
  const match = new LiveMatch({ people, equalPairWait: true, save: follower.follow, random });
  match.subscribe(() => {
    for (const seat of people) {
      const snapshot = match.look(seat);
      checkHidesSecrets(follower.state, seat, { ...snapshot, lastTrick: null });
      const stage = follower.state.deal?.stage;
      const offered = stage?.name === 'playing' && stage.pairOfferedTo === seat;
      expect(snapshot.actions.some((action) => action.type === 'declare-pair')).toBe(offered);
      if (snapshot.trickWinner && !offered) expect(snapshot.actions).toEqual([]);
    }
  });

  match.start();
  vi.advanceTimersByTime(0);
  for (let steps = 0; !match.look('south').view.matchWinner; steps++) {
    if (steps > 100_000) throw new Error('The match does not end');
    const { view, trickWinner } = match.look('south');
    const stage = follower.state.deal?.stage;
    if (trickWinner && stage?.name === 'playing') {
      const pause = pairMayExist(stage) ? PAIR_WAIT : TRICK_PAUSE;
      // Nobody answers an offer here, so the wait always runs to its end.
      vi.advanceTimersByTime(pause - 1);
      expect(match.look('south').trickWinner).toBe(trickWinner);
      vi.advanceTimersByTime(1);
      expect(match.look('south').trickWinner).not.toBe(trickWinner);
      waits[pause] = (waits[pause] ?? 0) + 1;
      continue;
    }
    const seat = people.find((person) => match.look(person).actions.length > 0);
    if (seat) expect(match.act(seat, pick(match.look(seat).actions, random))).toBeNull();
    else if (view.deal?.stage.name === 'finished' && !trickWinner) match.startDeal();
    else vi.advanceTimersToNextTimer();
  }
  match.stop();
  expect(follower.actors).toEqual(new Set(SEATS));
}

test('PAIR-9: the wait follows what can be seen, and covers every pair', () => {
  const contract = { trump: '♠', trumpRevealed: true, pairDeclaredBy: null, tricks: [] } as const;
  const trickWith = (card: 'K♠' | 'Q♠' | '7♠') => ({
    winner: 'south' as const,
    cards: [{ seat: 'south' as const, card, trumpPower: true }],
  });
  expect(pairMayExist(contract)).toBe(true);
  expect(pairMayExist({ ...contract, trumpRevealed: false })).toBe(false);
  expect(pairMayExist({ ...contract, trump: 'joker' })).toBe(false);
  expect(pairMayExist({ ...contract, pairDeclaredBy: 'east' })).toBe(false);
  expect(pairMayExist({ ...contract, tricks: [trickWith('K♠')] })).toBe(false);
  expect(pairMayExist({ ...contract, tricks: [trickWith('Q♠')] })).toBe(false);
  const tricks = (count: number) => Array.from({ length: count }, () => trickWith('7♠'));
  expect(pairMayExist({ ...contract, tricks: tricks(6) })).toBe(true);
  expect(pairMayExist({ ...contract, tricks: tricks(7) })).toBe(false);

  // Whoever is offered a pair, the others wait because of what they can see.
  const hands = { south: [], east: ['K♠', 'Q♠'], north: [], west: [] } as const;
  expect(pairHolder(contract, hands, 'west')).toBe('east');
  for (const { withPair } of findTwins(20)) {
    const match = new LiveMatch({ people: SEATS, equalPairWait: true, record: withPair });
    const stage = match.look('south').view.deal?.stage;
    expect(stage?.name === 'playing' && pairMayExist(stage)).toBe(true);
  }
});

test('PAIR-9: a declaration ends the wait at once', () => {
  for (const { withPair, holder, leader } of findTwins(10)) {
    const match = new LiveMatch({ people: SEATS, equalPairWait: true, record: withPair });
    match.start();
    vi.advanceTimersByTime(1000);
    expect(match.act(holder, { type: 'declare-pair' })).toBeNull();
    const { trickWinner, events, actions } = match.look(leader);
    expect(trickWinner).toBeNull();
    expect(events).toMatchObject([{ type: 'pair-declared', seat: holder }]);
    expect(actions.length).toBeGreaterThan(0);
    match.stop();
  }
});

test('PAIR-3, PAIR-9: no answer means not now, and keeps the pair', () => {
  for (const { withPair, holder, leader } of findTwins(10)) {
    const match = new LiveMatch({ people: SEATS, equalPairWait: true, record: withPair });
    match.start();
    vi.advanceTimersByTime(PAIR_WAIT);
    expect(match.look(leader).actions.some((action) => action.type === 'play')).toBe(true);
    const stage = match.look(holder).view.deal?.stage;
    expect(stage).toMatchObject({ pairDeclaredBy: null, pairOffered: false });
    match.stop();
  }
});

test('TRUMP-3, DOUBLE-2: until the bidder is asked, no trump changes what the others are sent, or when', () => {
  let answers = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const follower = new Follower();
    let record: MatchRecord | undefined;
    const save = (next: MatchRecord) => {
      record = { ...next, steps: [...next.steps] };
      follower.follow(next);
    };
    const match = new LiveMatch({
      people: ['south'],
      settings: { ...DEFAULT_SETTINGS, doubling: true },
      save,
      random: seededSource(seed),
    });
    match.start();
    while (follower.actors.size === 0 || follower.state.deal?.stage.name !== 'doubling') {
      const [action] = match.look('south').actions;
      if (action) match.act('south', action);
      else vi.advanceTimersByTime(BOT_PAUSE);
      if (follower.state.deal?.stage.name === 'playing') throw new Error('Nobody was asked');
    }
    match.stop();
    const { stage } = follower.state.deal;
    if (!record || stage.bidder === 'south') continue;
    const found = record;
    const last = found.steps.length - 1;
    const logs = TRUMPS.map((trump) => {
      const log: string[] = [];
      const twin = new LiveMatch({
        people: ['south'],
        record: {
          ...found,
          steps: found.steps.map((step, index) =>
            index === last ? { seat: stage.bidder, action: { type: 'choose-trump', trump } } : step,
          ),
        },
        random: seededSource(seed),
      });
      const start = Date.now();
      const note = () => {
        log.push(`${String(Date.now() - start)} ${JSON.stringify(twin.look('south'))}`);
      };
      twin.subscribe(note);
      twin.start();
      vi.advanceTimersByTime(0);
      for (let waits = 0; waits < 3; waits++) {
        const now = twin.look('south').view.deal?.stage;
        if (now?.name !== 'doubling' || now.turn === stage.bidder) break;
        if (twin.turn === 'south') twin.act('south', { type: 'decline-double' });
        else {
          // Every bot takes the same time for its answer.
          const { length } = log;
          vi.advanceTimersByTime(BOT_PAUSE - 1);
          expect(log).toHaveLength(length);
          vi.advanceTimersByTime(1);
          expect(log.length).toBeGreaterThan(length);
          answers++;
        }
      }
      twin.stop();
      return log;
    });
    for (const log of logs) expect(log).toEqual(logs[0]);
  }
  expect(answers).toBeGreaterThan(100);
});

test('someone whose turn it is not cannot act', () => {
  const [twins] = findTwins(1);
  if (!twins) throw new Error('No twins');
  const match = new LiveMatch({ people: SEATS, equalPairWait: true, record: twins.withPair });
  for (const seat of SEATS.filter((other) => other !== twins.holder)) {
    expect(() => match.act(seat, { type: 'declare-pair' })).toThrow('cannot act now');
  }
});
