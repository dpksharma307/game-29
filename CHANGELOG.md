# Changelog

Newest first. One section per roadmap phase.

## Phase 2: Cards and dealing

- The engine knows the 32 cards, their rank and points, the seats and teams, and the match settings.
- A deal gives each player four cards, then four more.
- Shuffles are fair and use the browser's secure random numbers. Tests can repeat a shuffle from a seed.
- Nothing changes on the screen yet.

## Phase 1: Skeleton

- The browser shows a placeholder table with four named seats.
- `npm run check` runs types, lint, tests, the rule coverage report and browser tests.
- Lint enforces which folders may import from each other, and keeps the clock and random numbers out of the engine.

## Phase 0: Workspace

- The project uses Node 24.
- `AGENTS.md` describes how to work here.
- The rule defaults in `mission.md` and the open decisions in `rules.md` are confirmed.
