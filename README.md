# 29

The Indian partnership trick-taking card game, to play with friends online or with three computer players. It runs in the browser, on phones and computers.

**Play it: https://dpksharma307.github.io/game-29/**

- Play with friends by sharing a link. Bots fill the empty seats, and take over from whoever loses the connection.
- Hidden trump, Joker, the K and Q pair, and the score shown with red and black sixes.
- House rules for the minimum bid, the direction of play, the last-trick point and doubling.
- Fair shuffles. The computer players see only their own cards.
- No ads, accounts or tracking. A match against the computer is saved on your own device. An online table is kept on a server and deleted 24 hours after its last move.

The exact rules are in [specs/rules.md](specs/rules.md).

## Working on it

You need Node 24.

```sh
npm ci
npx playwright install chromium webkit
npm run dev
```

`npm run check` runs every check. The project is built from written specs: start with [AGENTS.md](AGENTS.md) and [specs/](specs/).
