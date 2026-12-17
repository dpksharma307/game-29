import { strategicBot } from '../bots/strategic';
import type { Action, GameEvent, Refusal } from '../engine/actions';
import { ranksAbove, suitOf, SUITS, type Card } from '../engine/cards';
import { SEATS, type Seat } from '../engine/seats';
import { DEFAULT_SETTINGS, type Settings } from '../engine/settings';
import type { PlayedCard, Trick } from '../engine/state';
import type { SeatView } from '../engine/view';
import { cryptoSource, type RandomSource } from './random';
import type { MatchRecord } from './record';
import { MatchRunner } from './runner';
import type { Saves } from './saves';

/** How long a bot seems to think, in milliseconds. */
export const BOT_PAUSE = 700;
/** How long a finished trick stays on the table. */
export const TRICK_PAUSE = 1500;
/** How long everyone waits while trump is revealed. The coin in Reveal.module.css lands within it. */
export const REVEAL_PAUSE = 2800;

export type TrumpRevealed = Extract<GameEvent, { type: 'trump-revealed' }>;

/** Everything the screen shows. It holds only what the person's seat may know. */
export interface Snapshot {
  readonly view: SeatView;
  /** The person's cards, sorted for reading. */
  readonly hand: readonly Card[];
  /** What the person may do now. Empty while others act. */
  readonly actions: readonly Action[];
  /** The cards on the table: the current trick, or the one that has just finished. */
  readonly trick: readonly PlayedCard[];
  /** Set while a finished trick is still on the table. */
  readonly trickWinner: Seat | null;
  /** Set while trump is being revealed. Nobody can act until it is over. */
  readonly reveal: TrumpRevealed | null;
  /** The last finished trick of the match. A new deal does not clear it (LOOK-1). */
  readonly lastTrick: Trick | null;
  /** The latest things that happened. */
  readonly events: readonly GameEvent[];
  /** Everything that has happened in this deal, so that none of it goes unannounced. */
  readonly dealEvents: readonly GameEvent[];
}

interface SessionOptions {
  /** Where the person sits. Bots play the other seats (TABLE-1). */
  seat?: Seat;
  settings?: Settings;
  /** A saved match to go on with. Its own settings are used. */
  record?: MatchRecord;
  /** Where to save the match after every action. */
  saves?: Saves;
  random?: RandomSource;
}

/** Goes on with the saved match, if there is one that can be read. */
export function openSavedMatch(
  saves: Saves,
  seat?: Seat,
): { session: GameSession | null; damaged: boolean } {
  const record = saves.loadMatch();
  if (record === null) return { session: null, damaged: false };
  if (record !== 'damaged') {
    try {
      return { session: new GameSession({ record, saves, ...(seat && { seat }) }), damaged: false };
    } catch {
      // The record can be read, but not played again.
    }
  }
  return { session: null, damaged: true };
}

/** Runs one match for one person and three bots, at a pace that can be followed. */
export class GameSession {
  readonly #runner: MatchRunner;
  readonly #seat: Seat;
  readonly #listeners = new Set<() => void>();
  /** What the table is being held for, so that everyone can see it. */
  #showing: 'trick' | 'reveal' | null = null;
  #snapshot: Snapshot;
  /** The next step, kept so that it can resume after a stop. */
  #next: { run: () => void; delay: number } | null;
  readonly #saves: Saves | undefined;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor({
    seat = 'south',
    settings = DEFAULT_SETTINGS,
    record,
    saves,
    random = cryptoSource,
  }: SessionOptions) {
    this.#seat = seat;
    const options = {
      random,
      bots: Object.fromEntries(
        SEATS.filter((other) => other !== seat).map((other) => [other, strategicBot]),
      ),
    };
    this.#saves = saves;
    this.#runner = record
      ? MatchRunner.resume(record, options)
      : new MatchRunner({ settings, ...options });
    const stage = this.#runner.view(this.#seat).deal?.stage.name;
    if (!stage) {
      this.#next = { run: this.startDeal, delay: 0 };
    } else {
      this.#showing = stage === 'playing' ? toShow(this.#runner.lastEvents) : null;
      this.#next = { run: this.#endShowing, delay: this.#showing ? PAUSES[this.#showing] : 0 };
    }
    this.#snapshot = this.#look();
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

  /** Stops the clock, for example while a panel covers the table. */
  stop(): void {
    clearTimeout(this.#timer);
  }

  startDeal = () => {
    this.#runner.startDeal();
    this.#save();
    this.#continue();
  };

  /** Carries out the person's action, or returns why it is illegal. */
  act(action: Action): Refusal | null {
    const step = this.#runner.act(this.#seat, action);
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

  /** Saves, then shows what the last action led to. */
  #after(events: readonly GameEvent[]): void {
    this.#save();
    this.#showing = toShow(events);
    if (this.#showing) {
      this.#publish();
      this.#schedule(this.#endShowing, PAUSES[this.#showing]);
    } else {
      this.#continue();
    }
  }

  #endShowing = () => {
    this.#showing = null;
    this.#continue();
  };

  #continue = () => {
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
  };

  #save(): void {
    this.#saves?.saveMatch(this.#runner.record);
  }

  #publish(): void {
    this.#snapshot = this.#look();
    for (const listener of this.#listeners) listener();
  }

  #look(): Snapshot {
    const view = this.#runner.view(this.#seat);
    const stage = view.deal?.stage;
    const { lastTrick, lastEvents, dealEvents } = this.#runner;
    const shown = this.#showing === 'trick' ? lastTrick : null;
    return {
      view,
      hand: sortHand(view.deal?.hand ?? []),
      actions: this.#showing ? [] : this.#runner.legalActions(this.#seat),
      trick: shown?.cards ?? (stage?.name === 'playing' ? stage.trick : []),
      trickWinner: shown?.winner ?? null,
      reveal: this.#showing === 'reveal' ? (lastEvents.find(isReveal) ?? null) : null,
      lastTrick,
      events: lastEvents,
      dealEvents,
    };
  }
}

const PAUSES = { trick: TRICK_PAUSE, reveal: REVEAL_PAUSE };

const isReveal = (event: GameEvent): event is TrumpRevealed => event.type === 'trump-revealed';

function toShow(events: readonly GameEvent[]): 'trick' | 'reveal' | null {
  if (events.some(isReveal)) return 'reveal';
  return events.some((event) => event.type === 'trick-won') ? 'trick' : null;
}

/** By suit, then from high to low. */
function sortHand(hand: readonly Card[]): Card[] {
  return [...hand].sort((a, b) => {
    const bySuit = SUITS.indexOf(suitOf(a)) - SUITS.indexOf(suitOf(b));
    return bySuit || (ranksAbove(a, b) ? -1 : 1);
  });
}
