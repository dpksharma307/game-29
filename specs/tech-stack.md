# Tech stack: 29

Status: draft, 2026-12-16. Follows [mission.md](mission.md) and [rules.md](rules.md).

**Decided:** the first release is a web app for one human and three bots. Everything else here is proposed.

## Summary

The published game is a static website without accounts. Against the computer it runs entirely in the browser. Only tables for friends use a server (see "Online tables"). A rules engine with no knowledge of the screen decides everything, and the interface and the bots are both clients of it.

| Part | Choice | Why |
|---|---|---|
| Language | TypeScript, strict mode | Cards, bids and game phases can be typed so that many mistakes fail at build time |
| Interface | React | Well suited to a screen redrawn from game state |
| Build and dev server | Vite | Little setup, and it outputs plain static files |
| Styling | Plain CSS, with CSS Modules | Enough for one table screen and a few dialogs |
| Cards | Drawn with HTML, CSS and SVG | Sharp at any size, with no card artwork to license |
| Engine, bot and simulation tests | Vitest | Shares Vite's setup |
| Browser tests | Playwright | Plays the real game at phone and desktop sizes, and a deal in WebKit and Firefox |
| Accessibility checks | axe | Finds missing names and weak contrast. A development tool, not shipped |
| Code checks | ESLint with typescript-eslint | Also enforces the layer boundaries below |
| Storage | `localStorage` | Holds one saved match and the settings |
| Hosting | GitHub Pages | Free, and serves static files. `npm run release` publishes to the `gh-pages` branch |

React and React DOM are the only libraries shipped to players. Adding another needs a reason written here.

## Versions

Current on 2026-12-16. The skeleton (phase 1) builds and passes its checks with this set. The lockfile holds the exact versions. Type packages and ESLint helpers are listed only in `package.json`.

| Tool | Version |
|---|---|
| Node.js | 24 |
| TypeScript | 6.0.3 |
| React, React DOM | 19.3.1 |
| Vite | 8.4.4 |
| @vitejs/plugin-react | 6.3.1 |
| Vitest | 5.1.2 |
| Playwright | 1.66.0 |
| @axe-core/playwright | 4.14.1 |
| ESLint | 10.17.0 |
| typescript-eslint | 8.76.0 |
| eslint-plugin-react-hooks | 7.1.1 |

Two versions are held back on purpose:

- **Node.js 24, not 25.** Vitest 5 supports Node 22, 24 and 26 or later. `.nvmrc` pins the project to 24.
- **TypeScript 6.0, not 7.0.** typescript-eslint supports only versions below 6.1. Move to 7 when it does.

## Architecture

```text
            actions                     actions
  UI  ------------------>  Match  <------------------  Bots
  ^                       runner                        ^
  |                         |                           |
  |   the person's view     |        one seat's view    |
  +-------------------------+---------------------------+
                            |
                            v
                      Rules engine
                (full state, never shared)
```

### Rules engine

The engine is plain functions over plain data. It does not use the browser, the clock, storage or random numbers.

| Function | Purpose |
|---|---|
| `newMatch(settings, firstDealer)` | Creates the starting state |
| `startDeal(state, deck)` | Starts a deal from an already shuffled deck |
| `legalActions(state, seat)` | Lists everything that seat may do now |
| `applyAction(state, seat, action)` | Returns the new state and events, or a message ID from rules.md |
| `viewFor(state, seat)` | Returns only what that seat may know |

- **Actions:** bid, pass, choose trump, ask for trump, play a card, declare a pair, and decline a pair.
- **Events:** facts such as "trump revealed" or "trick won". The interface uses them for animation and explanations.
- State is never changed in place. Each action produces a new state, which makes saving, replaying and testing simple.

Asking for trump and playing the card are separate actions, because the player sees the suit before choosing a card (`REVEAL-2`, `REVEAL-3`).

### Match runner

The runner holds the full state, shuffles, asks each bot for its action, waits for the human, and saves. It also sets the pace, so bot moves can be followed. It contains no rules.

### Bots

A bot is a function that takes one seat's view and its legal actions, and returns one of those actions. It never receives the full state, so it cannot cheat by accident (`INV-5`).

The first bots use hand-written strategy. They do not use an AI service, which would need a server, a network connection and a cost per game. If they prove too weak, the next step is to simulate possible hidden hands in a Web Worker, so the screen stays responsive.

### Interface

The interface draws the view of one seat, turned so that this seat is at the bottom (`TABLE-3`), and sends actions. Against the computer, the person sits South. For development, an address such as `?seat=west` shows the table from another seat, only in `npm run dev`. It asks the engine what is legal and never works it out itself. Illegal moves show the matching message from rules.md.

## Shuffling

- Shuffles use Fisher-Yates with `crypto.getRandomValues`, and discard out-of-range values so that every position is equally likely (`DEAL-3`).
- The first dealer is chosen with the same random source (`DEAL-1`).
- Tests and simulations use a seeded generator, so a failure can be repeated.
- A saved match is its settings, first dealer, decks and actions. Resuming plays them again, so a bug can be replayed exactly.

## Hidden information

Views keep hidden cards away from the interface and bots. Because the whole game runs on the player's device, someone using browser developer tools could still find them in memory or in the saved match. That is acceptable for solo play, where they would only spoil their own game.

It is not acceptable online. When online tables are built, the engine and full state must move to a server that sends each player only their own view.

## Saving

- The match is saved after every action, and reloading the page resumes it.
- Saved data has a version number. If a saved match cannot be read or played again, the game says so and offers a new one. Raise the number in `src/match/record.ts` when a rule change makes older saves wrong.
- If the browser refuses to store anything, the game still works and says that the match is not saved.
- In a match against the computer, nothing leaves the device. There is no tracking and there are no ads.

## Folder layout

```text
game-29/
  specs/          mission, rules, tech stack, roadmap
  src/
    engine/       rules, state, views
    bots/         strategy
    match/        runner, shuffling, saving
    ui/           React components and styles
    server/       online tables, which run on Cloudflare
    voice/        talking at an online table
  tests/
    engine/       one test or more per rule ID
    bots/         what the bots do in written situations
    match/        shuffling, runner, saving
    server/       online tables, also over real connections
    cloudflare/   the same inside Cloudflare's runtime
    simulation/   random auctions, later full bot matches
    ui/           wording, and the score shown with sixes
    browser/      Playwright
    support/      seeded shuffles, invariant checks and other test helpers
    tools/        tests of the scripts below
  scripts/        folder limits rule, rule coverage report
```

| Folder | May import from |
|---|---|
| `engine` | nothing else |
| `bots` | `engine` types, and card helpers in `engine/cards` |
| `match` | `engine`, `bots` |
| `voice` | `match`, `engine` types |
| `ui` | `match`, `voice`, `engine` types, React and React DOM |
| `server` | `match`, `bots`, `engine`, and Cloudflare's own module |

ESLint fails the build if a folder breaks these limits. The engine is also compiled without browser types, so using the browser there is a type error.

## Testing

| Check | How |
|---|---|
| Every rule is tested | Test names include the rule ID. A script fails if any ID in rules.md has no test |
| Worked examples | Every `EX` in rules.md runs as a test |
| Invariants | `INV-1` to `INV-5` are checked after every action in simulations |
| No stuck games | 10,000 full bot matches, plus matches with random legal moves to reach unusual states |
| Views leak nothing | Changing cards a seat cannot see must not change that seat's view |
| Real play | Playwright finishes a match at phone and desktop sizes, and resumes one after a reload |

Type checks, lint, engine tests and a short simulation run on every change. The 10,000-match run happens before a release.

## Browsers and accessibility

- Current versions of Chrome, Edge, Safari and Firefox, on phones and computers.
- Playable from 360 px wide, by touch, mouse or keyboard.
- Suits are always shown by symbol as well as color.
- Turns, trump and trick results are announced to screen readers.
- Animation respects the system's reduced-motion setting.

## Considered and not chosen

| Option | Reason |
|---|---|
| Game engine such as Phaser | Built for moving graphics. A card table is mostly layout and text, and HTML is easier to make accessible |
| Next.js or another server framework | There is no server work to do |
| Redux or a similar state library | The engine already manages state |
| React Native or Flutter | Useful for app stores, which are not a first-release goal |
| Plain JavaScript | Loses type checks on the rules, where mistakes matter most |

## Later

- Installing the game to a home screen and playing offline.
- Packaging the web app for app stores.

## Online tables

The server runs on Cloudflare Durable Objects (**decided 2026-12-16**), in a free account that the user creates. The website stays on GitHub Pages. The published game uses it from phase 17 on, and only when someone creates or opens a table. Matches against the computer keep running on the device.

| Part | What it does |
|---|---|
| `src/match/live.ts` | Runs a match at a pace that can be followed, for one to four people. The solo game uses it too |
| `src/match/protocol.ts` | The messages between players and server, and the checks on what arrives |
| `src/match/online.ts` | The browser's side of a table: connecting, connecting again, and what it was told last |
| `src/match/names.ts` | Which names can be used. The browser and the server both check them |
| `src/server/room.ts` | A table that friends share: names, seats, the host and ready-made messages. It knows nothing about Cloudflare |
| `src/server/table.ts` | One match in a room: what each player is sent, and when the next deal starts |
| `src/server/worker.ts` | The part for Cloudflare: addresses, limits, keys, storage, sleeping and deleting. One Durable Object per table |
| `src/ui/friends/` | The screens around the table. Left out of a build that names no server |

- **Creating:** `POST /tables` with the house rules, a name and the creator's key returns a table ID.
- **The link** is the game's address with `#table=<id>`. The ID is 256 bits long and is the only invitation. Browsers do not send the part after `#` to the website.
- **Keys:** each browser makes a secret key of 256 bits for each table and keeps it in `localStorage`. The key alone decides whose seat a connection gets. The server stores only its hash and never sends it.
- **Joining:** a WebSocket to `/tables/<id>` with the protocols `game-29` and the key. The key is not part of the address, because addresses end up in logs. An unknown key sees the waiting room and can take a seat. After the start it is turned away.
- **Reasons:** a browser does not tell a page why a connection was refused. So the server accepts it and closes it with a code of its own (`CLOSE` in `protocol.ts`).
- **Sending:** after each change, every player gets their own snapshot, but only if something changed for them. So a declined pair is invisible to the others (PAIR-7, PAIR-9).
- **Storing:** each step is one row, written before anyone is told. A table that was stopped or asleep plays its steps again. Another match on the same table adds its steps after the old ones, because deleting rows counts as writing them.
- **Time limits:** `table.ts` keeps one clock for the current turn, and one for the next player who has been gone for too long. They are ordinary timers in memory. After a stop they start anew, so nobody loses a turn because of the server (TIME-1 to TIME-5). Each player is told only when a clock starts or stops, and their screen counts down by itself.
- **Bots that take over:** the running match can change who plays a seat at any moment. Their moves are stored like any others. That a connected player only watches is kept with their connection.
- **Silent players:** the browser tests its connection every 15 seconds, which Cloudflare answers without waking the table. While a clock is running, the server closes connections that it has not heard from for 35 seconds. A page that nobody sees does not connect again until it is looked at.
- **Joining and watching:** a page that can take a seat or watch during a match adds `late` to its WebSocket protocols. Older pages are told that the match has started, as before. A newcomer's deal number is stored with the member, so that a stop of the server does not show them the bot's hand. Spectators are kept only in their connection's attachment, which outlasts a sleeping table, and get the watched seat's state without actions.
- **Host controls:** ending a match keeps its steps in the database, but the table no longer refers to them, because deleting rows counts as writing them. The table then gets a new hour in the waiting room. For a removed player the hash of the key is kept, and that key is turned away.
- **Sleeping:** a table without a running pause or clock leaves memory and costs nothing. Its connections stay open. So a table sleeps while only one person is playing, or nobody, but not while several are.
- **Protection:** only pages from `ORIGINS` may use the server. One address can create about 5 tables and connect about 60 times a minute, which Cloudflare counts. A table that is not started is deleted after an hour.
- **Voice:** browsers connect directly with each other by WebRTC, which needs no library. The server passes on one offer and one answer for each pair of talkers, and Cloudflare's free STUN service tells a browser how it can be reached. Who is talking is kept with the open connection, so it outlasts a sleeping table and is never stored. `VOICE` in `wrangler.jsonc` switches it off. Who is speaking is noticed on each device, and silencing stays on it.
- **Trying it:** run `npm run server` and `npm run dev`. A build uses the server named in `VITE_TABLE_SERVER`, and without one offers only the computer.
- **Publishing:** the server first (`npx wrangler deploy`), then the game (`npm run release`). An older game works with a newer server, but not always the other way round. The address stands in `.env.release`, and both release commands stop if the server does not answer. Without the address, a release offers only the computer, which switches online play off. `npm run release:preview` publishes a build below `/preview/`, and the next release replaces it with a page that leads to the game and keeps the table in the link (`public/preview/`).
- **What is stored** is explained to players in `src/ui/friends/Stored.tsx`. Whoever changes what the server stores changes that text too. Logging is off, because requests carry addresses. Cloudflare can restore these databases to any moment of the past 30 days, and does not say whether that includes deleted ones.

| Not chosen | Reason |
|---|---|
| Colyseus | Needs a server that we run ourselves |
| Supabase | Suited to accounts and data. Free projects pause after a quiet week |
| boardgame.io | No longer actively developed, and we have an engine |
| Phone to phone | One player's device would hold everyone's cards |

### What a match uses

Measured on Cloudflare on 2026-12-17: three matches at normal speed and 14 at 100 times the speed, all between test players who answer at once.

| | Measured | Free plan, per day | Room for |
|---|---|---|---|
| Rows written | 2,056 in 51 deals, so about 40 per deal | 100,000 | About 85 matches of 28 deals |
| Time awake | 0.128 GB-seconds for each second, as documented | 13,000 GB-seconds | About 28 hours of play in total |
| Messages to the server | About 45 per deal. 20 count as one request | 100,000 requests | Far more than that |
| Computing for a move | 0.2 ms on average, 6 ms at most, in the third of the moves that was recorded | No limit was hit | |
| Computing to wake a table | 7 to 32 ms after matches of 9 to 50 deals | No limit was hit | |

- **Time awake decides how much can be played.** With 90 minutes for a match between people, which is a guess until phase 17, the free plan has room for about 18 matches a day.
- **Since phase 16** a table with several players no longer sleeps between moves, because a clock is running. The estimate above already counts every minute of a match as awake, so it still holds. Nobody can keep a table awake by leaving the game open: after two missed turns a bot takes over, and a match where nobody is playing stands still and sleeps. To be measured again on Cloudflare.
- A sleeping table answered within 0.3 seconds, also after 50 deals.
- The limit of 10 ms for the free plan did not apply to tables. Waking took longer and was never refused. This fits the documentation of Durable Objects, which gives them 30 seconds.
- Each player receives about 5 MB in a match of 28 deals.

The server is at https://game-29-tables.game-29.workers.dev. `npx wrangler deploy` updates it.

## Open questions

None.
