# Phase 8b: House rules - validation

`npm run check` passes with every rule covered, including the 14 new IDs. Phase 8's targets still hold: at least 90% of matches won against random bots, and at least 50% of bids made.

2,000 matches of each kind of bot run with every invariant checked, and Joker deals turn up in both.

## Deliberate failures

| Change | Expected failure |
|---|---|
| Use the target instead of the bid for losing 2 | EX-17 or EX-18 |
| Count exactly half as less than half | EX-14 |
| Let a score fall to -7 | SCORE-6 |
| Show in a view that Joker was chosen | TRUMP-6, INV-5 |
| Clear the last trick when a deal starts | LOOK-1 |

## By hand

1. Choose Joker as bidder, and play the deal to the end.
2. Watch the sixes change after a few deals. Is it clear who is ahead?
3. Open the last trick during play, during an auction and after a deal.
