import type { Bot } from '../bots/bot';
import type { Action, GameEvent, Refusal } from '../engine/actions';
import { DECK, type Card } from '../engine/cards';
import { applyAction, legalActions, newMatch, startDeal } from '../engine/match';
import { SEATS, type Seat } from '../engine/seats';
import type { Settings } from '../engine/settings';
import type { MatchState, Trick } from '../engine/state';
import { viewFor, type SeatView } from '../engine/view';
import type { MatchRecord, RecordedStep } from './record';
import type { RandomSource } from './random';
import { chooseFirstDealer, shuffle } from './shuffle';

interface RunnerOptions {
  settings: Settings;
  random: RandomSource;
  /** Seats without a bot are played by a person. */
  bots: Readonly<Partial<Record<Seat, Bot>>>;
  /**
   * Receives the full state after every change. For simulations only: it holds
   * every hidden card, so the interface must never use it.
   */
  observe?: (state: MatchState) => void;
}

export type Step =
  | { readonly refusal: Refusal }
  | { readonly refusal: null; readonly events: readonly GameEvent[] };

/** Holds the full state of one match and gives each seat only its own view. It has no rules. */
export class MatchRunner {
  #state: MatchState;
  readonly #bots: Map<Seat, Bot>;
  readonly #options: RunnerOptions;
  readonly #firstDealer: Seat;
  readonly #steps: RecordedStep[] = [];
  #lastEvents: readonly GameEvent[] = [];
  #dealEvents: readonly GameEvent[] = [];
  #lastTrick: Trick | null = null;

  constructor(options: RunnerOptions, firstDealer = chooseFirstDealer(options.random)) {
    this.#options = options;
    this.#bots = new Map(Object.entries(options.bots) as [Seat, Bot][]);
    this.#firstDealer = firstDealer;
    this.#state = newMatch(options.settings, firstDealer);
  }

  /** Plays a recorded match again up to its last step. Throws if the record is not valid. */
  static resume(record: MatchRecord, options: Omit<RunnerOptions, 'settings'>): MatchRunner {
    const runner = new MatchRunner({ ...options, settings: record.settings }, record.firstDealer);
    for (const step of record.steps) {
      if ('deck' in step) {
        runner.#deal(step.deck);
      } else {
        const action = runner.legalActions(step.seat).find((legal) => isSame(legal, step.action));
        if (!action) throw new Error('The record contains an illegal action.');
        runner.act(step.seat, action);
      }
    }
    if (!isSame(runner.#state.gamePoints, record.gamePoints)) {
      throw new Error('The record leads to another score.');
    }
    return runner;
  }

  /** The match so far. It holds every hidden card, so it is only for saving. */
  get record(): MatchRecord {
    const { settings, gamePoints } = this.#state;
    return { settings, firstDealer: this.#firstDealer, steps: this.#steps, gamePoints };
  }

  /** The latest things that happened in this deal, passing over steps without events. */
  get lastEvents(): readonly GameEvent[] {
    return this.#lastEvents;
  }

  /** Everything that has happened in this deal. */
  get dealEvents(): readonly GameEvent[] {
    return this.#dealEvents;
  }

  /** The last finished trick of the match, also after a new deal has started (LOOK-1). */
  get lastTrick(): Trick | null {
    return this.#lastTrick;
  }

  view(seat: Seat): SeatView {
    return viewFor(this.#state, seat);
  }

  legalActions(seat: Seat): readonly Action[] {
    return legalActions(this.#state, seat);
  }

  /** The seat that must act next, or null between deals and after the match. */
  get seatToAct(): Seat | null {
    return SEATS.find((seat) => this.legalActions(seat).length > 0) ?? null;
  }

  startDeal(): void {
    this.#deal(shuffle(DECK, this.#options.random));
  }

  #deal(deck: readonly Card[]): void {
    this.#lastEvents = [];
    this.#dealEvents = [];
    this.#update(startDeal(this.#state, deck));
    this.#steps.push({ deck });
  }

  /** Carries out a person's action, or says why it is illegal. */
  act(seat: Seat, action: Action): Step {
    const result = applyAction(this.#state, seat, action);
    if (!result.ok) return { refusal: result.refusal };
    this.#steps.push({ seat, action });
    // A declined pair has no events. Showing that nothing happened would tell
    // the others that there was a pair (PAIR-7).
    if (result.events.length > 0) {
      this.#lastEvents = result.events;
      this.#dealEvents = [...this.#dealEvents, ...result.events];
    }
    this.#update(result.state);
    return { refusal: null, events: result.events };
  }

  isBot(seat: Seat): boolean {
    return this.#bots.has(seat);
  }

  /** Lets a bot play a seat from now on, or a person. */
  setBot(seat: Seat, bot: Bot | null): void {
    if (bot) this.#bots.set(seat, bot);
    else this.#bots.delete(seat);
  }

  /** Lets the bot whose turn it is act, or another one just this once. */
  playBot(once?: Bot): readonly GameEvent[] {
    const seat = this.seatToAct;
    const bot = seat && (once ?? this.#bots.get(seat));
    if (!bot) throw new Error('It is not a bot’s turn.');
    const action = bot(this.view(seat), this.legalActions(seat));
    const step = this.act(seat, action);
    if (step.refusal) throw new Error(`The bot in ${seat} made an illegal move: ${step.refusal.id}.`);
    return step.events;
  }

  #update(state: MatchState): void {
    this.#state = state;
    const stage = state.deal?.stage;
    if (stage?.name === 'playing' || stage?.name === 'finished') {
      this.#lastTrick = stage.tricks.at(-1) ?? this.#lastTrick;
    }
    this.#options.observe?.(state);
  }
}

/** Whether two flat objects have the same fields with the same values. */
function isSame(a: object, b: object): boolean {
  const [first, second] = [Object.entries(a), new Map<string, unknown>(Object.entries(b))];
  return first.length === second.size && first.every(([key, value]) => second.get(key) === value);
}
