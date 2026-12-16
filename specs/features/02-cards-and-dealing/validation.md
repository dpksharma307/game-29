# Phase 2: Cards and dealing - validation

## Automatic

`npm run check` passes, and the rule report shows **14 of 78** rules covered: SET-1 to SET-4, TABLE-1, TABLE-2, CARD-1 to CARD-3, DEAL-1, DEAL-3 to DEAL-5 and INV-1.

Tests must not name a rule they do not fully test. For example, a test that borrows the hands from the complete deal must not name EX-13, which belongs to phase 5.

`DEAL-4` is the exception. This phase tests who gets which cards. Phase 3 must add a test that the second part comes only after trump is chosen.

## What the tests must show

| Rule | Evidence |
|---|---|
| SET-1 to SET-3 | Defaults are 16, counter-clockwise and off |
| SET-4 | The maximum bid is 28, or 29 with the last-trick point |
| TABLE-1 | South and North are one team, East and West the other |
| TABLE-2 | The full order S, E, N, W counter-clockwise and S, W, N, E clockwise, each returning to South |
| CARD-1 | 32 different cards, eight in each suit |
| CARD-2 | The full order J, 9, A, 10, K, Q, 8, 7, written out in the test |
| CARD-3 | The points of every rank, and a total of 28 |
| DEAL-1 | Each seat can be chosen, with equal chance, from the random source |
| DEAL-3 | The two fairness tests below |
| DEAL-4 | With South dealing counter-clockwise, a written deck gives exactly the EX-13 hands, East first. Clockwise, the same deck gives West the first cards. Every hand has 4 cards, then the same 4 and 4 more |
| DEAL-5 | A deal goes ahead when one player gets no points at all |
| INV-1 | Holds before the deal's second part and after it. The check itself fails when a card is missing or repeated |

### Fairness of the shuffle

1. **No bias from rounding.** A scripted random source supplies a value just out of range. The shuffle discards it and uses the next one. Counting results could never show a bias this small.
2. **Even spread.** Over 32,000 seeded shuffles, each card lands in each position about 1,000 times, within a limit set by a chi-square test. The seed is fixed, so the result never varies between runs.

Other shuffle tests: the same seed repeats exactly, different seeds differ, and the original deck is left unchanged.

## Deliberate failures

Each of these must make a test fail. Undo it afterwards.

| Change | Expected failure |
|---|---|
| Swap A and 10 in the rank order | CARD-2 |
| Make the shuffle pick from all positions at every step, a common mistake | DEAL-3, even spread |
| Use the remainder without discarding out-of-range values | DEAL-3, rounding |
| Start the deal with the dealer instead of the next player | DEAL-4 |

## By hand

1. Read the CARD-2, TABLE-2 and DEAL-4 tests beside rules.md, and check that they say the same thing.
2. Step through the DEAL-4 test once in the debugger.
3. The browser still shows the same placeholder table.
