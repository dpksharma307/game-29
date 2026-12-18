import { DurableObject } from 'cloudflare:workers';
import type { Seat } from '../engine/seats';
import type { Settings } from '../engine/settings';
import {
  CLOSE,
  isKey,
  KEPT_HOURS,
  KEPT_HOURS_UNSTARTED,
  PING,
  PONG,
  PROTOCOL,
  LATE,
  tableRequestFrom,
  type TableRequest,
} from '../match/protocol';
import { recordFromText, settingsFrom, VERSION, type MatchRecord } from '../match/record';
import { Room, type Member, type VisitorConnection } from './room';

export interface Env {
  readonly TABLES: DurableObjectNamespace<TableObject>;
  /** The addresses of our game, separated by spaces. Other websites cannot use the server. */
  readonly ORIGINS: string;
  /** How often one address may create a table, and connect. */
  readonly CREATIONS: RateLimit;
  readonly CONNECTIONS: RateLimit;
  /** "off" ignores the two limits. Only for tests, where everyone has the same address. */
  readonly LIMITS?: string;
  /** Shortens every pause by this factor. Only for tests and measurements. */
  readonly SPEED?: string;
  /** Shortens the time limits for people in the same way. */
  readonly CLOCK_SPEED?: string;
  /** "on" lets people at a table talk with each other. Anything else switches it off. */
  readonly VOICE?: string;
}

/** What is kept with an open connection, so that it is still known after the table has slept. */
interface Attached {
  readonly isIdle: boolean;
  readonly talker: VisitorConnection['talker'];
  /** Missing in what was kept before there were spectators. */
  readonly spectator?: VisitorConnection['spectator'];
}

const attachedTo = (socket: WebSocket): Attached =>
  (socket.deserializeAttachment() as Attached | null) ?? { isIdle: false, talker: null };

const HOUR = 60 * 60 * 1000;

const MAX_REQUEST = 1000;

/** Raise the first part when tables stored before can no longer be read. */
const STORED_VERSION = `2.${String(VERSION)}`;

/**
 * What is stored about a table besides its steps. Players can read about it in
 * src/ui/friends/Stored.tsx, so a change here changes that text too.
 */
interface TableInfo {
  readonly version: string;
  readonly settings: Settings;
  readonly members: readonly Member[];
  /** The hashes of the keys of players whom the host has removed. */
  readonly refused?: readonly string[];
  /** When it was created, or last came back to the waiting room. */
  readonly createdAt: number;
  /** The current match. Its steps come after those of earlier ones. */
  readonly match: {
    readonly firstDealer: Seat;
    readonly stepsBefore: number;
    readonly startedAt: number;
  } | null;
}

// Cloudflare looks for this name.
export default {
  async fetch(request, env): Promise<Response> {
    const { pathname } = new URL(request.url);
    const origin = request.headers.get('Origin') ?? '';
    const id = /^\/tables\/([0-9a-f]{64})$/.exec(pathname)?.[1];
    if (pathname !== '/tables' && !id) return new Response('Not found', { status: 404 });
    if (!env.ORIGINS.split(' ').includes(origin)) return new Response('Not allowed', { status: 403 });
    if (id) return connect(request, id, env);
    if (request.method !== 'POST') return new Response('Not found', { status: 404 });
    const response = await createTable(request, env);
    response.headers.set('Access-Control-Allow-Origin', origin);
    return response;
  },
} satisfies ExportedHandler<Env>;

async function createTable(request: Request, env: Env): Promise<Response> {
  if (!(await isWithin(env.CREATIONS, request, env))) return new Response('Too many', { status: 429 });
  let table: TableRequest;
  try {
    const text = await request.text();
    if (text.length > MAX_REQUEST) throw new Error('Too long');
    table = tableRequestFrom(JSON.parse(text));
  } catch {
    return new Response('Not a table', { status: 400 });
  }
  const id = env.TABLES.newUniqueId();
  try {
    await env.TABLES.get(id).create(table);
  } catch (error) {
    if (!isDailyLimit(error)) throw error;
    return new Response('Daily limit', { status: 503 });
  }
  return Response.json({ table: id.toString() }, { status: 201 });
}

async function connect(request: Request, id: string, env: Env): Promise<Response> {
  if (request.headers.get('Upgrade') !== 'websocket') {
    return new Response('This address is for playing', { status: 426 });
  }
  if (!(await isWithin(env.CONNECTIONS, request, env))) return closed(CLOSE.busy);
  let table: DurableObjectStub<TableObject>;
  try {
    table = env.TABLES.get(env.TABLES.idFromString(id));
  } catch {
    return closed(CLOSE.gone); // It cannot be one of ours.
  }
  try {
    return await table.fetch(request);
  } catch (error) {
    if (!isDailyLimit(error)) throw error;
    return closed(CLOSE.limit);
  }
}

/** Cloudflare counts roughly, for one minute. We store no addresses. */
async function isWithin(limit: RateLimit, request: Request, env: Env): Promise<boolean> {
  if (env.LIMITS === 'off') return true;
  return (await limit.limit({ key: request.headers.get('CF-Connecting-IP') ?? '' })).success;
}

/** Cloudflare's errors name the free plan when its allowance for the day is used up. */
const isDailyLimit = (error: unknown) => /free tier/i.test(String(error));

/**
 * Accepts a connection only to close it with a reason. A browser does not tell a
 * page why a connection was refused, but it does tell why one was closed.
 */
function closed(code: number): Response {
  const { 0: client, 1: server } = new WebSocketPair();
  server.accept();
  server.close(code);
  return accepted(client);
}

const accepted = (webSocket: WebSocket) =>
  new Response(null, {
    status: 101,
    webSocket,
    headers: { 'Sec-WebSocket-Protocol': PROTOCOL },
  });

/**
 * Stores one online table and keeps its connections. It may be put to sleep or
 * stopped at any time, and then starts again from what is stored.
 */
export class TableObject extends DurableObject<Env> {
  readonly #sql: SqlStorage;
  #info: TableInfo | null = null;
  #room: Room | null = null;
  /** How many steps are stored, of all matches together. */
  #stored = 0;
  readonly #connections = new Map<WebSocket, VisitorConnection>();
  /** When each visitor last sent a message. Cloudflare remembers the last test of the connection. */
  readonly #heardAt = new Map<WebSocket, number>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.#sql = ctx.storage.sql;
    // Answered without waking the table.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    const sockets = ctx.getWebSockets();
    try {
      this.#info = this.#loadInfo();
      if (!this.#info) return;
      this.#room = this.#openRoom(this.#info, sockets.length > 0);
    } catch (error) {
      if (isDailyLimit(error)) throw error;
      // It was stored by an older version, or is damaged. The players are told that it is gone.
      for (const socket of sockets) socket.close(CLOSE.gone);
      return;
    }
    // Visitors who were connected while the table slept still know how things are.
    this.#room.wakeUp(
      new Map(sockets.map((socket) => [this.#keyHashOf(socket), this.#connectionOf(socket)])),
    );
  }

  /** Sets up a new table. Its creator sits South until they choose another seat. */
  async create({ settings, name, key }: TableRequest): Promise<void> {
    const createdAt = Date.now();
    const members: Member[] = [{ seat: 'south', name, keyHash: await hashOf(key) }];
    this.#sql.exec('CREATE TABLE info (json TEXT NOT NULL)');
    this.#sql.exec(
      'CREATE TABLE steps (number INTEGER PRIMARY KEY, step TEXT NOT NULL, score TEXT NOT NULL, at INTEGER NOT NULL)',
    );
    this.#info = { version: STORED_VERSION, settings, members, createdAt, match: null };
    this.#sql.exec('INSERT INTO info (json) VALUES (?)', JSON.stringify(this.#info));
    await this.ctx.storage.setAlarm(createdAt + KEPT_HOURS_UNSTARTED * HOUR);
    this.#room = this.#openRoom(this.#info, false);
  }

  /** Connects a visitor. The key alone decides whose seat they get, if any. */
  override async fetch(request: Request): Promise<Response> {
    const [protocol, key, ...rest] = (request.headers.get('Sec-WebSocket-Protocol') ?? '')
      .split(',')
      .map((part) => part.trim());
    const canJoinLate = rest.length === 1 && rest[0] === LATE;
    if (protocol !== PROTOCOL || !isKey(key) || (rest.length > 0 && !canJoinLate)) {
      return new Response('Not a key', { status: 400 });
    }
    const keyHash = await hashOf(key);
    if (!this.#room) return closed(CLOSE.gone);
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server, canJoinLate ? [keyHash, LATE] : [keyHash]);
    this.#room.connect(keyHash, this.#connectionOf(server));
    return accepted(client);
  }

  override webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): void {
    if (typeof message !== 'string') return;
    this.#heardAt.set(socket, Date.now());
    this.#room?.receive(this.#keyHashOf(socket), this.#connectionOf(socket), message);
  }

  override webSocketClose(socket: WebSocket): void {
    this.#room?.disconnect(this.#keyHashOf(socket), this.#connectionOf(socket));
    this.#connections.delete(socket);
    this.#heardAt.delete(socket);
  }

  override webSocketError(socket: WebSocket): void {
    this.webSocketClose(socket);
  }

  /** Deletes the table 24 hours after its last move, or an hour after nobody started it. */
  override async alarm(): Promise<void> {
    if (!this.#info) {
      // It cannot be read, so nobody can use it anymore.
      await this.ctx.storage.deleteAll();
      return;
    }
    const { createdAt, match } = this.#info;
    const [last] = this.#sql
      .exec<{ at: number }>('SELECT at FROM steps ORDER BY number DESC LIMIT 1')
      .toArray();
    const end = match
      ? Math.max(match.startedAt, last?.at ?? 0) + KEPT_HOURS * HOUR
      : createdAt + KEPT_HOURS_UNSTARTED * HOUR;
    if (end > Date.now()) {
      await this.ctx.storage.setAlarm(end);
      return;
    }
    this.#info = null;
    this.#room = null;
    for (const socket of this.ctx.getWebSockets()) socket.close(CLOSE.gone);
    await this.ctx.storage.deleteAll();
  }

  #openRoom(info: TableInfo, alreadyShown: boolean): Room {
    const { settings, members, refused = [], match } = info;
    return new Room({
      settings,
      members,
      refused,
      alreadyShown,
      ...(match && { record: this.#loadRecord(settings, match) }),
      saveMembers: (changed) => {
        this.#saveInfo({ members: changed });
      },
      beginMatch: ({ firstDealer }) => {
        this.#saveInfo({
          match: { firstDealer, stepsBefore: this.#stored, startedAt: Date.now() },
        });
      },
      saveMatch: this.#saveSteps,
      endMatch: () => {
        const createdAt = Date.now();
        this.#saveInfo({ match: null, createdAt });
        void this.ctx.storage.setAlarm(createdAt + KEPT_HOURS_UNSTARTED * HOUR);
      },
      saveRefused: (changed) => {
        this.#saveInfo({ refused: changed });
      },
      saveSettings: (changed) => {
        this.#saveInfo({ settings: changed });
      },
      speed: Number(this.env.SPEED ?? 1),
      clockSpeed: Number(this.env.CLOCK_SPEED ?? 1),
      voice: this.env.VOICE === 'on',
    });
  }

  #saveInfo(changes: Partial<TableInfo>): void {
    if (!this.#info) return;
    const info = { ...this.#info, ...changes };
    this.#write('UPDATE info SET json = ?', JSON.stringify(info));
    this.#info = info;
  }

  /** Stores the steps that are new, one row each. */
  #saveSteps = ({ steps, gamePoints }: MatchRecord): void => {
    const before = this.#info?.match?.stepsBefore ?? 0;
    for (const step of steps.slice(this.#stored - before)) {
      this.#write(
        'INSERT INTO steps (number, step, score, at) VALUES (?, ?, ?, ?)',
        this.#stored + 1,
        JSON.stringify(step),
        JSON.stringify(gamePoints),
        Date.now(),
      );
      this.#stored++;
    }
  };

  /** Writes, or tells everyone that the server has reached its limit for the day. */
  #write(query: string, ...values: SqlStorageValue[]): void {
    try {
      this.#sql.exec(query, ...values);
    } catch (error) {
      if (isDailyLimit(error)) {
        for (const socket of this.ctx.getWebSockets()) socket.close(CLOSE.limit);
      }
      throw error;
    }
  }

  #loadInfo(): TableInfo | null {
    const exists = this.#sql.exec("SELECT 1 FROM sqlite_master WHERE name = 'info'").toArray();
    if (exists.length === 0) return null;
    const { json } = this.#sql.exec<{ json: string }>('SELECT json FROM info').one();
    const info = JSON.parse(json) as TableInfo;
    if (info.version !== STORED_VERSION) throw new Error('It was stored by another version.');
    const last = this.#sql.exec<{ count: number }>('SELECT count(*) AS count FROM steps').one();
    this.#stored = last.count;
    // Tables from before a setting was added get its default.
    return { ...info, settings: settingsFrom(info.settings) };
  }

  /** The stored match, or an error if it cannot be read. */
  #loadRecord(settings: Settings, match: NonNullable<TableInfo['match']>): MatchRecord {
    const rows = this.#sql
      .exec<{ step: string; score: string }>(
        'SELECT step, score FROM steps WHERE number > ? ORDER BY number',
        match.stepsBefore,
      )
      .toArray();
    const score = rows.at(-1)?.score ?? '{"south-north":0,"east-west":0}';
    return recordFromText(
      JSON.stringify({
        version: VERSION,
        settings,
        firstDealer: match.firstDealer,
        steps: rows.map(({ step }) => JSON.parse(step) as unknown),
        gamePoints: JSON.parse(score) as unknown,
      }),
    );
  }

  #keyHashOf(socket: WebSocket): string {
    return this.ctx.getTags(socket)[0] ?? '';
  }

  /** The same object for a socket each time, because the table compares them. */
  #connectionOf(socket: WebSocket): VisitorConnection {
    let connection = this.#connections.get(socket);
    if (!connection) {
      // A visitor who has just come, or whose table has just woken up, was there until now.
      this.#heardAt.set(socket, Date.now());
      connection = {
        get isIdle() {
          return attachedTo(socket).isIdle;
        },
        set isIdle(isIdle) {
          if (isIdle !== this.isIdle) socket.serializeAttachment({ ...attachedTo(socket), isIdle });
        },
        get talker() {
          return attachedTo(socket).talker;
        },
        set talker(talker) {
          socket.serializeAttachment({ ...attachedTo(socket), talker });
        },
        get spectator() {
          return attachedTo(socket).spectator ?? null;
        },
        set spectator(spectator) {
          socket.serializeAttachment({ ...attachedTo(socket), spectator });
        },
        canJoinLate: this.ctx.getTags(socket).includes(LATE),
        heardAt: () =>
          Math.max(
            this.#heardAt.get(socket) ?? 0,
            this.ctx.getWebSocketAutoResponseTimestamp(socket)?.getTime() ?? 0,
          ),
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

const hashOf = async (text: string) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
