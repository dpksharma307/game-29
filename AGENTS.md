# Working on 29

29 is a digital version of the Indian partnership trick-taking card game. It is a web app. Against three bots it runs without a server. Friends play together at online tables, which a server on Cloudflare runs.

## Read first

| File | Use it for |
|---|---|
| [specs/mission.md](specs/mission.md) | What we are building, for whom, and what is out of scope |
| [specs/rules.md](specs/rules.md) | Exactly how the game plays. This is the authority on rules |
| [specs/tech-stack.md](specs/tech-stack.md) | Tools, versions, architecture and folder limits |
| [specs/roadmap.md](specs/roadmap.md) | Phases in order. The next phase is the first one not ticked |
| [specs/development-plan.md](specs/development-plan.md) | The workflow for each phase |

Each phase has its own spec in `specs/features/NN-name/`.

## How to work

1. Do one roadmap phase at a time, on its own branch.
2. Write `requirements.md`, `plan.md` and `validation.md` before any code. Ask the user about decisions the specs leave open.
3. Some phases have a "Confirm first" or "Decide first" line. Settle it before starting.
4. If a spec is wrong or unclear, stop and ask. Do not guess.
5. When behavior changes, change the spec and the code together.
6. Run every check before saying a phase is done, and report failures as they are.
7. Add the phase to `CHANGELOG.md`. Tick it in the roadmap when the user accepts it. Never merge to `main` without the user's approval.
8. Put new ideas in `specs/backlog/` as short notes. Do not add them to the current phase.

## Rules that always apply

- **The rules spec wins.** If code and `rules.md` disagree, one of them is a bug. Do not settle it silently in code.
- **Name the rule.** Every rule test has the rule ID in its name, such as `PLAY-3`. IDs are permanent and never reused.
- **Hidden means hidden.** Bots, the interface and online players get one seat's view, never the full state. Online, timing must not give anything away either.
- **The engine is pure.** No browser, clock, storage or random numbers in `src/engine`, and state is never changed in place.
- **The interface contains no rules.** It asks the engine what is legal.
- **Shuffles are fair.** Nothing about the score, settings or players may affect them.
- **React and React DOM are the only libraries shipped to players.** Another one needs a reason in `tech-stack.md`.

## Setup

Use Node 24 (see `.nvmrc`). Check with `node -v`. Then:

```sh
npm ci
npx playwright install chromium webkit
```

## Commands

| Command | Does |
|---|---|
| `npm run dev` | Serves the app while you work |
| `npm run check` | Runs every check below. It must pass before a phase is done |
| `npm run typecheck` | Types |
| `npm run lint` | Lint, including the folder limits |
| `npm test` | Engine, bot, simulation and tool tests |
| `npm run rules` | Lists rules with no passing test. Run `npm test` first. In `npm run check`, a gap is a failure |
| `npm run simulate` | Plays 10,000 full matches, in about 20 minutes. Not part of `check` |
| `npm run server` | Runs the table server on this computer, for `npm run dev`. See "Online tables" in tech-stack.md |
| `npm run server:measure` | Plays whole matches on a table server, to measure what they use |
| `npm run release` | Checks, builds and publishes the game to GitHub Pages. Only when the user asks |
| `npm run release:preview` | Checks, builds and publishes the preview with online tables, below `/preview/`. Only when the user asks. `npm run release` replaces it with a page that leads to the game |
| `npm run test:browser` | Builds the app and tests it in Chromium and WebKit |
| `npm run test:firefox` | Plays a deal in Firefox. Needs `npx playwright install firefox`. Not part of `check`, because macOS may block it |
