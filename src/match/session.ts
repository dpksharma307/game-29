import type { Action, Refusal } from '../engine/actions';
import type { Seat } from '../engine/seats';
import type { Settings } from '../engine/settings';
import { LiveMatch, type Snapshot } from './live';
import type { RandomSource } from './random';
import type { MatchRecord } from './record';
import type { Saves } from './saves';

export { BOT_PAUSE, REVEAL_PAUSE, TRICK_PAUSE, type Snapshot } from './live';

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

/** A match of one person against three bots, as their screen needs it. */
export class GameSession {
  readonly #match: LiveMatch;
  readonly #seat: Seat;
  /** Kept, because React needs the same object until something changes. */
  #snapshot: Snapshot;

  constructor({ seat = 'south', saves, ...options }: SessionOptions) {
    this.#seat = seat;
    this.#match = new LiveMatch({
      ...options,
      people: [seat],
      save: (record) => saves?.saveMatch(record),
    });
    this.#snapshot = this.#match.look(seat);
    // The first listener, so that the others find the new snapshot.
    this.#match.subscribe(() => {
      this.#snapshot = this.#match.look(seat);
    });
  }

  subscribe = (listener: () => void) => this.#match.subscribe(listener);

  getSnapshot = () => this.#snapshot;

  /** Starts or resumes the match. */
  start(): void {
    this.#match.start();
  }

  /** Stops the clock, for example while a panel covers the table. */
  stop(): void {
    this.#match.stop();
  }

  startDeal = () => {
    this.#match.startDeal();
  };

  /** Carries out the person's action, or returns why it is illegal. */
  act(action: Action): Refusal | null {
    return this.#match.act(this.#seat, action);
  }
}
