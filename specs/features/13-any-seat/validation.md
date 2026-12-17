# Phase 13: Any seat - validation

`npm run check` passes, with every rule covered, including TABLE-3.

## Automatic

| What | How |
|---|---|
| Any seat can play | Whole matches are played with the person in each seat, in both directions |
| Nothing leaks | In those matches, what the screen receives never holds a hidden card or a trump that seat may not know (INV-5) |
| Positions | For each seat: own seat at the bottom, partner at the top, and the next seat counter-clockwise on the right (TABLE-3) |
| Wording | Events, results and prompts from each seat, such as "You and East needed 18" from West |
| Same as before | The existing texts and browser tests for South pass without a change to what they expect |
| Saved matches | A match saved by the published version goes on |
| Layout | From every seat, a deal fits 360 × 640 with nothing overlapping |
| Not published | The published build ignores `?seat=west` |

## Deliberate failures

| Change | Expected failure |
|---|---|
| Give the screen South's view whatever the seat | INV-5 from the other seats |
| Swap left and right | TABLE-3 |
| Give the sixes to "my team" instead of East and West | MATCH-6 |
| Leave one text fixed to South | Wording |

## By hand

1. Run `npm run dev`, open the address with `?seat=west` and play a deal. Is it always clear who is your partner, and who plays next?
2. Play a normal match. Does anything look different from before? It should not.
