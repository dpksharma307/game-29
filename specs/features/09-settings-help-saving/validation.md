# Phase 9: Settings, help and saving - validation

`npm run check` passes, and all 92 rules still have a passing test.

## Automatic

| What | How |
|---|---|
| Resuming is exact | Over full bot matches with every combination of settings, a match rebuilt after every action has the same state as the original |
| Damaged saves | Text that is not JSON, missing parts, another version, a deck with a repeated card, an illegal action and a wrong score each lead to the message and a new match |
| Blocked storage | Reading or writing throws. The game still plays, and says so |
| Reload in a browser | In the middle of a trick, during the auction, while choosing trump, on a deal result and after the match. Hand, turn, score, target, trump status and last trick are unchanged |
| Settings | Minimum 15, clockwise and last-trick point each change the game, and are remembered for the next match |
| Asking for trump | MSG-3 and MSG-4 appear on the screen with the wording of rules.md |
| Pair | The seat is marked and the old target is shown |
| Layout | A whole match with minimum 15 and the last-trick point fits 360 × 640 |
| Pausing | No bot acts while a panel is open |

## Deliberate failures

| Change | Expected failure |
|---|---|
| Save only South's actions | Reload during a trick |
| Leave the last action out of the save | Resuming is exact |
| Skip the score check | Damaged save with a wrong score |
| Let an error in reading storage through | Blocked storage |
| Dim "Ask for trump" using the hidden trump | INV-5, or the wording test |

## By hand

1. Start a match with your own house rules and check them in the Rules panel.
2. Reload in the middle of a trick. Does it feel as if nothing happened?
3. Ask someone new to the app to play a card or ask for trump when they may not. Can they tell why it was refused?
