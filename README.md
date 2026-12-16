# 29

The Indian partnership trick-taking card game, for one player and three computer players. It runs in the browser, on phones and computers.

**Play it: https://dpksharma307.github.io/game-29/**

- Hidden trump, Joker, the K and Q pair, and the score shown with red and black sixes.
- House rules for the minimum bid, the direction of play and the last-trick point.
- Fair shuffles. The computer players see only their own cards.
- No ads, accounts or tracking. Your match is saved on your own device.

The exact rules are in [specs/rules.md](specs/rules.md).

## Working on it

You need Node 24.

```sh
npm ci
npx playwright install chromium webkit
npm run dev
```

`npm run check` runs every check. The project is built from written specs: start with [AGENTS.md](AGENTS.md) and [specs/](specs/).
