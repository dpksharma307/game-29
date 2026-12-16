import type { Bot } from '../bots/bot';
import type { Action, GameEvent, Refusal } from '../engine/actions';
import { DECK } from '../engine/cards';
import { applyAction, legalActions, newMatch, startDeal } from '../engine/match';
import { SEATS, type Seat } from '../engine/seats';
import type { Settings } from '../engine/settings';
import type { MatchState } from '../engine/state';
import { viewFor, type SeatView } from '../engine/view';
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
  readonly #options: RunnerOptions;

  constructor(options: RunnerOptions) {
    this.#options = options;
    this.#state = newMatch(options.settings, chooseFirstDealer(options.random));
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
    this.#update(startDeal(this.#state, shuffle(DECK, this.#options.random)));
  }

  /** Carries out a person's action, or says why it is illegal. */
  act(seat: Seat, action: Action): Step {
    const result = applyAction(this.#state, seat, action);
    if (!result.ok) return { refusal: result.refusal };
    this.#update(result.state);
    return { refusal: null, events: result.events };
  }

  isBot(seat: Seat): boolean {
    return this.#options.bots[seat] !== undefined;
  }

  /** Lets the bot whose turn it is act. */
  playBot(): readonly GameEvent[] {
    const seat = this.seatToAct;
    const bot = seat && this.#options.bots[seat];
    if (!bot) throw new Error('It is not a bot’s turn.');
    const action = bot(this.view(seat), this.legalActions(seat));
    const step = this.act(seat, action);
    if (step.refusal) throw new Error(`The bot in ${seat} made an illegal move: ${step.refusal.id}.`);
    return step.events;
  }

  #update(state: MatchState): void {
    this.#state = state;
    this.#options.observe?.(state);
  }
}
