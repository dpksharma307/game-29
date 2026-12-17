# Phase 14: Table server - validation

`npm run check` passes, including the server tests, without a Cloudflare account. Every rule is covered, including PAIR-9.

## Automatic

| What | How |
|---|---|
| Whole matches | Four test players finish matches through real connections. So do tables with one, two and three people and bots |
| Nothing leaks | Every message to every player is compared with the full state: no hidden card, secret trump or key (INV-5) |
| The pair stays secret | The same moment is played twice, with and without an offer. The other three get the same messages at the same times (PAIR-7, PAIR-9) |
| The wait | It comes exactly when the public facts allow a pair, lasts 5 seconds, and nobody can lead during it |
| Wrong keys | A missing, wrong or other table's key gets nothing. A player cannot act for another seat |
| Bad input | Random, huge, malformed and repeated messages never change or stop a table |
| Restart | The server is stopped after any move, and the match goes on exactly from there |
| Coming back | A player who reconnects gets the same as before they left |
| Cleaning up | A table is gone 24 hours after its last move, and not before |
| Sleeping | A table without a pending step leaves no timer running |
| Solo game | All existing tests pass, and the screens are compared with the published version again |

## Deliberate failures

| Change | Expected failure |
|---|---|
| Send every player South's view | Nothing leaks |
| Wait only when someone holds a pair | The pair stays secret |
| End the wait early on "Not now" | The pair stays secret |
| Trust a seat named in a message | Wrong keys |
| Send a move before storing it | Restart |

## Measured on Cloudflare

Play at least three whole matches and record, for each: rows written, time awake, requests, and computing time per message, including waking a table in a long match. Compare them with the free plan.

**If it does not fit the free plan, stop and ask.** Do not add a payment method or change the design silently.
