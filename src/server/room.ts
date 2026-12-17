import type { Seat } from '../engine/seats';
import type { Settings } from '../engine/settings';
import { isNameTaken, usableName } from '../match/names';
import {
  CLOSE,
  clientMessageFrom,
  PHRASE_PAUSE,
  type ClientMessage,
  type RoomView,
  type SeatProblem,
  type ServerMessage,
} from '../match/protocol';
import type { RandomSource } from '../match/random';
import type { MatchRecord } from '../match/record';
import { OnlineTable, type Connection } from './table';

/** More messages than this at once, or a second in the long run, close a connection. */
const BURST = 30;
const PER_SECOND = 5;

/** A player who has not been heard from for this long is gone. Their browser writes every 15 seconds. */
export const SILENT_TIME = 35_000;
/** How often to look for them while someone's time is running. */
const LISTEN_EVERY = 5_000;

/** More people than this never need to look at one table at the same time. */
const MOST_VISITORS = 12;

/** How many removed players are remembered. More than any honest table needs. */
const MOST_REFUSED = 50;

/** A connection that knows when its visitor was last heard from. */
export interface VisitorConnection extends Connection {
  heardAt: () => number;
  /** Set while they talk with the others. It has to outlast a sleeping table. */
  talker: { readonly id: string; readonly muted: boolean } | null;
}

/** A person who has a seat. */
export interface Member {
  readonly seat: Seat;
  readonly name: string;
  /** A hash of their key, so that the key itself is not stored. */
  readonly keyHash: string;
}

/** An open connection to the table, with or without a seat. */
interface Visitor {
  readonly connection: VisitorConnection;
  /** The last view of the room sent, so that a visitor is told only about changes. */
  sent: string;
  /** How many messages they may still send now. It fills up again with time. */
  allowance: number;
  heardAt: number;
}

interface RoomOptions {
  settings: Settings;
  /** In the order in which they came. */
  members: readonly Member[];
  /** The hashes of removed players' keys. */
  refused?: readonly string[];
  /** The match, if it has started. */
  record?: MatchRecord;
  /** The connected players have already seen everything. */
  alreadyShown?: boolean;
  saveMembers: (members: readonly Member[]) => void;
  /** Called with a new match, before its first step. */
  beginMatch: (record: MatchRecord) => void;
  saveMatch: (record: MatchRecord) => void;
  /** Called when the table is back in the waiting room. */
  endMatch: () => void;
  saveRefused: (refused: readonly string[]) => void;
  saveSettings: (settings: Settings) => void;
  random?: RandomSource;
  speed?: number;
  /** Shortens the time limits for people. Only for tests. */
  clockSpeed?: number;
  /** Whether people may talk with each other. */
  voice?: boolean;
}

/**
 * A table that friends share: who sits where, who is host, and the match once it
 * has started. Visitors are told apart by the hash of their key. This knows
 * nothing about the network or where anything is stored.
 */
export class Room {
  readonly #options: RoomOptions;
  readonly #speed: number;
  readonly #visitors = new Map<string, Visitor>();
  /** When each person last sent a ready-made message. */
  readonly #spokeAt = new Map<string, number>();
  #members: readonly Member[];
  #refused: readonly string[];
  #settings: Settings;
  #table: OnlineTable | null = null;
  #listening: ReturnType<typeof setTimeout> | undefined;

  constructor(options: RoomOptions) {
    this.#options = options;
    this.#members = options.members;
    this.#refused = options.refused ?? [];
    this.#settings = options.settings;
    this.#speed = options.speed ?? 1;
    if (options.record) this.#table = this.#newTable(options.record, options.alreadyShown);
  }

  /** Takes in a visitor. An earlier connection with the same key is closed. */
  connect(keyHash: string, connection: VisitorConnection): void {
    const member = this.#memberWith(keyHash);
    if (this.#refused.includes(keyHash)) {
      connection.close(CLOSE.removed);
      return;
    }
    if (this.#table && !member) {
      connection.close(CLOSE.started);
      return;
    }
    const earlier = this.#visitors.get(keyHash);
    if (!earlier && !member && this.#visitors.size >= MOST_VISITORS) {
      connection.close(CLOSE.busy);
      return;
    }
    this.#visitors.set(keyHash, newVisitor(connection));
    this.#tellEveryone();
    if (this.#table && member) this.#table.connect(member.seat, connection);
    else earlier?.connection.close(CLOSE.replaced);
  }

  /** Takes over the connections from before the table slept. Their visitors know how things are. */
  wakeUp(connections: ReadonlyMap<string, VisitorConnection>): void {
    const players = this.#members.flatMap(({ keyHash, seat }) => {
      const connection = connections.get(keyHash);
      return connection ? [[seat, connection] as const] : [];
    });
    this.#table?.wakeUp(new Map(players));
    for (const [keyHash, connection] of connections) {
      this.#visitors.set(keyHash, newVisitor(connection));
    }
    for (const [keyHash, visitor] of this.#visitors) visitor.sent = this.#roomFor(keyHash);
  }

  /** `since` is when the visitor was last heard from. */
  disconnect(keyHash: string, connection: Connection, since = Date.now()): void {
    if (this.#visitors.get(keyHash)?.connection !== connection) {
      // It was replaced, or its end is what woke the table. Then the others do not know yet.
      for (const visitor of this.#visitors.values()) visitor.sent = '';
      this.#tellEveryone();
      return;
    }
    this.#visitors.delete(keyHash);
    this.#tellEveryone();
    const member = this.#memberWith(keyHash);
    if (member) this.#table?.disconnect(member.seat, connection, since);
  }

  /** Handles whatever a visitor sent. Anything that is not a fitting message is ignored. */
  receive(keyHash: string, connection: Connection, text: string): void {
    const visitor = this.#visitors.get(keyHash);
    if (visitor?.connection !== connection) return;
    if (!this.#mayGoOn(visitor)) {
      this.disconnect(keyHash, connection);
      connection.close(CLOSE.tooMany);
      return;
    }
    const message = clientMessageFrom(text);
    if (message?.type === 'sit') {
      const problem = this.#sit(keyHash, message);
      if (problem) send(connection, { type: 'not-seated', problem });
      return;
    }
    const member = this.#memberWith(keyHash);
    if (!message || !member) return;
    switch (message.type) {
      case 'act':
      case 'ready':
      case 'resume':
        this.#table?.receive(member.seat, message);
        break;
      case 'leave':
        visitor.connection.talker = null;
        this.#leave(member, connection);
        this.#tellEveryone();
        break;
      case 'start':
        if (member === this.#host()) this.#start();
        break;
      case 'end-match':
        if (member === this.#host()) this.#endMatch(member);
        break;
      case 'remove':
        if (member === this.#host() && message.seat !== member.seat) this.#remove(message.seat);
        break;
      case 'change-settings':
        if (member !== this.#host() || this.#table) break;
        this.#options.saveSettings(message.settings);
        this.#settings = message.settings;
        this.#tellEveryone();
        break;
      case 'say':
        this.#say(member, message);
        break;
      case 'talk':
        if (!this.#options.voice) break;
        visitor.connection.talker = {
          id: visitor.connection.talker?.id ?? crypto.randomUUID(),
          muted: message.muted,
        };
        this.#tellEveryone();
        break;
      case 'stop-talking':
        visitor.connection.talker = null;
        this.#tellEveryone();
        break;
      case 'signal':
        this.#passOn(visitor.connection, message);
    }
  }

  /** Gives a visitor a seat, or tells why not. */
  #sit(keyHash: string, message: Extract<ClientMessage, { type: 'sit' }>): SeatProblem | null {
    if (this.#table) return null;
    const { seat } = message;
    const others = this.#members.filter((member) => member.keyHash !== keyHash);
    if (others.some((member) => member.seat === seat)) return 'seat-taken';
    const name = usableName(message.name);
    if (name === null) return 'name-unusable';
    if (isNameTaken(name, others.map((member) => member.name))) return 'name-taken';
    const changed: Member = { seat, name, keyHash };
    // Changing seats keeps the place in the order.
    const isNew = !this.#memberWith(keyHash);
    this.#setMembers(
      isNew
        ? [...this.#members, changed]
        : this.#members.map((member) => (member.keyHash === keyHash ? changed : member)),
    );
    return null;
  }

  /** Frees a seat. During a match it stays theirs, and a bot plays for them (TIME-3). */
  #leave(member: Member, connection: Connection): void {
    if (this.#table && !this.#table.isOver) {
      this.#table.leave(member.seat);
      return;
    }
    this.#table?.disconnect(member.seat, connection);
    this.#setMembers(this.#members.filter((other) => other !== member));
  }

  #start(): void {
    if (this.#table && !this.#table.isOver) return;
    const table = this.#newTable();
    this.#options.beginMatch(table.record);
    this.#table = table;
    for (const [keyHash, { connection }] of this.#visitors) {
      if (this.#memberWith(keyHash)) continue;
      this.#visitors.delete(keyHash);
      connection.close(CLOSE.started);
    }
    this.#tellEveryone();
    for (const { keyHash, seat } of this.#members) {
      const visitor = this.#visitors.get(keyHash);
      if (visitor) table.connect(seat, visitor.connection);
    }
  }

  /** Brings everyone back to the waiting room. */
  #endMatch({ seat }: Member): void {
    if (!this.#table) return;
    this.#options.endMatch();
    this.#table.end();
    this.#table = null;
    this.#tellEveryone();
    for (const { connection } of this.#visitors.values()) send(connection, { type: 'match-ended', seat });
  }

  /** Takes someone's seat away. During a match a bot plays it from now on. */
  #remove(seat: Seat): void {
    const member = this.#members.find((other) => other.seat === seat);
    if (!member) return;
    const { keyHash } = member;
    this.#refused = [...this.#refused, keyHash].slice(-MOST_REFUSED);
    this.#options.saveRefused(this.#refused);
    const visitor = this.#visitors.get(keyHash);
    this.#visitors.delete(keyHash);
    this.#table?.leave(seat);
    if (visitor) this.#table?.disconnect(seat, visitor.connection);
    this.#setMembers(this.#members.filter((other) => other !== member));
    visitor?.connection.close(CLOSE.removed);
  }

  #say({ keyHash, seat }: Member, { phrase }: Extract<ClientMessage, { type: 'say' }>): void {
    const now = Date.now();
    if (!this.#table || now - (this.#spokeAt.get(keyHash) ?? -Infinity) < PHRASE_PAUSE) return;
    this.#spokeAt.set(keyHash, now);
    for (const { connection } of this.#visitors.values()) {
      send(connection, { type: 'said', seat, phrase });
    }
  }

  /** Passes on what one talker's browser tells another's. It is neither read nor kept. */
  #passOn({ talker }: VisitorConnection, { to, signal }: Extract<ClientMessage, { type: 'signal' }>): void {
    if (!talker || talker.id === to) return;
    for (const { connection } of this.#visitors.values()) {
      if (connection.talker?.id === to) send(connection, { type: 'signal', from: talker.id, signal });
    }
  }

  #newTable(record?: MatchRecord, alreadyShown = false): OnlineTable {
    const { saveMatch, random } = this.#options;
    return new OnlineTable({
      people: this.#members.map(({ seat }) => seat),
      settings: this.#settings,
      alreadyShown,
      save: saveMatch,
      speed: this.#speed,
      clockSpeed: this.#options.clockSpeed ?? 1,
      onChange: () => {
        this.#tellEveryone();
        this.#listen();
      },
      ...(record && { record }),
      ...(random && { random }),
    });
  }

  #setMembers(members: readonly Member[]): void {
    this.#options.saveMembers(members);
    this.#members = members;
    this.#tellEveryone();
  }

  #memberWith(keyHash: string): Member | undefined {
    return this.#members.find((member) => member.keyHash === keyHash);
  }

  #host(): Member | undefined {
    const here = this.#members.filter(({ keyHash }) => this.#visitors.has(keyHash));
    return here.find(({ seat }) => !this.#table?.isStandIn(seat)) ?? here[0];
  }

  /**
   * While someone's time is running, notices visitors who have gone without a word,
   * for example because their phone has lost its connection.
   */
  #listen(): void {
    if (this.#listening !== undefined || !this.#table?.hasClock) return;
    this.#listening = setTimeout(() => {
      this.#listening = undefined;
      for (const [keyHash, { connection }] of [...this.#visitors]) {
        const since = connection.heardAt();
        if (Date.now() - since < SILENT_TIME) continue;
        this.disconnect(keyHash, connection, since);
        connection.close(CLOSE.silent);
      }
      this.#listen();
    }, LISTEN_EVERY);
  }

  #tellEveryone(): void {
    for (const [keyHash, visitor] of this.#visitors) {
      const text = this.#roomFor(keyHash);
      if (text === visitor.sent) continue;
      visitor.sent = text;
      visitor.connection.send(text);
    }
  }

  /** Lists every field by name, so that a hash is never sent. */
  #roomFor(visitorHash: string): string {
    const room: RoomView = {
      you: this.#memberWith(visitorHash)?.seat ?? null,
      host: this.#host()?.seat ?? null,
      members: this.#members.map(({ seat, name, keyHash }) => ({
        seat,
        name,
        away: !this.#visitors.has(keyHash),
        bot: this.#table?.isStandIn(seat) ?? false,
      })),
      settings: this.#settings,
      started: this.#table !== null,
      ...(this.#options.voice && {
        talkers: this.#members.flatMap(({ seat, keyHash }) => {
          const talker = this.#visitors.get(keyHash)?.connection.talker;
          return talker ? [{ id: talker.id, seat, muted: talker.muted }] : [];
        }),
      }),
    };
    const message: ServerMessage = { type: 'room', room };
    return JSON.stringify(message);
  }

  /** Counts a message, and tells whether the visitor is still within the limits. */
  #mayGoOn(visitor: Visitor): boolean {
    const now = Date.now();
    const regained = ((now - visitor.heardAt) / 1000) * PER_SECOND * this.#speed;
    visitor.allowance = Math.min(visitor.allowance + regained, BURST) - 1;
    visitor.heardAt = now;
    return visitor.allowance >= 0;
  }
}

const newVisitor = (connection: VisitorConnection): Visitor => ({
  connection,
  sent: '',
  allowance: BURST,
  heardAt: Date.now(),
});

const send = (connection: Connection, message: ServerMessage) => {
  connection.send(JSON.stringify(message));
};
