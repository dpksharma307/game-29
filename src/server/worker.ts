import { DurableObject } from 'cloudflare:workers';
import type { Seat } from '../engine/seats';
import { LiveMatch } from '../match/live';
import { CLOSE, tableRequestFrom, type TableRequest } from '../match/protocol';
import { recordFromText, seatFrom, VERSION, type MatchRecord } from '../match/record';
import { OnlineTable, type Connection } from './table';

export interface Env {
  readonly TABLES: DurableObjectNamespace<TableObject>;
  /** Needed to create a table until phase 15. Without it nobody can. */
  readonly CREATE_PASSWORD?: string;
  /** Shortens every pause by this factor. Only for tests and measurements. */
  readonly SPEED?: string;
}

/** How long a table is kept after its last move, in milliseconds. */
const KEPT_FOR = 24 * 60 * 60 * 1000;

/** The name of our messages. A player connects with it and their key as WebSocket protocols. */
const PROTOCOL = 'game-29';

const MAX_REQUEST = 1000;

/** What is stored about a table besides its steps. */
interface TableInfo extends Pick<MatchRecord, 'settings' | 'firstDealer'> {
  readonly version: number;
  readonly people: readonly Seat[];
  /** A hash of each person's key, so that the keys themselves are not stored. */
  readonly keyHashes: Readonly<Partial<Record<Seat, string>>>;
  readonly createdAt: number;
}

// Cloudflare looks for this name.
export default {
  async fetch(request, env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/tables' && request.method === 'POST') return createTable(request, env);
    const id = /^\/tables\/([0-9a-f]{64})$/.exec(pathname)?.[1];
    const table = id && tableWith(id, env);
    if (!table) return new Response('Not found', { status: 404 });
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('This address is for playing', { status: 426 });
    }
    return table.fetch(request);
  },
} satisfies ExportedHandler<Env>;

async function createTable(request: Request, env: Env): Promise<Response> {
  const password = request.headers.get('Authorization')?.replace(/^Bearer /, '') ?? '';
  if (!env.CREATE_PASSWORD || (await hashOf(password)) !== (await hashOf(env.CREATE_PASSWORD))) {
    return new Response('Not allowed', { status: 401 });
  }
  let table: TableRequest;
  try {
    const text = await request.text();
    if (text.length > MAX_REQUEST) throw new Error('Too long');
    table = tableRequestFrom(JSON.parse(text));
  } catch {
    return new Response('Not a table', { status: 400 });
  }
  const id = env.TABLES.newUniqueId();
  const keys = await env.TABLES.get(id).create(table);
  return Response.json({ table: id.toString(), keys }, { status: 201 });
}

/** The table with this ID, or null if it cannot be one of ours. */
function tableWith(id: string, env: Env): DurableObjectStub<TableObject> | null {
  try {
    return env.TABLES.get(env.TABLES.idFromString(id));
  } catch {
    return null;
  }
}

/**
 * Stores one online table and keeps its connections. It may be put to sleep or
 * stopped at any time, and then starts again from what is stored.
 */
export class TableObject extends DurableObject<Env> {
  readonly #sql: SqlStorage;
  #info: TableInfo | null;
  #table: OnlineTable | null = null;
  /** How many steps of the match are stored. */
  #stored = 0;
  readonly #connections = new Map<WebSocket, Connection>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.#sql = ctx.storage.sql;
    this.#info = this.#loadInfo();
    const sockets = ctx.getWebSockets();
    if (!this.#info) return;
    try {
      this.#table = this.#openTable(this.#info, this.#loadRecord(this.#info), sockets.length > 0);
    } catch {
      // It was stored by an older version, or is damaged. The players are told that it is gone.
      for (const socket of sockets) socket.close(CLOSE.gone);
      return;
    }
    // Players who were connected while the table slept still have the current state.
    this.#table.wakeUp(
      new Map(sockets.map((socket) => [this.#seatOf(socket), this.#connectionOf(socket)])),
    );
  }

  /** Sets up a new table, and returns the secret key of each person. */
  async create({ settings, people }: TableRequest): Promise<Partial<Record<Seat, string>>> {
    const keys = people.map((seat) => [seat, randomKey()] as const);
    const hashes = await Promise.all(keys.map(async ([seat, key]) => [seat, await hashOf(key)]));
    const { firstDealer } = new LiveMatch({ people, settings }).record;
    const createdAt = Date.now();
    this.#info = {
      version: VERSION,
      settings,
      firstDealer,
      people,
      keyHashes: Object.fromEntries(hashes) as TableInfo['keyHashes'],
      createdAt,
    };
    this.#sql.exec('CREATE TABLE info (json TEXT NOT NULL)');
    this.#sql.exec(
      'CREATE TABLE steps (number INTEGER PRIMARY KEY, step TEXT NOT NULL, score TEXT NOT NULL, at INTEGER NOT NULL)',
    );
    this.#sql.exec('INSERT INTO info (json) VALUES (?)', JSON.stringify(this.#info));
    await this.ctx.storage.setAlarm(createdAt + KEPT_FOR);
    this.#table = this.#openTable(this.#info, this.#loadRecord(this.#info), false);
    return Object.fromEntries(keys);
  }

  /** Connects a player. The key alone decides the seat. */
  override async fetch(request: Request): Promise<Response> {
    const [protocol, key, ...rest] = (request.headers.get('Sec-WebSocket-Protocol') ?? '')
      .split(',')
      .map((part) => part.trim());
    const hash = await hashOf(key ?? '');
    const seat = this.#info?.people.find((person) => this.#info?.keyHashes[person] === hash);
    // A wrong key and a table that does not exist look the same.
    if (!seat || !this.#table || protocol !== PROTOCOL || rest.length > 0) {
      return new Response('Not found', { status: 404 });
    }
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server, [seat]);
    this.#table.connect(seat, this.#connectionOf(server));
    return new Response(null, {
      status: 101,
      webSocket: client,
      headers: { 'Sec-WebSocket-Protocol': PROTOCOL },
    });
  }

  override webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): void {
    if (typeof message !== 'string') return;
    this.#table?.receive(this.#seatOf(socket), this.#connectionOf(socket), message);
  }

  override webSocketClose(socket: WebSocket): void {
    this.#table?.disconnect(this.#seatOf(socket), this.#connectionOf(socket));
    this.#connections.delete(socket);
  }

  override webSocketError(socket: WebSocket): void {
    this.webSocketClose(socket);
  }

  /** Deletes the table 24 hours after its last move. */
  override async alarm(): Promise<void> {
    if (!this.#info) return;
    const [last] = this.#sql
      .exec<{ at: number }>('SELECT at FROM steps ORDER BY number DESC LIMIT 1')
      .toArray();
    const end = (last?.at ?? this.#info.createdAt) + KEPT_FOR;
    if (end > Date.now()) {
      await this.ctx.storage.setAlarm(end);
      return;
    }
    this.#info = null;
    this.#table = null;
    for (const socket of this.ctx.getWebSockets()) socket.close(CLOSE.gone);
    await this.ctx.storage.deleteAll();
  }

  #openTable(info: TableInfo, record: MatchRecord, alreadyShown: boolean): OnlineTable {
    this.#stored = record.steps.length;
    return new OnlineTable({
      people: info.people,
      record,
      alreadyShown,
      save: this.#save,
      speed: Number(this.env.SPEED ?? 1),
    });
  }

  /** Stores the steps that are new, one row each. */
  #save = ({ steps, gamePoints }: MatchRecord): void => {
    for (const step of steps.slice(this.#stored)) {
      this.#sql.exec(
        'INSERT INTO steps (number, step, score, at) VALUES (?, ?, ?, ?)',
        ++this.#stored,
        JSON.stringify(step),
        JSON.stringify(gamePoints),
        Date.now(),
      );
    }
  };

  #loadInfo(): TableInfo | null {
    const exists = this.#sql.exec("SELECT 1 FROM sqlite_master WHERE name = 'info'").toArray();
    if (exists.length === 0) return null;
    const { json } = this.#sql.exec<{ json: string }>('SELECT json FROM info').one();
    return JSON.parse(json) as TableInfo;
  }

  /** The stored match, or an error if it cannot be read. */
  #loadRecord({ version, settings, firstDealer }: TableInfo): MatchRecord {
    const rows = this.#sql
      .exec<{ step: string; score: string }>('SELECT step, score FROM steps ORDER BY number')
      .toArray();
    const score = rows.at(-1)?.score ?? '{"south-north":0,"east-west":0}';
    return recordFromText(
      JSON.stringify({
        version,
        settings,
        firstDealer,
        steps: rows.map(({ step }) => JSON.parse(step) as unknown),
        gamePoints: JSON.parse(score) as unknown,
      }),
    );
  }

  #seatOf(socket: WebSocket): Seat {
    return seatFrom(this.ctx.getTags(socket)[0]);
  }

  /** The same object for a socket each time, because the table compares them. */
  #connectionOf(socket: WebSocket): Connection {
    let connection = this.#connections.get(socket);
    if (!connection) {
      connection = {
        send: (text) => {
          // It may have just closed, which is noticed a moment later.
          if (socket.readyState === WebSocket.OPEN) socket.send(text);
        },
        close: (code) => {
          socket.close(code);
        },
      };
      this.#connections.set(socket, connection);
    }
    return connection;
  }
}

/** 256 random bits, as text. */
const randomKey = () => toHex(crypto.getRandomValues(new Uint8Array(32)));

const hashOf = async (text: string) =>
  toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));

const toHex = (bytes: Uint8Array) =>
  [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
