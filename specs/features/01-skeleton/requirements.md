# Phase 1: Skeleton - requirements

Status: draft, 2026-12-16. Roadmap phase 1.

## Goal

A project that builds, opens in a browser and checks itself, so that every later phase starts from working tools.

## Must do

1. **Start.** `npm run dev` serves the app. `npm run build` writes plain static files.
2. **Placeholder table.** One screen shows four named seats: North at the top, West on the left, East on the right and South at the bottom. South is marked as the human and North as their partner.
3. **Folders.** `src/engine`, `src/bots`, `src/match`, `src/ui`, `tests/engine`, `tests/simulation` and `tests/browser` exist.
4. **Strict types.** All code is checked in strict mode. `src/engine` is also checked without browser or Node types.
5. **Folder limits.** Lint fails when a folder breaks the import table in tech-stack.md. This covers type-only imports, re-exports and dynamic imports. It also covers packages: only `ui` may use any, and only React and React DOM.
6. **Pure engine.** Lint fails if `src/engine` uses `Date` or `Math.random`.
7. **One command.** `npm run check` runs types, lint, Vitest, the rule coverage report and Playwright, and fails if any of them fails.
8. **Rule coverage report.** It lists which IDs in rules.md have a passing test that names them, and any test that names an ID that does not exist. For now it never fails. A `--strict` option, unused until phase 6, makes it fail.

## Limits

- Exact versions come from tech-stack.md and are held by the lockfile.
- The table must fit a 360 px wide screen without sideways scrolling.
- Seat relationships are shown as text, not by color alone.

## Out of scope

- Cards, dealing and all game rules. `TABLE-1` is tested in phase 2, where the engine gains seats and teams. The placeholder only follows its layout.
- Final visual design (phase 10).
- Firefox and Safari tests (phase 10), and hosting or CI (phase 11).

## Rules covered

None.

## Choices made

| Choice | Reason |
|---|---|
| The import limits are a small ESLint rule in this repository | The built-in rule matches text such as `../engine/x`, not the folder it leads to, and can only list what is banned. Ours lists what is allowed |
| "Card helpers" that bots may use means `src/engine/cards` | tech-stack.md allows them without naming a file |
| Browser tests run against the built files, not the dev server | They test what players will get |
| The rule report reads the results of the Vitest run | A skipped or failing test cannot count as coverage |
