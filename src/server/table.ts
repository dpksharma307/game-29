import type { Action } from '../engine/actions';
import type { Seat } from '../engine/seats';
import type { Settings } from '../engine/settings';
import { LiveMatch, type Snapshot } from '../match/live';
import { CLOSE, type ServerMessage, type TableMessage } from '../match/protocol';
import type { RandomSource } from '../match/random';
import type { MatchRecord } from '../match/record';

/** How long the result of a deal stays if not everyone is ready, in milliseconds. */
export const RESULT_TIME = 15_000;

/** How long a lost seat is held before a bot takes over (TIME-3). */
export const GONE_TIME = 60_000;

/** After missing this many turns in a row, a bot takes over (TIME-3). */
const MOST_MISSED = 2;

/** A way to reach one player. */
export interface Connection {
  send: (text: string) => void;
  close: (code: number) => void;
  /** Set while a bot plays for this connected player. It must survive the sleep of a table. */
  isIdle: boolean;
}

interface Player {
  readonly connection: Connection;
  /** The last state sent, so that a player is told only when something changed for them. */
  sent: string;
  /** The last clock sent. */
  sentClock: string | null;
}

/** The limit of the current turn (TIME-1). */
interface Clock {
  /** Tells turns apart, so that the time starts again only with a new one. */
  readonly turn: string;
  readonly seat: Seat;
  readonly endsAt: number;
  readonly timer: ReturnType<typeof setTimeout>;
}

/** A spectator's connection, and what it was last sent (WATCH-2). */
interface Watcher {
  readonly connection: Connection;
  seat: Seat;
  sent: string;
  sentClock: string | null;
}

interface TableOptions {
  people: readonly Seat[];
  /** Seats taken during a match, with the number of the deal from which their people play (JOIN-2). */
  waiting?: ReadonlyMap<Seat, number>;
  settings?: Settings;
  record?: MatchRecord;
  /** The connected players have already seen everything. */
  alreadyShown?: boolean;
  save: (record: MatchRecord) => void;
  random?: RandomSource;
  speed?: number;
  /** Shortens the time limits for people, apart from the pauses. Only for tests. */
  clockSpeed?: number;
  /** Called when a bot takes over a seat or gives it back, and when a clock starts or stops. */
  onChange?: () => void;
}

/**
 * One match on an online table, and the players connected to it. Each connection
 * belongs to a seat and gets only what that seat may know. This knows nothing
 * about the network or where the match is stored.
 */
export class OnlineTable {
  readonly #match: LiveMatch;
  readonly #people: Set<Seat>;
  /** Seats whose new people play from the deal with this number on (JOIN-2). A bot plays them until then. */
  readonly #waiting: Map<Seat, number>;
  readonly #watchers = new Map<Connection, Watcher>();
  readonly #speed: number;
  readonly #clockSpeed: number;
  readonly #turnTime: number;
  readonly #onChange: () => void;
  readonly #players = new Map<Seat, Player>();
  readonly #ready = new Set<Seat>();
  /** The people for whom a bot plays. */
  readonly #standIns = new Set<Seat>();
  /** Since when each person has been gone. */
  readonly #goneSince = new Map<Seat, number>();
  /** How many turns in a row each person has missed. */
  readonly #missed = new Map<Seat, number>();
  #clock: Clock | null = null;
  #nextGone: ReturnType<typeof setTimeout> | undefined;
  #running = false;
  #nextDeal: ReturnType<typeof setTimeout> | undefined;

  constructor({ speed = 1, clockSpeed = 1, onChange = () => undefined, ...options }: TableOptions) {
    this.#people = new Set(options.people);
    this.#waiting = new Map(options.waiting);
    this.#speed = speed;
    this.#clockSpeed = clockSpeed;
    this.#onChange = onChange;
    for (const seat of options.people) this.#goneSince.set(seat, Date.now());
    const people = options.people.filter((seat) => !this.#waiting.has(seat));
    this.#match = new LiveMatch({ ...options, people, speed, equalPairWait: true });
    for (const seat of this.#waiting.keys()) this.#standIns.add(seat);
    this.#turnTime = this.#match.look('south').view.settings.turnTime * 1000;
    this.#match.subscribe(() => {
      this.#update();
    });
  }

  get record(): MatchRecord {
    return this.#match.record;
  }

  /** Whether the match has been won, and its last trick is no longer shown. */
  get isOver(): boolean {
    const { view, trickWinner } = this.#lookAtTable();
    return view.matchWinner !== null && !trickWinner;
  }

  /** Whether a bot plays for this person. */
  isStandIn(seat: Seat): boolean {
    return this.#standIns.has(seat);
  }

  /** Whether this seat has been taken during a deal, and its person plays from the next one (JOIN-2). */
  isWaiting(seat: Seat): boolean {
    return this.#waiting.has(seat);
  }

  /** How many deals have been dealt in this match. */
  get dealNumber(): number {
    return this.#match.record.steps.filter((step) => 'deck' in step).length;
  }

  /** The score, which anyone may know. */
  get gamePoints() {
    return this.#lookAtTable().view.gamePoints;
  }

  /**
   * Gives a seat that a bot plays to a new person (JOIN-1). During a deal the bot
   * finishes it, and returns the number of the deal from which the person plays.
   */
  take(seat: Seat): number | null {
    this.#people.add(seat);
    this.#missed.delete(seat);
    this.#ready.delete(seat);
    const earlier = this.#players.get(seat);
    this.#players.delete(seat);
    if (earlier) earlier.connection.isIdle = false;
    this.#goneSince.set(seat, Date.now());
    this.#handOver(seat);
    if (this.#isBetweenDeals() || this.isOver) {
      this.#update();
      return null;
    }
    const from = this.dealNumber + 1;
    this.#waiting.set(seat, from);
    this.#update();
    return from;
  }

  /** Lets a connection see what one seat sees, without acting (WATCH-2). Null stops it. */
  watch(connection: Connection, seat: Seat | null): void {
    if (seat === null) this.#watchers.delete(connection);
    else this.#watchers.set(connection, { connection, seat, sent: '', sentClock: null });
    this.#update();
  }

  /** Whether somebody's time is running. */
  get hasClock(): boolean {
    return this.#clock !== null;
  }

  /** Gives a seat to a connection. An earlier connection of that seat is closed. */
  connect(seat: Seat, connection: Connection): void {
    const earlier = this.#players.get(seat);
    this.#players.set(seat, { connection, sent: '', sentClock: null });
    connection.isIdle = this.#waiting.has(seat);
    this.#goneSince.delete(seat);
    if (!this.#waiting.has(seat)) this.#giveBack(seat);
    earlier?.connection.close(CLOSE.replaced);
    this.#update();
  }

  /** Takes over the connections from before the table slept. Their players have the current state. */
  wakeUp(connections: ReadonlyMap<Seat, Connection>): void {
    if (connections.size > 0) {
      // While anyone is still being waited for, a table does not sleep.
      for (const seat of this.#people) {
        const connection = connections.get(seat);
        if (!connection || connection.isIdle || this.#waiting.has(seat)) this.#handOver(seat);
      }
    }
    for (const [seat, connection] of connections) {
      this.#goneSince.delete(seat);
      this.#players.set(seat, { connection, sent: this.#stateFor(seat), sentClock: null });
    }
    this.#update();
  }

  /** `since` is when the player was last heard from, which can be a while ago. */
  disconnect(seat: Seat, connection: Connection, since = Date.now()): void {
    // An earlier connection may end after a new one has taken its seat.
    if (this.#players.get(seat)?.connection !== connection) return;
    this.#players.delete(seat);
    this.#goneSince.set(seat, since);
    this.#update();
  }

  /** The player has chosen to go, so a bot takes over at once. The seat stays theirs. */
  leave(seat: Seat): void {
    if (!this.isOver) this.#handOver(seat);
  }

  /** Stops everything, because the host has ended the match. Nobody is sent anything anymore. */
  end(): void {
    this.#match.stop();
    this.#stopWaiting();
    if (this.#clock) clearTimeout(this.#clock.timer);
    if (this.#nextGone !== undefined) clearTimeout(this.#nextGone);
    this.#clock = null;
    for (const { connection } of this.#players.values()) connection.isIdle = false;
    this.#players.clear();
    this.#watchers.clear();
  }

  /** Handles what a player sent. Whatever does not fit the moment is ignored. */
  receive(seat: Seat, message: TableMessage): void {
    const player = this.#players.get(seat);
    if (!player || this.#waiting.has(seat)) return;
    if (message.type === 'resume') {
      this.#giveBack(seat);
    } else if (message.type === 'ready') {
      if (!this.#isBetweenDeals() || this.#standIns.has(seat)) return;
      this.#ready.add(seat);
      this.#update();
    } else if (fits(this.#match.look(seat), message.action)) {
      const refusal = this.#match.act(seat, message.action);
      if (refusal) send(player, { type: 'refused', refusal });
      else this.#missed.delete(seat);
    }
  }

  /** The people who are there and play for themselves. */
  #playing(): Seat[] {
    return [...this.#players.keys()].filter((seat) => !this.#standIns.has(seat));
  }

  /** Lets a bot play for a person (TIME-3). */
  #handOver(seat: Seat): void {
    if (this.#standIns.has(seat)) return;
    this.#standIns.add(seat);
    this.#ready.delete(seat);
    const player = this.#players.get(seat);
    if (player) player.connection.isIdle = true;
    this.#onChange();
    this.#match.setStandIn(seat, true);
  }

  /** Lets a person play for themselves again (TIME-4). */
  #giveBack(seat: Seat): void {
    if (!this.#standIns.delete(seat)) return;
    this.#missed.delete(seat);
    const player = this.#players.get(seat);
    if (player) player.connection.isIdle = false;
    this.#onChange();
    this.#match.setStandIn(seat, false);
  }

  /** Runs, deals and sends as the match and the connections now require. */
  #update(): void {
    this.#letWaitingPlay();
    this.#run();
    if (this.#handOverGone()) return; // That has updated everyone.
    this.#setClock();
    if (!this.#isBetweenDeals()) {
      this.#stopWaiting();
      this.#ready.clear();
    } else if (!this.#running) {
      this.#stopWaiting();
    } else if (this.#playing().every((seat) => this.#ready.has(seat))) {
      // This updates everyone again, so there is nothing left to do here.
      this.#match.startDeal();
      return;
    } else {
      this.#nextDeal ??= setTimeout(() => {
        this.#match.startDeal();
      }, RESULT_TIME / this.#speed);
    }
    for (const [seat, player] of this.#players) {
      // Nothing of the hand that a bot finishes (JOIN-2).
      if (this.#waiting.has(seat)) continue;
      const state = this.#stateFor(seat);
      if (state !== player.sent) {
        player.sent = state;
        player.connection.send(state);
      }
      this.#sendClock(player);
    }
    for (const [connection, watcher] of this.#watchers) {
      const state = this.#stateFor(watcher.seat, true);
      if (state !== watcher.sent) {
        watcher.sent = state;
        connection.send(state);
      }
      this.#sendClock(watcher);
    }
  }

  /** Once their deal has come, people who took a seat during a match play it (JOIN-2). */
  #letWaitingPlay(): void {
    const dealNumber = this.dealNumber;
    for (const [seat, from] of [...this.#waiting]) {
      if (dealNumber < from) continue;
      this.#waiting.delete(seat);
      const player = this.#players.get(seat);
      if (player) {
        player.connection.isIdle = false;
        this.#giveBack(seat);
      }
    }
  }

  /** Everyone is told the same, and only when a clock starts or stops. */
  #sendClock(player: Player | Watcher): void {
    const clock = this.#clock;
    if (player.sentClock === (clock?.turn ?? null)) return;
    player.sentClock = clock?.turn ?? null;
    const left = clock ? Math.max(0, clock.endsAt - Date.now()) : 0;
    send(player, { type: 'clock', seat: clock?.seat ?? null, left });
  }

  /** Hands over one seat whose player has been gone for too long, or waits for the next. */
  #handOverGone(): boolean {
    if (this.#nextGone !== undefined) clearTimeout(this.#nextGone);
    this.#nextGone = undefined;
    if (!this.#running || this.isOver) return false;
    const gone = [...this.#people]
      .filter((seat) => !this.#standIns.has(seat) && this.#goneSince.has(seat))
      .map((seat) => ({
        seat,
        wait: (this.#goneSince.get(seat) ?? 0) + GONE_TIME / this.#clockSpeed - Date.now(),
      }))
      .sort((a, b) => a.wait - b.wait)[0];
    if (!gone) return false;
    if (gone.wait <= 0) {
      this.#handOver(gone.seat);
      return true;
    }
    this.#nextGone = setTimeout(() => {
      this.#update();
    }, gone.wait);
    return false;
  }

  /** Limits the current turn if another person is waiting for it (TIME-1, TIME-5). */
  #setClock(): void {
    const seat = this.#running ? this.#match.turn : null;
    const isAwaited = seat !== null && this.#playing().some((other) => other !== seat);
    const turn = isAwaited ? `${seat} ${String(this.#match.record.steps.length)}` : null;
    if (turn === (this.#clock?.turn ?? null)) return;
    if (this.#clock) clearTimeout(this.#clock.timer);
    this.#clock = null;
    if (seat && turn) {
      const time = this.#turnTime / this.#clockSpeed;
      const timer = setTimeout(() => {
        this.#endTurn(seat);
      }, time);
      this.#clock = { turn, seat, endsAt: Date.now() + time, timer };
    }
    this.#onChange();
  }

  /** The time is up (TIME-2). */
  #endTurn(seat: Seat): void {
    this.#clock = null;
    const missed = (this.#missed.get(seat) ?? 0) + 1;
    this.#missed.set(seat, missed);
    const player = this.#players.get(seat);
    if (player) send(player, { type: 'time-up' });
    this.#match.takeTurn();
    if (missed >= MOST_MISSED && !this.isOver) this.#handOver(seat);
  }

  /** The match stands still when nobody is playing (TIME-5). */
  #run(): void {
    const isOpen = this.#playing().length > 0;
    if (this.#running && !isOpen) {
      this.#running = false;
      this.#match.stop();
    } else if (!this.#running && isOpen) {
      this.#running = true;
      this.#match.start();
    }
  }

  #stopWaiting(): void {
    if (this.#nextDeal !== undefined) clearTimeout(this.#nextDeal);
    this.#nextDeal = undefined;
  }

  #isBetweenDeals(): boolean {
    const { view, trickWinner } = this.#lookAtTable();
    return view.deal?.stage.name === 'finished' && !trickWinner && !view.matchWinner;
  }

  /** For what is the same for everyone. */
  #lookAtTable(): Snapshot {
    return this.#match.look('south');
  }

  /** A spectator sees what the seat's player sees, but is asked for nothing (WATCH-2). */
  #stateFor(seat: Seat, isWatcher = false): string {
    const snapshot = this.#match.look(seat);
    const message: ServerMessage = {
      type: 'state',
      snapshot: isWatcher ? { ...snapshot, actions: [] } : snapshot,
      ready: [...this.#ready],
    };
    return JSON.stringify(message);
  }
}

const send = ({ connection }: { readonly connection: Connection }, message: ServerMessage) => {
  connection.send(JSON.stringify(message));
};

/**
 * Whether the player is being asked for this kind of action. Only then can the
 * engine judge it, and explain a refusal.
 */
function fits({ actions, hand, view }: Snapshot, action: Action): boolean {
  if (actions.length === 0) return false;
  if (actions.some((asked) => asked.type === action.type)) {
    return action.type !== 'play' || hand.includes(action.card);
  }
  const stage = view.deal?.stage;
  if (stage?.name === 'auction') return action.type === 'bid';
  // Asking for trump too early is explained (MSG-3, MSG-4), unless trump is already known.
  return (
    stage?.name === 'playing' &&
    !stage.pairOffered &&
    !stage.trumpRevealed &&
    action.type === 'ask-for-trump'
  );
}
