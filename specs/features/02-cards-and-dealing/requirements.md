# Phase 2: Cards and dealing - requirements

Status: draft, 2026-12-16. Roadmap phase 2.

## Goal

A correct deck, a fair shuffle and a deal in two parts, ready for the auction in phase 3.

## Rules covered

| Rules | What this phase builds |
|---|---|
| SET-1 to SET-4 | Match settings with their defaults, and the maximum bid worked out from them |
| TABLE-1, TABLE-2 | Seats, teams, and the next player in either direction |
| CARD-1 to CARD-3 | The 32 cards, their rank and their points |
| DEAL-1 | A random first dealer |
| DEAL-3 | A fair shuffle |
| DEAL-4 | Four cards each, then four more |
| DEAL-5 | No redeal because of weak cards |
| INV-1 | A check that all 32 cards are accounted for |

## Must do

### In the engine

1. `newMatch(settings, firstDealer)` creates a match with fixed settings, both teams at 0 and the given first dealer.
2. `startDeal(state, deck)` gives each player four cards and keeps the other 16 undealt.
3. A second step gives each player four more cards. Phase 3 will run it when trump is chosen.
4. `startDeal` refuses a deck that is not exactly the 32 different cards. This is a programming error, not a player's mistake, so it has no message ID.
5. State is never changed in place.

### In the match folder

6. The shuffle is Fisher-Yates and draws from a random source passed to it. Out-of-range values are discarded, so every position is equally likely.
7. The game's random source is `crypto.getRandomValues`. The first dealer is chosen with the same source.
8. The shuffle receives only the cards and the random source. It cannot see the score, settings or players.

### In the tests

9. A seeded random source, used only by tests and simulations. The same seed always gives the same decks.
10. A reusable INV-1 check, which later phases will run after every action.

## Limits

- Shuffling and random numbers stay out of `src/engine`.
- `src/engine/cards` is open to bots, so it holds only facts about cards that every player knows. No state or hands go there.

## Out of scope

- Bidding and choosing trump (phase 3).
- `DEAL-2`, who deals next (phase 5).
- Limited views of the state (phase 6). Until then, nothing may pass the state to the interface or to bots.
- Anything on the screen. The placeholder table does not change.
- A settings screen, and checking settings read from storage (phase 9).

## Choices made

rules.md leaves these open. None changes how the game plays.

| Choice | Reason |
|---|---|
| Each player receives their four cards together, not one at a time | With a fair shuffle the odds are the same, and a written deal such as EX-13 is easy to turn into a deck |
| The undealt cards stay in the state between the two parts | The deal needs only one shuffle, and INV-1 can be checked at any moment |
| The seeded source lives in `tests/`, not `src/` | The real game can then never use it by mistake |
