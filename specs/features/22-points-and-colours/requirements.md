# Phase 22: Points and colours - requirements

Status: accepted, 2026-12-17. Roadmap phase 22.

## Must do

1. **Points in the first four cards (`DEAL-6`).** The player next to the dealer, who receives the first four cards, always has at least one J, 9, A or 10 among them. A shuffle that would give them none is thrown away and the cards are shuffled again, before anyone sees a card. Nobody sees a redeal. This happens in about one deal in twenty.
2. **Fair.** Among the allowed deals, each stays equally likely. Nothing about the score, the settings or the players affects which shuffle is used.
3. **Black and red.** The suits in a hand follow the order ♠ ♥ ♣ ♦. If a suit is missing, the order is chosen so that colours still alternate where the hand allows it, for example ♥ ♣ ♦. Within a suit the order stays from high to low.

## Decisions

Decided by the user on 2026-12-17:

| # | Question | Decision |
|---|---|---|
| 1 | Who must have points? | Only the player who gets the first four cards |
| 2 | What if they have none? | Such a hand is never dealt |
| 3 | Pair of the defenders | Already raises the target by 4 (`PAIR-5`), nothing changes |

## Known effects

- Everyone can know that the first player holds at least one card worth points. That is part of the rule.
- Matches stored before this phase are replayed with the decks they were dealt, so they go on unchanged.
- Online tables follow the new rule once the table server is updated.
