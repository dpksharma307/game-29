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

/** More people than this never need to look at one table at the same time. */
const MOST_VISITORS = 12;

/** A person who has a seat. */
export interface Member {
  readonly seat: Seat;
  readonly name: string;
  /** A hash of their key, so that the key itself is not stored. */
  readonly keyHash: string;
}

/** An open connection to the table, with or without a seat. */
interface Visitor {
  readonly connection: Connection;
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
  /** The match, if it has started. */
  record?: MatchRecord;
  /** The connected players have already seen everything. */
  alreadyShown?: boolean;
  saveMembers: (members: readonly Member[]) => void;
  /** Called with a new match, before its first step. */
  beginMatch: (record: MatchRecord) => void;
  saveMatch: (record: MatchRecord) => void;
  random?: RandomSource;
  speed?: number;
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
  #table: OnlineTable | null = null;

  constructor(options: RoomOptions) {
    this.#options = options;
    this.#members = options.members;
    this.#speed = options.speed ?? 1;
    if (options.record) this.#table = this.#newTable(options.record, options.alreadyShown);
  }

  /** Takes in a visitor. An earlier connection with the same key is closed. */
  connect(keyHash: string, connection: Connection): void {
    const member = this.#memberWith(keyHash);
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
  wakeUp(connections: ReadonlyMap<string, Connection>): void {
    for (const [keyHash, connection] of connections) {
      this.#visitors.set(keyHash, newVisitor(connection));
    }
    for (const [keyHash, visitor] of this.#visitors) visitor.sent = this.#roomFor(keyHash);
    const players = this.#members.flatMap(({ keyHash, seat }) => {
      const connection = connections.get(keyHash);
      return connection ? [[seat, connection] as const] : [];
    });
    this.#table?.wakeUp(new Map(players));
  }

  disconnect(keyHash: string, connection: Connection): void {
    if (this.#visitors.get(keyHash)?.connection !== connection) {
      // It was replaced, or its end is what woke the table. Then the others do not know yet.
      for (const visitor of this.#visitors.values()) visitor.sent = '';
      this.#tellEveryone();
      return;
    }
    this.#visitors.delete(keyHash);
    this.#tellEveryone();
    const member = this.#memberWith(keyHash);
    if (member) this.#table?.disconnect(member.seat, connection);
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
        this.#table?.receive(member.seat, message);
        break;
      case 'leave':
        this.#leave(member, connection);
        break;
      case 'start':
        if (member === this.#host()) this.#start();
        break;
      case 'say':
        this.#say(member, message);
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

  /** Frees a seat. During a match nobody can, because the others wait for that player. */
  #leave(member: Member, connection: Connection): void {
    if (this.#table && !this.#table.isOver) return;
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

  #say({ keyHash, seat }: Member, { phrase }: Extract<ClientMessage, { type: 'say' }>): void {
    const now = Date.now();
    if (!this.#table || now - (this.#spokeAt.get(keyHash) ?? -Infinity) < PHRASE_PAUSE) return;
    this.#spokeAt.set(keyHash, now);
    for (const { connection } of this.#visitors.values()) {
      send(connection, { type: 'said', seat, phrase });
    }
  }

  #newTable(record?: MatchRecord, alreadyShown = false): OnlineTable {
    const { settings, saveMatch, random } = this.#options;
    return new OnlineTable({
      people: this.#members.map(({ seat }) => seat),
      settings,
      alreadyShown,
      save: saveMatch,
      speed: this.#speed,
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
    return this.#members.find(({ keyHash }) => this.#visitors.has(keyHash));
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
      })),
      settings: this.#options.settings,
      started: this.#table !== null,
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

const newVisitor = (connection: Connection): Visitor => ({
  connection,
  sent: '',
  allowance: BURST,
  heardAt: Date.now(),
});

const send = (connection: Connection, message: ServerMessage) => {
  connection.send(JSON.stringify(message));
};
