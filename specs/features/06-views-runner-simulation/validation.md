# Phase 6: Views, runner and simulation - validation

`npm run check` passes with **78 of 78** rules covered, and `npm run simulate` finishes 10,000 matches.

| Rule | Evidence |
|---|---|
| TRUMP-3 | Only the bidder's view names trump; the partner's does not. After the reveal all do. A cancelled deal keeps the secret |
| REVEAL-5 | Discarding a hidden trump gives the same events and views as discarding the same card when another suit is trump |
| PAIR-7 | While a pair is offered, and after it is declined, the others' views are the same as if there were no pair. Declining gives no event |
| INV-3 | After every action in every match, exactly one seat can act until the deal ends |
| INV-5 | No view contains a card the seat has not seen. Redealing the hidden cards, changing the hidden trump and changing who holds a pair leaves the view identical |

The simulation uses all eight combinations of settings and checks INV-1 to INV-5 after **every** action. The redealing check runs for one seat at each step.

## Deliberate failures

| Change | Expected failure |
|---|---|
| Show trump to the bidder's partner | TRUMP-3, INV-5 |
| Show in every view that a pair is offered | PAIR-7, INV-5 |
| Include the undealt cards in a view | INV-5 |
| Remove a rule's test | Rule coverage, in `npm run check` |
