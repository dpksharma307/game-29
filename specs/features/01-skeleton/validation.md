# Phase 1: Skeleton - validation

## Automatic

`npm run check` passes from a clean install (`npm ci`).

## Deliberate failures

Each of these must make `npm run check` fail. Undo it afterwards.

| Change | Expected failure |
|---|---|
| Import a file in `src/match` from a file in `src/bots` | Lint: folder limits |
| Import `src/ui/Table` in a file in `src/engine` | Types, which run before lint. `npm run lint` alone also fails |
| Use `document` in a file in `src/engine` | Types |
| Use `Math.random()` in a file in `src/engine` | Lint |
| Remove a seat from the table | Browser tests |

## By hand

1. Run `npm run dev` and open the address it prints.
2. North is at the top, East on the right, South at the bottom and West on the left. South is marked as you, and North as your partner.
3. Narrow the window to phone width. Nothing overlaps or scrolls sideways.
4. Run `npm run rules` after `npm test`. It lists the rules with no test and does not fail.
