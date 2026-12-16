# Phase 11: Release - validation

## Automatic

- `npm run check` and `BOTS=strategic npm run simulate` pass.
- On the live site, in Chromium and WebKit: a deal is played, the page is reloaded in the middle, the match goes on, and nothing is loaded from another address.

## By hand, by the user

1. Play a match on a real phone.
2. Ask someone who knows 29 to finish a match without help.
3. Run `npm run test:firefox` in a normal terminal, and try a trick with VoiceOver (left over from phase 10).

## "How we will know it works" in mission.md

| Item | Evidence |
|---|---|
| Every rule has a passing test | `npm run rules -- --strict`, part of `npm run check` |
| 10,000 matches with no illegal move or stuck game | The simulation |
| Card points total 28, or 29 | INV-2, checked after every action of the simulation |
| Someone who knows 29 can finish a match without asking | By hand, item 2 |
