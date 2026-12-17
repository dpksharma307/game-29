import type { OnlineSession } from '../match/online';
import type { Signal, Talker } from '../match/protocol';

/** Tells a browser how others can reach it. The sound itself does not pass through it. */
const FINDER = 'stun:stun.cloudflare.com:3478';
/** How long a browser may look for ways in which it can be reached, in milliseconds. */
export const GATHER_WITHIN = 2000;
/** How long one attempt to connect two browsers may take, and how many there are. */
export const CONNECT_WITHIN = 15_000;
export const ATTEMPTS = 3;

/** Why someone cannot talk, or cannot hear. */
export type VoiceProblem =
  | 'denied'
  | 'no-microphone'
  | 'unsupported'
  /** It exists, but does not start. */
  | 'failed'
  /** The device has taken the microphone away, for example for a call or when it was locked. */
  | 'stopped'
  /** The browser refuses to play the others' sound. */
  | 'silent';

export type LinkStatus = 'connecting' | 'connected' | 'failed';

export interface VoiceState {
  readonly status: 'off' | 'starting' | 'on';
  readonly isMuted: boolean;
  readonly problem: VoiceProblem | null;
  /** How the connection to each other talker is, by their ID. */
  readonly links: ReadonlyMap<string, LinkStatus>;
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
}

const OFF: VoiceState = { status: 'off', isMuted: false, problem: null, links: new Map() };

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
  #state = OFF;
  #stream: MediaStream | null = null;
  /** Counts the times someone joined or left, to notice a microphone that comes too late. */
  #turn = 0;
  #hasAsked = false;
  #ownId: string | null = null;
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
    if (room.you === null || !room.talkers) {
      this.#end(null);
      return;
    }
    const own = room.talkers.find(({ seat }) => seat === room.you);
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
