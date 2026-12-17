import type { Action } from '../engine/actions';
import type { Seat } from '../engine/seats';
import type { Settings } from '../engine/settings';
import { LiveMatch, type Snapshot } from '../match/live';
import { CLOSE, type ServerMessage, type TableMessage } from '../match/protocol';
import type { RandomSource } from '../match/random';
import type { MatchRecord } from '../match/record';

/** How long the result of a deal stays if not everyone is ready, in milliseconds. */
export const RESULT_TIME = 15_000;

/** A way to reach one player. */
export interface Connection {
  send: (text: string) => void;
  close: (code: number) => void;
}

interface Player {
  readonly connection: Connection;
  /** The last state sent, so that a player is told only when something changed for them. */
  sent: string;
}

interface TableOptions {
  people: readonly Seat[];
  settings?: Settings;
  record?: MatchRecord;
  /** The connected players have already seen everything. */
  alreadyShown?: boolean;
  save: (record: MatchRecord) => void;
  random?: RandomSource;
  speed?: number;
}

/**
 * One match on an online table, and the players connected to it. Each connection
 * belongs to a seat and gets only what that seat may know. This knows nothing
 * about the network or where the match is stored.
 */
export class OnlineTable {
  readonly #match: LiveMatch;
  readonly #speed: number;
  readonly #players = new Map<Seat, Player>();
  readonly #ready = new Set<Seat>();
  #running = false;
  #nextDeal: ReturnType<typeof setTimeout> | undefined;

  constructor({ people, speed = 1, ...options }: TableOptions) {
    this.#speed = speed;
    this.#match = new LiveMatch({ ...options, people, speed, equalPairWait: true });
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

  /** Gives a seat to a connection. An earlier connection of that seat is closed. */
  connect(seat: Seat, connection: Connection): void {
    const earlier = this.#players.get(seat);
    this.#players.set(seat, { connection, sent: '' });
    earlier?.connection.close(CLOSE.replaced);
    this.#update();
  }

  /** Takes over the connections from before the table slept. Their players have the current state. */
  wakeUp(connections: ReadonlyMap<Seat, Connection>): void {
    for (const [seat, connection] of connections) {
      this.#players.set(seat, { connection, sent: this.#stateFor(seat) });
    }
    this.#update();
  }

  disconnect(seat: Seat, connection: Connection): void {
    // An earlier connection may end after a new one has taken its seat.
    if (this.#players.get(seat)?.connection !== connection) return;
    this.#players.delete(seat);
    this.#update();
  }

  /** Handles what a player sent. Whatever does not fit the moment is ignored. */
  receive(seat: Seat, message: TableMessage): void {
    const player = this.#players.get(seat);
    if (!player) return;
    if (message.type === 'ready') {
      if (!this.#isBetweenDeals()) return;
      this.#ready.add(seat);
      this.#update();
    } else if (fits(this.#match.look(seat), message.action)) {
      const refusal = this.#match.act(seat, message.action);
      if (refusal) send(player, { type: 'refused', refusal });
    }
  }

  /** Runs, deals and sends as the match and the connections now require. */
  #update(): void {
    this.#run();
    if (!this.#isBetweenDeals()) {
      this.#stopWaiting();
      this.#ready.clear();
    } else if (!this.#running) {
      this.#stopWaiting();
    } else if ([...this.#players.keys()].every((seat) => this.#ready.has(seat))) {
      // This updates everyone again, so there is nothing left to do here.
      this.#match.startDeal();
      return;
    } else {
      this.#nextDeal ??= setTimeout(() => {
        this.#match.startDeal();
      }, RESULT_TIME / this.#speed);
    }
    for (const [seat, player] of this.#players) {
      const state = this.#stateFor(seat);
      if (state === player.sent) continue;
      player.sent = state;
      player.connection.send(state);
    }
  }

  /** The match stands still when nobody is there. */
  #run(): void {
    const isOpen = this.#players.size > 0;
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

  #stateFor(seat: Seat): string {
    const message: ServerMessage = {
      type: 'state',
      snapshot: this.#match.look(seat),
      ready: [...this.#ready],
    };
    return JSON.stringify(message);
  }
}

const send = ({ connection }: Player, message: ServerMessage) => {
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
