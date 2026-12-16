# Phase 4: Tricks and reveal - validation

`npm run check` passes, and the rule report shows **49 of 78** rules covered.

| Rules | Evidence |
|---|---|
| PLAY-1 to PLAY-5 | Leader in both directions and after each trick; free choice when leading, including hidden trump by the bidder; following suit; free choice when void, including not beating a trump; four cards per trick |
| REVEAL-1 to REVEAL-4 | Offered only to a void player while trump is hidden; stays revealed; the asker must play trump if able; the bidder follows the same rules |
| TRICK-1 to TRICK-5 | Trump played before the request has no power, even later in the same trick; highest trump wins; otherwise highest of the suit led; all four cards count; last-trick point on and off |
| MSG-1 to MSG-4 | Right ID and suit, state unchanged, wording read from rules.md |
| EX-1 to EX-6 | Winner and points as in the table |

**Random deals:** 2,000 full deals with random legal actions. Each takes exactly eight tricks, loses no card, and totals 28 or 29 points. At every step, the listed actions are exactly the accepted ones.

## Deliberate failures

| Change | Expected failure |
|---|---|
| Give trump power to cards played before the request | EX-4 |
| Let a void player who asked discard anything | REVEAL-3 |
| Let any trump-suit card win while trump is hidden | EX-2 |
| Make the same player lead every trick | PLAY-1 |
| Give the last-trick point on every trick | TRICK-5 |
