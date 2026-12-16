# Phase 5: Pair, scoring and match - validation

`npm run check` passes, and the rule report shows **73 of 78** rules covered. The five left (TRUMP-3, REVEAL-5, PAIR-7, INV-3, INV-5) belong to phase 6.

| Rules | Evidence |
|---|---|
| PAIR-1 to PAIR-3 | No offer while trump is hidden, when the other team wins, or once K or Q is played. Offered after the trick that revealed trump. Offered again after declining |
| PAIR-4, PAIR-5 | EX-7 to EX-12, including both limits |
| PAIR-6 | The event is public; K and Q stay in the hand and play normally |
| SCORE-1 to SCORE-4 | Play continues after the result is certain; cancelled with no change; equal to the target counts as made; one below fails; defenders never change |
| DEAL-2 | The deal moves on after a scored deal in both directions, and stays after a cancelled one |
| MATCH-1 to MATCH-4 | Start at 0; a team wins at +6; the other team wins when one reaches -6; no deal can start afterwards |
| EX-13 | Every winner, every trick's points, the pair, the target and the score |
| INV-2, INV-4 | Random deals, with all settings |

## Deliberate failures

| Change | Expected failure |
|---|---|
| Use "above the target" instead of "equal or above" | SCORE-3 |
| Drop the lower limit of the target | EX-8 or EX-9 |
| Offer a pair while trump is hidden | PAIR-2 |
| Move the dealer on after a cancelled deal | DEAL-2 |
| Give the defenders a point when the bid fails | SCORE-4 |
