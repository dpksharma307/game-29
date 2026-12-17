import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { strategicBot } from '../../src/bots/strategic';
import type { Settings } from '../../src/engine/settings';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { MatchState } from '../../src/engine/state';
import { recordFromText, recordToText } from '../../src/match/record';
import { MatchRunner } from '../../src/match/runner';
import { Saves, type TextStore } from '../../src/match/saves';
import { GameSession, openSavedMatch } from '../../src/match/session';
import { ALL_SETTINGS, pick } from '../support/random-play';
import { seededSource } from '../support/seeded';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const MATCH = '29.match';
const BOTS = { south: strategicBot, east: strategicBot, north: strategicBot, west: strategicBot };

function memoryStore() {
  const texts = new Map<string, string>();
  const store: TextStore = {
    getItem: (key) => texts.get(key) ?? null,
    setItem: (key, text) => texts.set(key, text),
    removeItem: (key) => texts.delete(key),
  };
  return { texts, saves: new Saves(() => store) };
}

/** Plays with South choosing at random until `stop` says so, or the match ends. */
function playSession(session: GameSession, seed: number, stop: (session: GameSession) => boolean) {
  const random = seededSource(seed);
  session.start();
  for (let steps = 0; steps < 100_000 && !stop(session); steps++) {
    const { view, actions, trickWinner } = session.getSnapshot();
    if (actions.length > 0) session.act(pick(actions, random));
    else if (view.deal?.stage.name === 'finished' && !trickWinner) {
      if (view.matchWinner) return;
      session.startDeal();
    } else vi.advanceTimersToNextTimer();
  }
  session.stop();
}

test.each(ALL_SETTINGS)('a match resumes exactly after any action, with %j', (settings) => {
  let state: MatchState | undefined;
  const runner = new MatchRunner({
    settings,
    random: seededSource(11),
    bots: BOTS,
    observe: (next) => (state = next),
  });
  for (let deals = 0; deals < 4 && !runner.view('south').matchWinner; deals++) {
    runner.startDeal();
    while (runner.seatToAct) {
      runner.playBot();
      let resumedState: MatchState | undefined;
      const record = recordFromText(recordToText(runner.record));
      const resumed = MatchRunner.resume(record, {
        random: seededSource(0),
        bots: BOTS,
        observe: (next) => (resumedState = next),
      });
      expect(resumedState).toEqual(state);
      expect(resumed.lastEvents).toEqual(runner.lastEvents);
      expect(resumed.lastTrick).toEqual(runner.lastTrick);
    }
  }
});

test('LOOK-1: the last trick is still there after a reload in the next auction', () => {
  const { saves } = memoryStore();
  const session = new GameSession({ random: seededSource(2), saves });
  playSession(session, 2, (s) => {
    const { view, lastTrick } = s.getSnapshot();
    return view.deal?.stage.name === 'auction' && lastTrick !== null;
  });
  const { lastTrick } = session.getSnapshot();
  expect(lastTrick).not.toBeNull();
  expect(openSavedMatch(saves).session?.getSnapshot().lastTrick).toEqual(lastTrick);
});

test('opening the saved match shows the same as before, whatever was going on', () => {
  for (let steps = 1; steps < 150; steps += 3) {
    const { saves } = memoryStore();
    const session = new GameSession({ random: seededSource(9), saves });
    let left = steps;
    playSession(session, 9, () => left-- === 0);
    if (!session.getSnapshot().view.deal) continue;
    const { session: resumed, damaged } = openSavedMatch(saves);
    expect(damaged).toBe(false);
    // A trick still on the table is shown again from the start of its pause.
    resumed?.start();
    const before = session.getSnapshot();
    const after = resumed?.getSnapshot();
    expect(after?.view).toEqual(before.view);
    expect(after?.hand).toEqual(before.hand);
    expect(after?.events).toEqual(before.events);
    resumed?.stop();
  }
});

/** The text of a save in the middle of the second deal. */
function savedText(): string {
  const { texts, saves } = memoryStore();
  const session = new GameSession({ random: seededSource(5), saves });
  let deals = 0;
  let wasAuction = false;
  playSession(session, 5, (s) => {
    const { view } = s.getSnapshot();
    const isAuction = view.deal?.stage.name === 'auction';
    if (isAuction && !wasAuction) deals++;
    wasAuction = isAuction;
    return deals === 2 && view.deal?.stage.name === 'playing';
  });
  return texts.get(MATCH) ?? '';
}

interface Draft {
  version: unknown;
  settings: unknown;
  firstDealer: unknown;
  steps: { deck?: string[]; seat?: string; action?: Record<string, unknown> }[];
  gamePoints: Record<string, number>;
}

/** Takes the first step of a kind out of the draft, which must have one. */
const actionOf = (draft: Draft) => draft.steps.find((step) => step.action);

test.each<[string, (draft: Draft) => unknown]>([
  ['an older version', (draft) => ({ ...draft, version: 1 })],
  ['no settings', (draft) => ({ ...draft, settings: undefined })],
  ['unknown settings', (draft) => ({ ...draft, settings: { ...DEFAULT_SETTINGS, minimumBid: 3 } })],
  ['the old minimum of 15', (draft) => ({ ...draft, settings: { ...DEFAULT_SETTINGS, minimumBid: 15 } })],
  ['an unknown match length', (draft) => ({ ...draft, settings: { ...DEFAULT_SETTINGS, matchLength: 4 } })],
  ['an unknown dealer', (draft) => ({ ...draft, firstDealer: 'up' })],
  ['no steps', (draft) => ({ ...draft, steps: undefined })],
  ['a repeated card', (draft) => {
    const deck = draft.steps[0]?.deck;
    if (deck?.[1]) deck[0] = deck[1];
    return draft;
  }],
  ['an unknown card', (draft) => {
    const deck = draft.steps[0]?.deck;
    if (deck) deck[0] = '1♠';
    return draft;
  }],
  ['an illegal action', (draft) => {
    const step = actionOf(draft);
    if (step) step.action = { type: 'bid', bid: 99 };
    return draft;
  }],
  ['an action of the wrong player', (draft) => {
    const step = actionOf(draft);
    if (step) step.seat = step.seat === 'south' ? 'north' : 'south';
    return draft;
  }],
  ['an unknown action', (draft) => {
    const step = actionOf(draft);
    if (step) step.action = { type: 'peek' };
    return draft;
  }],
  ['no action', (draft) => ({ ...draft, steps: [...draft.steps, {}] })],
  ['an unfinished deal before the next', (draft) => ({ ...draft, steps: [draft.steps[0], ...draft.steps] })],
  ['another score', (draft) => ({ ...draft, gamePoints: { 'south-north': 5, 'east-west': 0 } })],
  ['nothing', () => null],
  ['a number', () => 29],
])('a damaged save with %s is noticed', (_, damage) => {
  const { texts, saves } = memoryStore();
  const text = savedText();
  texts.set(MATCH, text);
  const good = openSavedMatch(saves);
  expect(good.damaged).toBe(false);
  expect(good.session).not.toBeNull();

  texts.set(MATCH, JSON.stringify(damage(JSON.parse(text) as Draft)));
  expect(openSavedMatch(saves)).toEqual({ session: null, damaged: true });
});

test.each(['', '{', 'hello'])('a save with the text "%s" is noticed', (text) => {
  const { texts, saves } = memoryStore();
  texts.set(MATCH, text);
  expect(openSavedMatch(saves)).toEqual({ session: null, damaged: true });
});

test('without a save there is nothing to open, and nothing is damaged', () => {
  const { saves } = memoryStore();
  expect(openSavedMatch(saves)).toEqual({ session: null, damaged: false });
  playSession(new GameSession({ random: seededSource(1), saves }), 1, (s) => s.getSnapshot().view.deal !== null);
  expect(openSavedMatch(saves).session).not.toBeNull();
  saves.clearMatch();
  expect(openSavedMatch(saves)).toEqual({ session: null, damaged: false });
});

test('a match saved by the version published on 2026-12-16 goes on', () => {
  const { texts, saves } = memoryStore();
  texts.set(MATCH, readFileSync('tests/match/saves/version-2.json', 'utf8'));
  const { session, damaged } = openSavedMatch(saves);
  expect(damaged).toBe(false);
  if (!session) throw new Error('No match');
  playSession(session, 1, (s) => s.getSnapshot().actions.length > 0);
  const { view, hand } = session.getSnapshot();
  expect(view).toMatchObject({
    seat: 'south',
    dealer: 'west',
    gamePoints: { 'south-north': -1, 'east-west': 0 },
    // It is from before SET-5 and SET-7, so it is a match to 6 without doubling.
    settings: { minimumBid: 17, direction: 'clockwise', lastTrickPoint: true, matchLength: 6, doubling: false },
  });
  expect(hand).toEqual(['K♠', '7♠', '10♥', 'Q♥', '10♣']);
  playSession(session, 1, () => false);
  expect(session.getSnapshot().view.matchWinner).not.toBeNull();
});

const refuse = () => {
  throw new Error('Storage is blocked');
};

test.each<[string, () => TextStore]>([
  ['opening', refuse],
  ['reading and writing', () => ({ getItem: refuse, setItem: refuse, removeItem: refuse })],
  ['writing', () => ({ getItem: () => null, setItem: refuse, removeItem: () => undefined })],
])('when %s storage is blocked, the game still plays and knows that it is not saved', (_, open) => {
  const saves = new Saves(open);
  expect(saves.working).toBe(false);
  expect(saves.loadSettings()).toEqual(DEFAULT_SETTINGS);
  saves.saveSettings(DEFAULT_SETTINGS);
  saves.clearMatch();
  expect(openSavedMatch(saves)).toEqual({ session: null, damaged: false });
  const session = new GameSession({ random: seededSource(1), saves });
  playSession(session, 1, () => false);
  expect(session.getSnapshot().view.matchWinner).not.toBeNull();
  expect(saves.working).toBe(false);
});

test('SET-1, SET-2, SET-3, SET-5, SET-7: the settings used last are remembered, and damaged ones are not', () => {
  const { texts, saves } = memoryStore();
  expect(saves.working).toBe(true);
  expect(saves.loadSettings()).toEqual(DEFAULT_SETTINGS);
  const own: Settings = {
    minimumBid: 17,
    direction: 'clockwise',
    lastTrickPoint: true,
    matchLength: 3,
    doubling: true,
    turnTime: 60,
  };
  saves.saveSettings(own);
  expect(saves.loadSettings()).toEqual(own);
  expect(new GameSession({ settings: own }).getSnapshot().view.settings).toEqual(own);
  texts.set('29.settings', '{"minimumBid":1}');
  expect(saves.loadSettings()).toEqual(DEFAULT_SETTINGS);
});
