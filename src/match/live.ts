import { strategicBot } from '../bots/strategic';
import type { Action, GameEvent, Refusal } from '../engine/actions';
import { ranksAbove, suitOf, type Card, type Suit } from '../engine/cards';
import { pairMayExist } from '../engine/pair';
import { SEATS, type Seat } from '../engine/seats';
import { DEFAULT_SETTINGS, type Settings } from '../engine/settings';
import type { PlayedCard, Trick } from '../engine/state';
import type { SeatView } from '../engine/view';
import { cryptoSource, type RandomSource } from './random';
import type { MatchRecord } from './record';
import { MatchRunner } from './runner';

/** How long a bot seems to think, in milliseconds. */
export const BOT_PAUSE = 700;
/** How long a finished trick stays on the table. */
export const TRICK_PAUSE = 1500;
/** How long everyone waits while trump is revealed. The coin in Reveal.module.css lands within it. */
export const REVEAL_PAUSE = 2800;
/** Online, how long a finished trick stays while a pair could be declared (PAIR-9). */
export const PAIR_WAIT = 5000;

export type TrumpRevealed = Extract<GameEvent, { type: 'trump-revealed' }>;

/** Everything the screen of one seat shows. It holds only what that seat may know. */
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

export interface LiveMatchOptions {
  /** The seats of people. Bots play the others. */
  people: readonly Seat[];
  settings?: Settings;
  /** An earlier match to go on with. Its own settings are used. */
  record?: MatchRecord;
  /** Everyone has seen the last events of the record, so they are not shown again. */
  alreadyShown?: boolean;
  /**
   * Makes everyone wait equally when a pair could be declared (PAIR-9). Needed
   * when people play each other, because a wait only for the holder would betray
   * the pair.
   */
  equalPairWait?: boolean;
  /** Called after every step, before anyone is told about it. */
  save?: (record: MatchRecord) => void;
  random?: RandomSource;
  /** Shortens every pause by this factor. Only for tests and measurements. */
  speed?: number;
}

/** Runs one match for one to four people, with bots in the other seats, at a pace that can be followed. */
export class LiveMatch {
  readonly #runner: MatchRunner;
  readonly #listeners = new Set<() => void>();
  readonly #equalPairWait: boolean;
  readonly #save: (record: MatchRecord) => void;
  readonly #speed: number;
  /** What the table is being held for, so that everyone can see it. */
  #showing: 'trick' | 'reveal' | null = null;
  /** The next step, kept so that it can resume after a stop. */
  #next: { run: () => void; delay: number } | null;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #isRunning = false;
  /** A person whose turn a bot is finishing, after it has asked for trump (TIME-2). */
  #finishing: Seat | null = null;

  constructor({
    people,
    settings = DEFAULT_SETTINGS,
    record,
    alreadyShown = false,
    equalPairWait = false,
    save = () => undefined,
    random = cryptoSource,
    speed = 1,
  }: LiveMatchOptions) {
    const bots = Object.fromEntries(
      SEATS.filter((seat) => !people.includes(seat)).map((seat) => [seat, strategicBot]),
    );
    this.#equalPairWait = equalPairWait;
    this.#save = save;
    this.#speed = speed;
    this.#runner = record
      ? MatchRunner.resume(record, { random, bots })
      : new MatchRunner({ settings, random, bots });
    const stage = this.#stage();
    if (!stage) {
      this.#next = { run: this.startDeal, delay: 0 };
    } else {
      const show = stage.name === 'playing' && !alreadyShown;
      this.#showing = show ? toShow(this.#runner.lastEvents) : null;
      this.#next = { run: this.#endShowing, delay: this.#showingTime() };
    }
  }

  subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  /** The match so far. It holds every hidden card, so it is only for saving. */
  get record(): MatchRecord {
    return this.#runner.record;
  }

  /** Starts or resumes the match. */
  start(): void {
    this.#isRunning = true;
    if (this.#next) this.#schedule(this.#next.run, this.#next.delay);
  }

  /** Stops the clock, for example while a panel covers the table. */
  stop(): void {
    this.#isRunning = false;
    if (this.#timer !== undefined) clearTimeout(this.#timer);
  }

  /** The person who must act now, or null while a bot plays or something is shown. */
  get turn(): Seat | null {
    const seat = this.#runner.seatToAct;
    return this.#showing || !seat || this.#isPlayedByBot(seat) ? null : seat;
  }

  /** Lets a bot play for a person from now on (TIME-3), or gives the seat back (TIME-4). */
  setStandIn(seat: Seat, isBot: boolean): void {
    this.#runner.setBot(seat, isBot ? strategicBot : null);
    if (this.#finishing === seat) this.#finishing = null;
    if (!this.#showing && this.#runner.seatToAct === seat) {
      // Either this player was being waited for, or the bot was "thinking".
      if (this.#timer !== undefined) clearTimeout(this.#timer);
      this.#next = null;
      this.#continue();
    } else {
      this.#publish();
    }
  }

  /**
   * Plays one turn for the person who must act (TIME-2). In the auction this is a
   * pass and for a double a "no", because anything else would commit them to
   * something they did not choose.
   */
  takeTurn(): void {
    const seat = this.turn;
    if (!seat) throw new Error('Nobody is asked to act.');
    this.#finishing = seat;
    this.#after(
      this.#runner.playBot(
        (view, actions) =>
          actions.find(({ type }) => type === 'pass' || type === 'decline-double') ??
          strategicBot(view, actions),
      ),
    );
  }

  startDeal = () => {
    this.#runner.startDeal();
    this.#save(this.#runner.record);
    this.#continue();
  };

  /**
   * Carries out a person's action, or returns why it is illegal. Throws if it
   * is not their turn, or if it is another kind of action than is asked for.
   */
  act(seat: Seat, action: Action): Refusal | null {
    if (this.#actions(seat).length === 0) throw new Error(`${seat} cannot act now.`);
    const step = this.#runner.act(seat, action);
    if (step.refusal) return step.refusal;
    if (this.#showing && step.events.length === 0) {
      // A pair was declined during the wait. The wait goes on, because ending it
      // would tell the others that there was a pair (PAIR-9).
      this.#save(this.#runner.record);
      this.#publish();
    } else {
      this.#after(step.events);
    }
    return null;
  }

  look(seat: Seat): Snapshot {
    const view = this.#runner.view(seat);
    const stage = view.deal?.stage;
    const { lastTrick, lastEvents, dealEvents } = this.#runner;
    const shown = this.#showing === 'trick' ? lastTrick : null;
    return {
      view,
      hand: sortHand(view.deal?.hand ?? []),
      actions: this.#actions(seat),
      trick: shown?.cards ?? (stage?.name === 'playing' ? stage.trick : []),
      trickWinner: shown?.winner ?? null,
      reveal: this.#showing === 'reveal' ? (lastEvents.find(isReveal) ?? null) : null,
      lastTrick,
      events: lastEvents,
      dealEvents,
    };
  }

  /** The stage as anyone may see it. */
  #stage() {
    return this.#runner.view('south').deal?.stage;
  }

  #actions(seat: Seat): readonly Action[] {
    // A person whose seat a bot plays can only watch.
    if (this.#isPlayedByBot(seat)) return [];
    const actions = this.#runner.legalActions(seat);
    if (!this.#showing) return actions;
    // Nobody acts while something is shown, except for answering during the wait for pairs.
    const isOffer = actions.some((action) => action.type === 'decline-pair');
    return this.#equalPairWait && isOffer ? actions : [];
  }

  /** How long the table is held for what it is showing. */
  #showingTime(): number {
    if (this.#showing === 'reveal') return REVEAL_PAUSE;
    if (this.#showing !== 'trick') return 0;
    const stage = this.#stage();
    // This asks what everyone can see, and never whether there is an offer (PAIR-9).
    const wait = this.#equalPairWait && stage?.name === 'playing' && pairMayExist(stage);
    return wait ? PAIR_WAIT : TRICK_PAUSE;
  }

  #schedule(run: () => void, delay: number): void {
    if (this.#timer !== undefined) clearTimeout(this.#timer);
    this.#next = { run, delay };
    if (!this.#isRunning) return;
    this.#timer = setTimeout(() => {
      this.#next = null;
      run();
    }, delay / this.#speed);
  }

  /** Saves, then shows what the last action led to. */
  #after(events: readonly GameEvent[]): void {
    this.#save(this.#runner.record);
    this.#showing = toShow(events);
    // After asking for trump, the same player still has to play a card.
    if (this.#showing !== 'reveal') this.#finishing = null;
    if (this.#showing) {
      this.#publish();
      this.#schedule(this.#endShowing, this.#showingTime());
    } else {
      this.#continue();
    }
  }

  #endShowing = () => {
    this.#showing = null;
    const seat = this.#runner.seatToAct;
    if (this.#equalPairWait && seat && !this.#runner.isBot(seat) && this.#isOffered(seat)) {
      // No answer means "not now". They may still declare after a later trick (PAIR-3).
      this.#runner.act(seat, { type: 'decline-pair' });
      this.#save(this.#runner.record);
    }
    this.#continue();
  };

  #continue = () => {
    const seat = this.#runner.seatToAct;
    if (seat && this.#isPlayedByBot(seat)) {
      if (this.#isOffered(seat)) {
        // Decided without a pause of its own, so that the timing gives nothing away.
        this.#after(this.#runner.playBot());
        return;
      }
      this.#schedule(() => {
        this.#after(this.#runner.playBot(strategicBot));
      }, BOT_PAUSE);
    }
    this.#publish();
  };

  #isPlayedByBot(seat: Seat): boolean {
    return this.#runner.isBot(seat) || this.#finishing === seat;
  }

  #isOffered(seat: Seat): boolean {
    return this.#runner.legalActions(seat).some((action) => action.type === 'decline-pair');
  }

  #publish(): void {
    for (const listener of this.#listeners) listener();
  }
}

const isReveal = (event: GameEvent): event is TrumpRevealed => event.type === 'trump-revealed';

function toShow(events: readonly GameEvent[]): 'trick' | 'reveal' | null {
  if (events.some(isReveal)) return 'reveal';
  return events.some((event) => event.type === 'trick-won') ? 'trick' : null;
}

/** The order of suits in a hand when all four are there: black and red in turn. */
const HAND_SUITS: readonly Suit[] = ['♠', '♥', '♣', '♦'];
const isRed = (suit: Suit) => suit === '♥' || suit === '♦';

/** Every order of the suits, the closest to HAND_SUITS first. */
function orders(suits: readonly Suit[]): Suit[][] {
  if (suits.length <= 1) return [[...suits]];
  return suits.flatMap((suit) => orders(suits.filter((other) => other !== suit)).map((rest) => [suit, ...rest]));
}

/** The order of the suits held that alternates colours the most. */
export function suitOrder(held: readonly Suit[]): Suit[] {
  const changes = (order: readonly Suit[]) => order.filter((suit, index) => index > 0 && isRed(suit) !== isRed(order[index - 1] ?? suit)).length;
  const candidates = orders(HAND_SUITS.filter((suit) => held.includes(suit)));
  return candidates.reduce((best, order) => (changes(order) > changes(best) ? order : best));
}

/** By suit, black and red in turn where the hand allows it, then from high to low. */
export function sortHand(hand: readonly Card[]): Card[] {
  const order = suitOrder(hand.map(suitOf));
  return [...hand].sort((a, b) => {
    const bySuit = order.indexOf(suitOf(a)) - order.indexOf(suitOf(b));
    return bySuit || (ranksAbove(a, b) ? -1 : 1);
  });
}
