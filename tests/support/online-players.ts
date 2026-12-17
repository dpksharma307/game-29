import type { Action } from '../../src/engine/actions';
import type { Seat, Team } from '../../src/engine/seats';
import type { Settings } from '../../src/engine/settings';
import type { ServerMessage } from '../../src/match/protocol';
import type { SeatView } from '../../src/engine/view';

interface OnlineGame {
  /** Where the server is, such as `http://127.0.0.1:8787/`. */
  address: string;
  password: string;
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

/** Creates a table and plays one whole match on it, with one connection for each person. */
export async function playOnline(game: OnlineGame): Promise<OnlineResult> {
  const { address, password, settings, people, choose, onMessage } = game;
  const start = Date.now();
  const response = await fetch(new URL('/tables', address), {
    method: 'POST',
    headers: { Authorization: `Bearer ${password}` },
    body: JSON.stringify({ settings, people }),
  });
  if (response.status !== 201) throw new Error(`No table: ${String(response.status)}`);
  const { table, keys } = (await response.json()) as { table: string; keys: Record<Seat, string> };
  const url = new URL(`/tables/${table}`, address);
  url.protocol = url.protocol.replace('http', 'ws');

  const sockets = new Set<WebSocket>();
  let isOver = false;
  let reconnections = 0;
  let messagesSent = 0;
  let deals = 0;
  let wasAuction = false;
  try {
    const winner = await new Promise<Team>((resolve, reject) => {
      const play = (seat: Seat) => {
        const socket = new WebSocket(url, ['game-29', keys[seat]]);
        sockets.add(socket);
        const send = (message: object) => {
          messagesSent++;
          socket.send(JSON.stringify(message));
        };
        let isReady = false;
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
          if (message.type !== 'state') return;
          const { view, actions, trickWinner } = message.snapshot;
          const stage = view.deal?.stage.name;
          if (seat === people[0]) {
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
        const [first = 'south'] = people;
        const socket = new WebSocket(url, ['game-29', keys[first]]);
        socket.addEventListener('message', () => {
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
