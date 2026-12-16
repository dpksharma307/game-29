# Phase 1: Skeleton - plan

1. **Project setup**
   1. `package.json` with exact versions, Node 24 required, and the lockfile.
   2. TypeScript settings for the engine, the app, and the tools and tests.
   3. Vite with React.
2. **Placeholder table**
   1. Page, entry point and base styles.
   2. Table with four named seats.
3. **Lint**
   1. ESLint with typescript-eslint and React hooks rules.
   2. Folder limits rule, and the ban on clock and random numbers in the engine.
   3. Tests that run the real lint settings on allowed and forbidden imports.
4. **Rule coverage**
   1. Report script, with tests.
5. **Browser tests**
   1. Playwright at phone and desktop sizes.
   2. Tests for the four seats, their positions, page errors and sideways scrolling.
6. **One command**
   1. `npm run check`.
   2. Setup and commands in `AGENTS.md`; changes noted in `tech-stack.md`; `CHANGELOG.md`.
