import type { Action, Refusal } from '../engine/actions';
import type { Seat } from '../engine/seats';
import type { Settings } from '../engine/settings';
import type { Snapshot } from './live';
import {
  CLOSE,
  isTableId,
  LATE,
  PING,
  PONG,
  PROTOCOL,
  type ClientMessage,
  type Phrase,
  type RoomView,
  type SeatProblem,
  type Signal,
  type Talker,
  type ServerMessage,
  type TableRequest,
  type WatchProblem,
} from './protocol';
import { objectFrom } from './record';

/** How often an open connection is tested, and how long an answer may take, in milliseconds. */
export const PING_EVERY = 15_000;
export const PONG_WITHIN = 5000;
/** How long to wait before connecting again: first this long, then twice as long each time. */
export const FIRST_RETRY = 500;
export const LAST_RETRY = 10_000;
/** How long a ready-made message is shown. */
export const PHRASE_SHOWN = 4000;

/** Why a table cannot be used. */
export type Trouble = Exclude<keyof typeof CLOSE, 'tooMany' | 'silent'> | 'unreachable';

/** What is shown at a seat for a moment when someone starts or stops talking with the others. */
export type TalkNote = 'joined-talk' | 'left-talk';

/** A ready-made message that is being shown. */
export interface Said {
  readonly id: number;
  readonly seat: Seat;
  readonly phrase: Phrase | TalkNote;
}

/** What a visitor of an online table knows about it. */
export interface OnlineState {
  /** "over" means that there will be no other attempt to connect. */
  readonly connection: 'connecting' | 'open' | 'lost' | 'over';
  /** Why it was lost, as far as that is known. */
  readonly trouble: Trouble | null;
  readonly room: RoomView | null;
  readonly snapshot: Snapshot | null;
  readonly ready: readonly Seat[];
  /** Why the last action was not allowed, or why there was no seat. */
  readonly refusal: Refusal | null;
  readonly problem: SeatProblem | null;
  readonly said: readonly Said[];
  /** Whose turn is limited, and when it ends by this device's clock (TIME-1). */
  readonly clock: { readonly seat: Seat; readonly endsAt: number } | null;
  /** A bot has just played this player's turn, because their time was up (TIME-2). */
  readonly isTimeUp: boolean;
  /** Who has ended the last match, until the next one starts. */
  readonly endedBy: Seat | null;
  /** Who has taken this visitor's seat during the match (JOIN-3). */
  readonly seatTaken: { readonly seat: Seat; readonly name: string } | null;
  /** Why this visitor does not watch, after asking (WATCH-1). */
  readonly watchProblem: WatchProblem | null;
}

/** The part of a browser's WebSocket that is needed. */
export type Socket = Pick<WebSocket, 'send' | 'close'> & {
  onopen: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: ((event: { code: number }) => void) | null;
};

interface OnlineOptions {
  /** Where the server is, such as `https://tables.example`. */
  server: string;
  table: string;
  /** This person's secret at the table. */
  key: string;
  openSocket?: (url: string, protocols: string[]) => Socket;
  /** Whether nobody can see the page now. */
  isHidden?: () => boolean;
}

const FINAL: readonly Trouble[] = ['replaced', 'gone', 'started', 'limit', 'removed'];

/** What is left of a match that is over for everyone. */
const NO_MATCH = { snapshot: null, ready: [], refusal: null, clock: null, isTimeUp: false } as const;

/**
 * A visitor's side of an online table. It keeps the connection, opens it again
 * when it is lost, and remembers the last thing it was told. The server decides
 * everything else.
 */
export class OnlineSession {
  readonly #options: OnlineOptions;
  readonly #listeners = new Set<() => void>();
  /** Called with what another talker's browser sends to this one. */
  onSignal: ((from: string, signal: Signal) => void) | null = null;
  #state: OnlineState = {
    connection: 'connecting',
    trouble: null,
    room: null,
    snapshot: null,
    ready: [],
    refusal: null,
    problem: null,
    said: [],
    clock: null,
    isTimeUp: false,
    endedBy: null,
    seatTaken: null,
    watchProblem: null,
  };
  #socket: Socket | null = null;
  #failures = 0;
  #spoken = 0;
  /** Either the next attempt to connect, or the next test of the connection. */
  #timer: ReturnType<typeof setTimeout> | undefined;
  #awaitsPong = false;

  constructor(options: OnlineOptions) {
    this.#options = options;
  }

  subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  getState = () => this.#state;

  /** Connects, and stays connected until `stop`. */
  start(): void {
    if (this.#socket || this.#state.connection === 'over') return;
    this.#connect();
  }

  stop(): void {
    this.#drop()?.close();
  }

  /**
   * Looks after the connection now, instead of at the next moment planned. For
   * when the page is seen again or the device is back online.
   */
  check = () => {
    if (this.#state.connection === 'lost') this.#connect();
    else if (this.#state.connection === 'open') this.#ping();
  };

  sit(name: string, seat: Seat): void {
    this.#set({ problem: null });
    this.#send({ type: 'sit', name, seat });
  }

  leave(): void {
    this.#send({ type: 'leave' });
  }

  startMatch(): void {
    this.#send({ type: 'start' });
  }

  /** Why the action is illegal comes later, with the state. */
  act(action: Action): void {
    this.#set({ refusal: null, isTimeUp: false });
    this.#send({ type: 'act', action });
  }

  ready(): void {
    this.#send({ type: 'ready' });
  }

  /** Takes the seat back from a bot. */
  resume(): void {
    this.#set({ isTimeUp: false });
    this.#send({ type: 'resume' });
  }

  say(phrase: Phrase): void {
    this.#send({ type: 'say', phrase });
  }

  /** Asks the host to watch the match (WATCH-1). */
  askToWatch(name: string): void {
    this.#set({ watchProblem: null });
    this.#send({ type: 'ask-to-watch', name });
  }

  answerWatch(id: string, yes: boolean): void {
    this.#send({ type: 'answer-watch', id, yes });
  }

  /** Chooses whose game a spectator sees (WATCH-2). */
  watch(seat: Seat): void {
    this.#send({ type: 'watch', seat });
  }

  sendAway(id: string): void {
    this.#send({ type: 'send-away', id });
  }

  /** The host brings everyone back to the waiting room. */
  endMatch(): void {
    this.#send({ type: 'end-match' });
  }

  remove(seat: Seat): void {
    this.#send({ type: 'remove', seat });
  }

  changeSettings(settings: Settings): void {
    this.#send({ type: 'change-settings', settings });
  }

  /** Joins the conversation, or tells the others about muting. */
  talk(muted: boolean): void {
    this.#send({ type: 'talk', muted });
  }

  stopTalking(): void {
    this.#send({ type: 'stop-talking' });
  }

  signal(to: string, signal: Signal): void {
    this.#send({ type: 'signal', to, signal });
  }

  #connect(): void {
    this.#drop()?.close();
    const { server, table, key, openSocket = openWebSocket } = this.#options;
    const url = `${server.replace(/^http/, 'ws')}/tables/${table}`;
    const socket = openSocket(url, [PROTOCOL, key, LATE]);
    this.#socket = socket;
    this.#awaitsPong = false;
    socket.onopen = () => {
      this.#plan(this.#ping, PING_EVERY);
    };
    socket.onmessage = ({ data }) => {
      // Whatever arrives shows that the connection works. The next test still comes in
      // time, because the server has to hear from us too (TIME-3).
      if (this.#awaitsPong) {
        this.#awaitsPong = false;
        this.#plan(this.#ping, PING_EVERY);
      }
      if (typeof data === 'string' && data !== PONG) this.#hear(JSON.parse(data) as ServerMessage);
    };
    socket.onclose = ({ code }) => {
      this.#drop();
      this.#lose(code);
    };
  }

  /** Forgets the connection without waiting for its end, which can take minutes. */
  #drop(): Socket | null {
    clearTimeout(this.#timer);
    const socket = this.#socket;
    this.#socket = null;
    if (socket) socket.onopen = socket.onmessage = socket.onclose = null;
    return socket;
  }

  #lose(code?: number): void {
    const trouble = troubleWith(code);
    if (trouble && FINAL.includes(trouble)) {
      this.#set({ connection: 'over', trouble });
      return;
    }
    const delay = trouble === 'busy' ? LAST_RETRY : FIRST_RETRY * 2 ** this.#failures++;
    this.#plan(() => {
      // Nobody is looking. `check` connects once they are, and until then a bot can play.
      if (!this.#options.isHidden?.()) this.#connect();
    }, Math.min(delay, LAST_RETRY));
    this.#set({ connection: 'lost', trouble, clock: null });
  }

  #ping = () => {
    this.#socket?.send(PING);
    this.#awaitsPong = true;
    this.#plan(() => {
      this.#drop()?.close();
      this.#lose();
    }, PONG_WITHIN);
  };

  #plan(run: () => void, delay: number): void {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(run, delay);
  }

  #hear(message: ServerMessage): void {
    switch (message.type) {
      case 'room':
        // The first answer. Opening alone does not yet mean that we are let in.
        this.#failures = 0;
        this.#noteTalkers(message.room);
        this.#set({
          connection: 'open',
          trouble: null,
          room: message.room,
          ...(message.room.you !== null && { seatTaken: null }),
          // What went wrong in the waiting room does not concern a match, nor the other way round.
          ...(message.room.started !== this.#state.room?.started && { problem: null, watchProblem: null }),
          ...(message.room.started ? { endedBy: null } : NO_MATCH),
          ...(!this.#maySee(message.room) && NO_MATCH),
        });
        break;
      case 'state':
        this.#set({
          snapshot: message.snapshot,
          ready: message.ready,
          refusal: null,
          // It is shown until the next turn.
          isTimeUp: this.#state.isTimeUp && message.snapshot.actions.length === 0,
        });
        break;
      case 'clock': {
        const { seat, left } = message;
        this.#set({ clock: seat && { seat, endsAt: Date.now() + left } });
        break;
      }
      case 'time-up':
        this.#set({ isTimeUp: true });
        break;
      case 'refused':
        this.#set({ refusal: message.refusal });
        break;
      case 'not-seated':
        this.#set({ problem: message.problem });
        break;
      case 'said':
        this.#show({ id: ++this.#spoken, seat: message.seat, phrase: message.phrase });
        break;
      case 'match-ended':
        this.#set({ endedBy: message.seat });
        break;
      case 'seat-taken':
        this.#set({ seatTaken: { seat: message.seat, name: message.name }, ...NO_MATCH });
        break;
      case 'not-watching':
        this.#set({ watchProblem: message.problem });
        break;
      case 'signal':
        this.onSignal?.(message.from, message.signal);
    }
  }

  /**
   * Whether the cards shown so far may stay: not for someone who has lost their seat,
   * who waits for the next deal (JOIN-2), or who watches someone else now.
   */
  #maySee(room: RoomView): boolean {
    const before = this.#state.room;
    if (room.you !== null) {
      return before?.you === room.you && !room.members.some(({ seat, waits }) => seat === room.you && waits);
    }
    const seat = room.watching?.status === 'watching' ? room.watching.seat : null;
    return seat !== null && before?.watching?.seat === seat;
  }

  /** Shows who has joined or left the conversation, unless we have just come ourselves. */
  #noteTalkers({ talkers = [], you }: RoomView): void {
    if (this.#state.connection !== 'open') return;
    const before = this.#state.room?.talkers ?? [];
    // Spectators have no seat at which it could be shown.
    const without = (some: readonly Talker[], others: readonly Talker[]) =>
      some.flatMap(({ id, seat }) => (seat && seat !== you && !others.some((other) => other.id === id) ? [seat] : []));
    for (const seat of without(before, talkers)) {
      this.#show({ id: ++this.#spoken, seat, phrase: 'left-talk' });
    }
    for (const seat of without(talkers, before)) {
      this.#show({ id: ++this.#spoken, seat, phrase: 'joined-talk' });
    }
  }

  #show(said: Said): void {
    // A new message takes the place of an older one of the same player.
    const others = this.#state.said.filter(({ seat }) => seat !== said.seat);
    this.#set({ said: [...others, said] });
    setTimeout(() => {
      this.#set({ said: this.#state.said.filter((other) => other !== said) });
    }, PHRASE_SHOWN);
  }

  /** A message that cannot be sent is lost, and the screen says that the connection is. */
  #send(message: ClientMessage): void {
    if (this.#state.connection === 'open') this.#socket?.send(JSON.stringify(message));
  }

  #set(changes: Partial<OnlineState>): void {
    this.#state = { ...this.#state, ...changes };
    for (const listener of this.#listeners) listener();
  }
}

/** The browser's socket has exactly these three handlers, with more precise types. */
const openWebSocket = (url: string, protocols: string[]): Socket =>
  new WebSocket(url, protocols) as Socket;

function troubleWith(code: number | undefined): Trouble | null {
  switch (code) {
    case CLOSE.replaced:
      return 'replaced';
    case CLOSE.gone:
      return 'gone';
    case CLOSE.started:
      return 'started';
    case CLOSE.removed:
      return 'removed';
    case CLOSE.busy:
      return 'busy';
    case CLOSE.limit:
      return 'limit';
    case CLOSE.tooMany:
    case CLOSE.silent:
      return null;
    default:
      return 'unreachable';
  }
}

/** Creates a table and returns its ID, or why that did not work. */
export async function createTable(
  server: string,
  request: TableRequest,
): Promise<{ table: string } | { trouble: Trouble }> {
  let response: Response;
  try {
    // Text, because the browser would ask for permission before sending JSON.
    response = await fetch(`${server}/tables`, { method: 'POST', body: JSON.stringify(request) });
    if (response.status === 201) {
      const { table } = objectFrom(await response.json());
      if (isTableId(table)) return { table };
    }
  } catch {
    return { trouble: 'unreachable' };
  }
  if (response.status === 429) return { trouble: 'busy' };
  return { trouble: response.status === 503 ? 'limit' : 'unreachable' };
}
