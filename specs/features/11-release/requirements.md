# Phase 11: Release - requirements

Status: 2026-12-16. Roadmap phase 11.

**Decided by the user on 2026-12-16:** a public release on GitHub Pages, from a public repository named `game-29`.

## Must do

1. The finished game is at https://dpksharma307.github.io/game-29/ and works there as it does locally.
2. One command checks, builds and publishes: `npm run release`. It refuses if a check fails or a change is not committed.
3. A README tells visitors what the game is, where to play it and how to work on it.
4. 10,000 matches between strategic bots finish with every invariant checked.

## Limits

- The site is only static files. It sends nothing anywhere and has no tracking.
- Publishing never changes `main`. The built files go to a separate branch, `gh-pages`.

## Out of scope

- A web address of our own, app stores and offline install.
- A license. Without one, others may look at the code but not reuse it. That is the owner's choice to make.
