import type { OnlineSession } from '../match/online';
import type { Seat } from '../engine/seats';
import type { RoomView, Signal, Talker } from '../match/protocol';

/** Tells a browser how others can reach it. The sound itself does not pass through it. */
const FINDER = 'stun:stun.cloudflare.com:3478';
/** How long a browser may look for ways in which it can be reached, in milliseconds. */
export const GATHER_WITHIN = 2000;
/** How long one attempt to connect two browsers may take, and how many there are. */
export const CONNECT_WITHIN = 15_000;
export const ATTEMPTS = 3;
/** How often to look who is speaking, and how long the sign for it stays, in milliseconds. */
const LOOK_EVERY = 150;
const SIGN_STAYS = 600;
/** Speech is louder than this, and a quiet room is not. The loudest sound is 1. */
const LOUD = 0.02;

/** Why someone cannot talk, or cannot hear. */
export type VoiceProblem =
  | 'denied'
  | 'no-microphone'
  | 'unsupported'
  /** It exists, but does not start. */
  | 'failed'
  /** The device has taken the microphone away, for example for a call or when it was locked. */
  | 'stopped'
  /** The server does not offer voice anymore. */
  | 'switched-off'
  /** The browser refuses to play the others' sound. */
  | 'silent';

export type LinkStatus = 'connecting' | 'connected' | 'failed';

export interface VoiceState {
  readonly status: 'off' | 'starting' | 'on';
  readonly isMuted: boolean;
  readonly problem: VoiceProblem | null;
  /** How the connection to each other talker is, by their ID. */
  readonly links: ReadonlyMap<string, LinkStatus>;
  /** Who is speaking now, as far as this device hears it. */
  readonly speaking: ReadonlySet<Seat>;
  /** The names of the people whom this device does not play. Nobody else knows. */
  readonly silenced: ReadonlySet<string>;
}

/** The part of an online table that voice needs. */
export type VoiceTable = Pick<
  OnlineSession,
  'subscribe' | 'getState' | 'talk' | 'stopTalking' | 'signal' | 'onSignal'
>;

/** The connection to one other talker. */
interface Link {
  readonly id: string;
  /** Of two talkers, one calls and the other one waits for it. */
  readonly isCaller: boolean;
  readonly audio: HTMLAudioElement;
  status: LinkStatus;
  connection: RTCPeerConnection | null;
  attempts: number;
  timer: ReturnType<typeof setTimeout> | undefined;
  /** When something loud was last heard from there. */
  loudAt: number;
}

const OFF = {
  status: 'off',
  isMuted: false,
  problem: null,
  links: new Map(),
  speaking: new Set(),
} as const satisfies Partial<VoiceState>;

/**
 * Lets the people at a table talk with each other. Each pair of browsers is
 * connected directly, and the table's server only helps them to find each other.
 * Whatever goes wrong here becomes a problem in the state, and never an error
 * that could stop the game.
 */
export class VoiceSession {
  readonly #table: VoiceTable;
  readonly #listeners = new Set<() => void>();
  readonly #links = new Map<string, Link>();
  #state: VoiceState = { ...OFF, silenced: new Set() };
  #stream: MediaStream | null = null;
  /** Counts the times someone joined or left, to notice a microphone that comes too late. */
  #turn = 0;
  #hasAsked = false;
  #ownId: string | null = null;
  #ownLoudAt = 0;
  #looking: ReturnType<typeof setInterval> | undefined;
  #unsubscribe: (() => void) | null = null;

  constructor(table: VoiceTable) {
    this.#table = table;
  }

  subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  getState = () => this.#state;

  /** Follows the table, without using the microphone yet. */
  start(): void {
    this.#unsubscribe ??= this.#table.subscribe(this.#follow);
    this.#table.onSignal = this.#hear;
  }

  stop(): void {
    this.leave();
    this.#unsubscribe?.();
    this.#unsubscribe = null;
    this.#table.onSignal = null;
  }

  /** Asks for the microphone and joins. Only ever called when the player wants to. */
  async join(): Promise<void> {
    if (this.#state.status === 'starting') return;
    this.leave();
    const turn = this.#turn;
    // Browsers hide both on pages without encryption.
    const devices = navigator.mediaDevices as MediaDevices | undefined;
    if (!devices || !('RTCPeerConnection' in globalThis)) {
      this.#set({ problem: 'unsupported' });
      return;
    }
    this.#set({ status: 'starting' });
    let stream: MediaStream;
    try {
      stream = await devices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (error) {
      if (turn === this.#turn) this.#end(problemFrom(error));
      return;
    }
    if (turn !== this.#turn) {
      release(stream);
      return;
    }
    for (const track of stream.getTracks()) {
      track.onended = () => {
        this.#table.stopTalking();
        this.#end('stopped');
      };
      track.onmute = () => {
        this.#set({ problem: 'stopped' });
      };
      track.onunmute = () => {
        this.#set({ problem: null });
      };
    }
    this.#stream = stream;
    this.#set({ status: 'on' });
    this.#looking = setInterval(() => void this.#look(), LOOK_EVERY);
    this.#follow();
  }

  /** Turns the sound of one person off or on, on this device only. */
  silence(name: string, isSilent: boolean): void {
    const silenced = new Set(this.#state.silenced);
    if (isSilent) silenced.add(name);
    else silenced.delete(name);
    this.#set({ silenced });
    this.#follow();
  }

  setMuted(isMuted: boolean): void {
    if (!this.#stream) return;
    for (const track of this.#stream.getTracks()) track.enabled = !isMuted;
    this.#set({ isMuted });
    this.#table.talk(isMuted);
  }

  leave(): void {
    if (this.#stream) this.#table.stopTalking();
    this.#end(null);
  }

  #end(problem: VoiceProblem | null): void {
    this.#turn++;
    if (this.#stream) release(this.#stream);
    this.#stream = null;
    clearInterval(this.#looking);
    this.#ownLoudAt = 0;
    this.#hasAsked = false;
    this.#closeAll();
    this.#set({ ...OFF, problem });
  }

  /** Brings the connections in line with who is talking now. */
  #follow = () => {
    if (!this.#stream) return;
    const { connection, room } = this.#table.getState();
    if (connection === 'over') {
      this.#end(null);
      return;
    }
    if (connection !== 'open' || !room) {
      // The others are still heard until the server notices, and then we join again.
      this.#hasAsked = false;
      return;
    }
    // Spectators talk too (WATCH-4).
    const isSpectator = room.you === null && room.watching?.status === 'watching';
    if ((room.you === null && !isSpectator) || !room.talkers) {
      this.#end(room.talkers ? null : 'switched-off');
      return;
    }
    const own = room.talkers.find(({ seat, name }) =>
      room.you === null ? seat === null && name === room.watching?.name : seat === room.you,
    );
    if (!own) {
      this.#closeAll();
      if (this.#hasAsked) return;
      this.#hasAsked = true;
      this.#table.talk(this.#state.isMuted);
      return;
    }
    this.#hasAsked = false;
    // After joining again, the others know us by another ID.
    if (own.id !== this.#ownId) this.#closeAll();
    this.#ownId = own.id;
    const others = room.talkers.filter(({ id }) => id !== own.id);
    for (const link of [...this.#links.values()]) {
      if (!others.some(({ id }) => id === link.id)) this.#close(link);
    }
    for (const other of others) {
      if (!this.#links.has(other.id)) this.#open(other, own);
      const link = this.#links.get(other.id);
      if (link) link.audio.muted = this.#state.silenced.has(nameOf(other, room));
    }
    this.#show();
  };

  #open({ id }: Talker, own: Talker): void {
    const audio = new Audio();
    audio.autoplay = true;
    audio.hidden = true;
    document.body.append(audio);
    const link: Link = {
      id,
      isCaller: own.id > id,
      audio,
      status: 'connecting',
      connection: null,
      attempts: 0,
      timer: undefined,
      loudAt: 0,
    };
    this.#links.set(id, link);
    if (link.isCaller) this.#call(link);
    else this.#waitForCall(link);
  }

  #call(link: Link): void {
    clearTimeout(link.timer);
    if (link.attempts >= ATTEMPTS) {
      this.#fail(link);
      return;
    }
    link.attempts++;
    link.timer = setTimeout(() => {
      this.#call(link);
    }, CONNECT_WITHIN);
    const connection = this.#connect(link);
    if (connection) void this.#describe(link, connection, 'offer');
  }

  /** The other one makes all the attempts. */
  #waitForCall(link: Link): void {
    clearTimeout(link.timer);
    link.timer = setTimeout(() => {
      this.#fail(link);
    }, CONNECT_WITHIN * (ATTEMPTS + 1));
  }

  #fail(link: Link): void {
    clearTimeout(link.timer);
    link.connection?.close();
    link.connection = null;
    link.status = 'failed';
    this.#show();
  }

  /** Starts a new connection in place of an earlier one, or returns null if the browser cannot. */
  #connect(link: Link): RTCPeerConnection | null {
    link.connection?.close();
    link.connection = null;
    let connection: RTCPeerConnection;
    try {
      connection = new RTCPeerConnection({ iceServers: [{ urls: FINDER }] });
    } catch {
      return null;
    }
    link.connection = connection;
    link.status = 'connecting';
    const stream = this.#stream;
    if (stream) for (const track of stream.getTracks()) connection.addTrack(track, stream);
    connection.ontrack = ({ track }) => {
      link.audio.srcObject = new MediaStream([track]);
      link.audio.play().catch((error: unknown) => {
        // Anything else means that another sound has taken its place.
        if (error instanceof DOMException && error.name === 'NotAllowedError') {
          this.#set({ problem: 'silent' });
        }
      });
    };
    connection.onconnectionstatechange = () => {
      if (link.connection !== connection) return;
      switch (connection.connectionState) {
        case 'connected':
          clearTimeout(link.timer);
          link.attempts = 0;
          link.status = 'connected';
          break;
        case 'disconnected':
          // It often comes back by itself, and fails otherwise.
          link.status = 'connecting';
          break;
        case 'failed':
          link.status = 'connecting';
          if (link.isCaller) this.#call(link);
          else this.#waitForCall(link);
      }
      this.#show();
    };
    return connection;
  }

  #hear = (from: string, signal: Signal) => {
    const link = this.#links.get(from);
    if (!link || link.isCaller !== (signal.kind === 'answer')) return;
    if (link.isCaller) {
      link.connection?.setRemoteDescription({ type: 'answer', sdp: signal.sdp }).catch(ignore);
      return;
    }
    this.#waitForCall(link);
    const connection = this.#connect(link);
    this.#show();
    connection
      ?.setRemoteDescription({ type: 'offer', sdp: signal.sdp })
      .then(() => this.#describe(link, connection, 'answer'))
      .catch(ignore);
  };

  /** Sends the other browser everything it needs to connect, in one message. */
  async #describe(link: Link, connection: RTCPeerConnection, kind: Signal['kind']): Promise<void> {
    try {
      await connection.setLocalDescription();
      await allWaysFound(connection);
      const sdp = connection.localDescription?.sdp;
      if (sdp && link.connection === connection) this.#table.signal(link.id, { kind, sdp });
    } catch {
      // The connection was closed meanwhile, or cannot be made. Then the time for it runs out.
    }
  }

  /** Notices who is speaking from the sound itself, so that nobody has to be told. */
  async #look(): Promise<void> {
    const { room } = this.#table.getState();
    const links = [...this.#links.values()].filter(({ status }) => status === 'connected');
    const levels = await Promise.all(links.map(({ connection }) => loudnessOf(connection)));
    if (!this.#stream || !room?.talkers) return;
    for (const [index, { own, other }] of levels.entries()) {
      const link = links[index];
      if (link && other > LOUD) link.loudAt = Date.now();
      // The own microphone can be measured once its sound goes to someone.
      if (own > LOUD && !this.#state.isMuted) this.#ownLoudAt = Date.now();
    }
    const isRecent = (at: number) => Date.now() - at < SIGN_STAYS;
    const speaking = room.talkers
      .filter(({ id }) => isRecent(id === this.#ownId ? this.#ownLoudAt : (this.#links.get(id)?.loudAt ?? 0)))
      .flatMap(({ seat }) => (seat ? [seat] : []));
    const before = this.#state.speaking;
    if (speaking.length === before.size && speaking.every((seat) => before.has(seat))) return;
    this.#set({ speaking: new Set(speaking) });
  }

  #closeAll(): void {
    for (const link of [...this.#links.values()]) this.#close(link);
    this.#ownId = null;
  }

  #close(link: Link): void {
    clearTimeout(link.timer);
    link.connection?.close();
    link.connection = null;
    link.audio.srcObject = null;
    link.audio.remove();
    this.#links.delete(link.id);
  }

  #show(): void {
    this.#set({ links: new Map([...this.#links].map(([id, { status }]) => [id, status])) });
  }

  #set(changes: Partial<VoiceState>): void {
    this.#state = { ...this.#state, ...changes };
    for (const listener of this.#listeners) listener();
  }
}

const nameOf = ({ seat, name }: Talker, { members }: RoomView) =>
  name ?? members.find((member) => member.seat === seat)?.name ?? '';

/** How loud it is now on both ends of a connection, from 0 to 1. */
async function loudnessOf(connection: RTCPeerConnection | null): Promise<{ own: number; other: number }> {
  const levels = { own: 0, other: 0 };
  try {
    const report = await connection?.getStats();
    report?.forEach(({ type, audioLevel = 0 }: { type: string; audioLevel?: number }) => {
      if (type === 'media-source') levels.own = Math.max(levels.own, audioLevel);
      if (type === 'inbound-rtp') levels.other = Math.max(levels.other, audioLevel);
    });
  } catch {
    // It was closed meanwhile.
  }
  return levels;
}

/** A lost or odd message is made up for by the next attempt. */
const ignore = () => undefined;

const release = (stream: MediaStream) => {
  for (const track of stream.getTracks()) {
    track.onended = track.onmute = track.onunmute = null;
    track.stop();
  }
};

function problemFrom(error: unknown): VoiceProblem {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  return name === 'NotFoundError' ? 'no-microphone' : 'failed';
}

/** Resolves once the browser knows how it can be reached, or has looked for long enough. */
const allWaysFound = (connection: RTCPeerConnection) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, GATHER_WITHIN);
    const check = () => {
      if (connection.iceGatheringState !== 'complete') return;
      clearTimeout(timer);
      resolve();
    };
    connection.addEventListener('icegatheringstatechange', check);
    check();
  });
