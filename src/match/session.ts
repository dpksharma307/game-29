import { strategicBot } from '../bots/strategic';
import type { Action, GameEvent, Refusal } from '../engine/actions';
import { ranksAbove, suitOf, SUITS, type Card } from '../engine/cards';
import type { Seat } from '../engine/seats';
import { DEFAULT_SETTINGS } from '../engine/settings';
import type { PlayedCard, Trick } from '../engine/state';
import type { SeatView } from '../engine/view';
import { cryptoSource, type RandomSource } from './random';
import { MatchRunner } from './runner';

/** How long a bot seems to think, in milliseconds. */
export const BOT_PAUSE = 700;
/** How long a finished trick stays on the table. */
export const TRICK_PAUSE = 1500;

/** Everything the screen shows. It holds only what South may know. */
export interface Snapshot {
  readonly view: SeatView;
  /** South's cards, sorted for reading. */
  readonly hand: readonly Card[];
  /** What South may do now. Empty while others act. */
  readonly actions: readonly Action[];
  /** The cards on the table: the current trick, or the one that has just finished. */
  readonly trick: readonly PlayedCard[];
  /** Set while a finished trick is still on the table. */
  readonly trickWinner: Seat | null;
  /** The last finished trick of the match. A new deal does not clear it (LOOK-1). */
  readonly lastTrick: Trick | null;
  /** The latest things that happened. */
  readonly events: readonly GameEvent[];
}

const HUMAN = 'south';

/** Runs one match for a person in South and three bots, at a pace that can be followed. */
export class GameSession {
  readonly #runner: MatchRunner;
  readonly #listeners = new Set<() => void>();
  #events: readonly GameEvent[] = [];
  #showingTrick = false;
  #lastTrick: Trick | null = null;
  #snapshot: Snapshot;
  /** The next step, kept so that it can resume after a stop. */
  #next: { run: () => void; delay: number } | null;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(random: RandomSource = cryptoSource) {
    this.#runner = new MatchRunner({
      settings: DEFAULT_SETTINGS,
      random,
      bots: { east: strategicBot, north: strategicBot, west: strategicBot },
    });
    this.#snapshot = this.#look();
    this.#next = { run: this.startDeal, delay: 0 };
  }

  subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  getSnapshot = () => this.#snapshot;

  /** Starts or resumes the match. */
  start(): void {
    if (this.#next) this.#schedule(this.#next.run, this.#next.delay);
  }

  /** Stops the clock, for example when the screen closes. */
  stop(): void {
    clearTimeout(this.#timer);
  }

  startDeal = () => {
    this.#events = [];
    this.#runner.startDeal();
    this.#continue();
  };

  /** Carries out South's action, or returns why it is illegal. */
  act(action: Action): Refusal | null {
    const step = this.#runner.act(HUMAN, action);
    if (step.refusal) return step.refusal;
    this.#after(step.events);
    return null;
  }

  #schedule(run: () => void, delay: number): void {
    clearTimeout(this.#timer);
    this.#next = { run, delay };
    this.#timer = setTimeout(() => {
      this.#next = null;
      run();
    }, delay);
  }

  #after(events: readonly GameEvent[]): void {
    // A declined pair has no events. The screen must not change, or it would
    // tell the player that there was a pair (PAIR-7).
    if (events.length > 0) this.#events = events;
    if (events.some((event) => event.type === 'trick-won')) {
      this.#showingTrick = true;
      this.#publish();
      this.#schedule(() => {
        this.#showingTrick = false;
        this.#continue();
      }, TRICK_PAUSE);
    } else {
      this.#continue();
    }
  }

  #continue(): void {
    const seat = this.#runner.seatToAct;
    if (seat && this.#runner.isBot(seat)) {
      if (this.#runner.legalActions(seat).some((action) => action.type === 'decline-pair')) {
        // Decided without a pause of its own, so that the timing gives nothing away.
        this.#after(this.#runner.playBot());
        return;
      }
      this.#schedule(() => {
        this.#after(this.#runner.playBot());
      }, BOT_PAUSE);
    }
    this.#publish();
  }

  #publish(): void {
    this.#snapshot = this.#look();
    for (const listener of this.#listeners) listener();
  }

  #look(): Snapshot {
    const view = this.#runner.view(HUMAN);
    const stage = view.deal?.stage;
    const inPlay = stage?.name === 'playing' || stage?.name === 'finished' ? stage : null;
    this.#lastTrick = inPlay?.tricks.at(-1) ?? this.#lastTrick;
    const shown = this.#showingTrick ? this.#lastTrick : null;
    return {
      view,
      hand: sortHand(view.deal?.hand ?? []),
      actions: this.#showingTrick ? [] : this.#runner.legalActions(HUMAN),
      trick: shown?.cards ?? (inPlay?.name === 'playing' ? inPlay.trick : []),
      trickWinner: shown?.winner ?? null,
      lastTrick: this.#lastTrick,
      events: this.#events,
    };
  }
}

/** By suit, then from high to low. */
function sortHand(hand: readonly Card[]): Card[] {
  return [...hand].sort((a, b) => {
    const bySuit = SUITS.indexOf(suitOf(a)) - SUITS.indexOf(suitOf(b));
    return bySuit || (ranksAbove(a, b) ? -1 : 1);
  });
}
