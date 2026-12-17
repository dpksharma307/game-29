/**
 * Plays whole matches on a table server and reports what they used, for the
 * comparison with Cloudflare's free plan in specs/tech-stack.md.
 *
 * ADDRESS=http://localhost:8787 ORIGIN=http://localhost:5173 MATCHES=3 npm run server:measure
 */
import { runnerImport } from 'vite';
import { playOnline } from '../tests/support/online-players.ts';

// The players play like our bots, so that a match has an ordinary length. Vite loads
// the bot, because Node cannot follow imports without file extensions.
const { module } = await runnerImport<typeof import('../src/bots/strategic')>(
  './src/bots/strategic.ts',
  { configFile: false, logLevel: 'error' },
);

const {
  ADDRESS = 'http://localhost:8787',
  ORIGIN = 'http://localhost:5173',
  MATCHES = '1',
} = process.env;

/** Long enough for Cloudflare to take a quiet table out of memory. */
const SLEEP = 180_000;

/** Plays one match. The matches run side by side, each on a table of its own. */
async function measure(match: number) {
  let moves = 0;
  let received = 0;
  let characters = 0;
  const { table, winner, deals, messagesSent, seconds, reconnections, rejoin } = await playOnline({
    address: ADDRESS,
    origin: ORIGIN,
    settings: { minimumBid: 16, direction: 'counter-clockwise', lastTrickPoint: false, matchLength: 6, doubling: false, turnTime: 30 },
    people: ['south', 'east', 'north', 'west'],
    choose: (actions, view) => {
      moves++;
      return module.strategicBot(view, actions);
    },
    onMessage: (message) => {
      received++;
      characters += JSON.stringify(message).length;
    },
  });
  console.log({
    match,
    table,
    winner,
    deals,
    seconds: Math.round(seconds),
    // Every move and every deck is stored as one row.
    rows: moves + deals,
    messagesToServer: messagesSent,
    messagesToPlayers: received,
    kilobytesToPlayers: Math.round(characters / 1000),
    reconnections,
  });
  const awake = await rejoin();
  await new Promise((resolve) => setTimeout(resolve, SLEEP));
  // The table has to play all its steps again to answer.
  console.log({ match, table, rejoinAwake: awake, rejoinAsleep: await rejoin() });
}

await Promise.all(Array.from({ length: Number(MATCHES) }, (_, index) => measure(index + 1)));
