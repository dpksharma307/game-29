import type { Action } from '../../src/engine/actions';
import type { Seat, Team } from '../../src/engine/seats';
import type { Settings } from '../../src/engine/settings';
import type { SeatView } from '../../src/engine/view';
import type { ClientMessage, ServerMessage } from '../../src/match/protocol';

interface OnlineGame {
  /** Where the server is, such as `http://127.0.0.1:8787/`. */
  address: string;
  /** The website that the players pretend to use. */
  origin: string;
  settings: Settings;
  people: readonly Seat[];
  choose: (actions: readonly Action[], view: SeatView) => Action;
  onMessage?: (message: ServerMessage, seat: Seat) => void;
}

export interface OnlineResult {
  table: string;
  winner: Team;
  deals: number;
  messagesSent: number;
  seconds: number;
  /** How often a connection was lost and opened again. */
  reconnections: number;
  /** Connects once more as the first person, and tells how many milliseconds the state took. */
  rejoin: () => Promise<number>;
}

/** 64 characters, like the keys of real players. */
const keyOf = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('hex');

/** Creates a table, seats everyone and plays one whole match, with one connection for each person. */
export async function playOnline(game: OnlineGame): Promise<OnlineResult> {
  const { address, origin, settings, people, choose, onMessage } = game;
  const [host = 'south'] = people;
  const keys = new Map(people.map((seat) => [seat, keyOf()]));
  const start = Date.now();
  const response = await fetch(new URL('/tables', address), {
    method: 'POST',
    headers: { Origin: origin },
    body: JSON.stringify({ settings, name: `Player ${host[0] ?? ''}`, key: keys.get(host) }),
  });
  if (response.status !== 201) throw new Error(`No table: ${String(response.status)}`);
  const { table } = (await response.json()) as { table: string };
  const url = new URL(`/tables/${table}`, address);
  url.protocol = url.protocol.replace('http', 'ws');
  const open = (seat: Seat) =>
    new WebSocket(url, { protocols: ['game-29', keys.get(seat) ?? ''], headers: { Origin: origin } });

  const sockets = new Set<WebSocket>();
  let isOver = false;
  let hasStarted = false;
  let reconnections = 0;
  let messagesSent = 0;
  let deals = 0;
  let wasAuction = false;
  try {
    const winner = await new Promise<Team>((resolve, reject) => {
      const play = (seat: Seat) => {
        const socket = open(seat);
        sockets.add(socket);
        const send = (message: ClientMessage) => {
          messagesSent++;
          socket.send(JSON.stringify(message));
        };
        let isReady = false;
        let hasAsked = false;
        socket.addEventListener('close', ({ code }) => {
          sockets.delete(socket);
          if (isOver) return;
          // Our own codes mean that the server did not want to go on.
          if (code >= 4000 || ++reconnections > 100) {
            reject(new Error(`${seat} was disconnected with ${String(code)}`));
          } else {
            setTimeout(play, 1000, seat);
          }
        });
        socket.addEventListener('message', ({ data }) => {
          const message = JSON.parse(data as string) as ServerMessage;
          onMessage?.(message, seat);
          if (message.type === 'room') {
            const { you, host: current, members, started } = message.room;
            if (!started && you !== seat && !hasAsked) {
              hasAsked = true;
              send({ type: 'sit', name: `Player ${seat[0] ?? ''}`, seat });
            }
            const isFull = people.every((person) =>
              members.some((member) => member.seat === person && !member.away),
            );
            if (!started && !hasStarted && isFull && you === seat && current === seat) {
              hasStarted = true;
              send({ type: 'start' });
            }
          }
          if (message.type !== 'state') return;
          const { view, actions, trickWinner } = message.snapshot;
          const stage = view.deal?.stage.name;
          if (seat === host) {
            if (stage === 'auction' && !wasAuction) deals++;
            wasAuction = stage === 'auction';
          }
          if (actions.length > 0) send({ type: 'act', action: choose(actions, view) });
          if (stage !== 'finished' || trickWinner) isReady = false;
          else if (view.matchWinner) resolve(view.matchWinner);
          else if (!isReady) {
            isReady = true;
            send({ type: 'ready' });
          }
        });
      };
      for (const seat of people) play(seat);
    });
    const seconds = (Date.now() - start) / 1000;
    const rejoin = () =>
      new Promise<number>((resolve, reject) => {
        const begin = Date.now();
        const socket = open(host);
        socket.addEventListener('message', ({ data }) => {
          if ((JSON.parse(data as string) as ServerMessage).type !== 'state') return;
          resolve(Date.now() - begin);
          socket.close();
        });
        socket.addEventListener('error', () => {
          reject(new Error('The table does not answer'));
        });
      });
    return { table, winner, deals, messagesSent, seconds, reconnections, rejoin };
  } finally {
    isOver = true;
    for (const socket of sockets) socket.close();
  }
}
