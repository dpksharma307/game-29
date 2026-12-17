import { strategicBot } from '../../src/bots/strategic';
import { SEATS, type Seat } from '../../src/engine/seats';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { MatchState, Playing } from '../../src/engine/state';
import type { MatchRecord } from '../../src/match/record';
import { MatchRunner } from '../../src/match/runner';
import { seededSource } from './seeded';

const BOTS = { south: strategicBot, east: strategicBot, north: strategicBot, west: strategicBot };

export interface Twins {
  /** A trick has just ended and the holder is offered a pair. */
  withPair: MatchRecord;
  /** The same, except that the holder's Q of trump is in another hand, so nobody is offered one. */
  without: MatchRecord;
  holder: Seat;
  /** Who won the trick and leads next. */
  leader: Seat;
  /** The two players whose own cards are the same in both. */
  others: readonly Seat[];
}

/** The state that a record leads to. Throws if its actions are not legal. */
export function stateOf(record: MatchRecord): MatchState {
  let state: MatchState | undefined;
  MatchRunner.resume(record, {
    random: seededSource(0),
    bots: {},
    observe: (next) => (state = next),
  });
  if (!state) throw new Error('The record is empty');
  return state;
}

function playingIn(record: MatchRecord): Playing {
  const stage = stateOf(record).deal?.stage;
  if (stage?.name !== 'playing') throw new Error('Nobody is playing');
  return stage;
}

function withCardsSwapped(record: MatchRecord, a: string, b: string): MatchRecord {
  return {
    ...record,
    steps: record.steps.map((step) =>
      'deck' in step
        ? { deck: step.deck.map((card) => (card === a ? b : card === b ? a : card)) as typeof step.deck }
        : step,
    ),
  };
}

/** Finds moments that look the same to two of the players, once with a pair and once without. */
export function findTwins(count: number): Twins[] {
  const found: Twins[] = [];
  for (let seed = 1; found.length < count; seed++) {
    if (seed > 20_000) throw new Error('Not enough twins');
    const runner = new MatchRunner({ settings: DEFAULT_SETTINGS, random: seededSource(seed), bots: BOTS });
    runner.startDeal();
    while (runner.seatToAct) {
      const holder = runner.seatToAct;
      const { actions, seat } = { actions: runner.legalActions(holder), seat: holder };
      if (actions.some((action) => action.type === 'declare-pair')) {
        const twins = twinsOf({ ...runner.record, steps: [...runner.record.steps] }, seat);
        if (twins) found.push(twins);
        break;
      }
      runner.playBot();
    }
  }
  return found;
}

function twinsOf(withPair: MatchRecord, holder: Seat): Twins | null {
  const { deal } = stateOf(withPair);
  const { trump, turn } = playingIn(withPair);
  if (!deal) return null;
  for (const other of SEATS.filter((seat) => seat !== holder)) {
    for (const card of deal.hands[other]) {
      try {
        const without = withCardsSwapped(withPair, `Q${trump}`, card);
        if (playingIn(without).pairOfferedTo) continue;
        const others = SEATS.filter((seat) => seat !== holder && seat !== other);
        return { withPair, without, holder, leader: turn, others };
      } catch {
        // With these cards, something played earlier was illegal.
      }
    }
  }
  return null;
}
